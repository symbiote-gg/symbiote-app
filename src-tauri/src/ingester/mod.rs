use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use sha2::{Digest, Sha256};
use sqlx::SqlitePool;
use tauri::ipc::{Channel, InvokeResponseBody};
use tauri::Manager;
use tokio::sync::Semaphore;

use crate::db;
use crate::db::replays::{HashStatus, InsertOutcome};
use crate::error::Result;
use crate::retention::{restorable, EventRetention};
use crate::types::map::MapFact;
use crate::types::replay::{NewReplayBundle, ReplayIngested};
use crate::types::settings::ReplaysFolder;
use bundle::{SeededHeroes, SeededMaps};
pub use progress::{IngestProgress, Progress};

mod bundle;
mod progress;
mod scan;
mod watcher;

const REPLAY_EXTENSION: &str = "StormReplay";

/// Version of the data parsed and stored for each replay, not of the parser crate.
///
/// Bump it whenever what gets stored changes, e.g. a parser upgrade adding fields or a
/// change in [`bundle::build_bundle`], so the replays stored before are re-parsed in place.
/// A parser upgrade that stores nothing new needs no bump, and schema-only changes go in
/// a migration instead.
pub const INGEST_VERSION: i64 = 0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Source {
    Watcher,
    Scan,
    /// A stored replay below [`INGEST_VERSION`].
    Reparse,
}

/// A replay file found on disk, waiting to be ingested.
struct FoundReplay {
    path: PathBuf,
    source: Source,
}

/// The queue of replays to ingest, managed once the ingester has started.
pub struct Queue(tokio::sync::mpsc::UnboundedSender<FoundReplay>);

/// The watcher on the replays folder, if one is up. Dropping it stops the watch.
#[derive(Default)]
struct Watch(Mutex<Option<watcher::FolderWatcher>>);

/// The channels that each replay stored by the ingester is streamed to.
#[derive(Default)]
pub struct IngestSubscribers {
    next_id: AtomicU32,
    channels: Mutex<HashMap<u32, Channel>>,
}

impl IngestSubscribers {
    /// Registers `channel` and returns the id to [`unsubscribe`](Self::unsubscribe) it with.
    pub fn subscribe(&self, channel: Channel) -> u32 {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        self.lock().insert(id, channel);
        id
    }

    pub fn unsubscribe(&self, id: u32) {
        self.lock().remove(&id);
    }

    /// Drops every subscriber, e.g. when the webview reloads and their callbacks are gone.
    pub fn clear(&self) {
        self.lock().clear();
    }

    /// Sends `message` to every subscriber, dropping the ones whose webview is gone.
    fn notify(&self, message: &ReplayIngested) {
        let body = match serde_json::to_string(message) {
            Ok(json) => InvokeResponseBody::Json(json),
            Err(e) => {
                log::error!(
                    "failed to serialize replay {}: {e}",
                    message.replay.replay.id
                );
                return;
            }
        };
        self.lock()
            .retain(|_, channel| channel.send(body.clone()).is_ok());
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<u32, Channel>> {
        lock(&self.channels)
    }
}

/// Starts ingesting in the background, and returns immediately: the replays under `dir`
/// if there is one, then the stale ones. [`watch`] points it at another folder later.
///
/// Streams each replay stored to the [`IngestSubscribers`], and the scan and re-parse
/// backlogs to [`Progress`]. They, the [`SqlitePool`] and the [`EventRetention`] must
/// already be registered as managed state.
pub fn start(app: tauri::AppHandle, dir: Option<PathBuf>) {
    let pool = app.state::<SqlitePool>().inner().clone();
    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<FoundReplay>();
    app.manage(Queue(tx.clone()));
    app.manage(Watch::default());

    let watched = dir.filter(|dir| watch_folder(&app, dir));

    let scan_app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Some(dir) = watched {
            scan_folder(&scan_app, dir).await;
        }
        requeue_stale(&scan_app).await;
    });

    tauri::async_runtime::spawn(async move {
        // Heroes are seeded before the ingester starts, so the lookup can't go stale.
        let heroes = Arc::new(SeededHeroes::new(
            db::heroes::seeded_slugs_by_name(&pool)
                .await
                .unwrap_or_else(|e| {
                    log::error!("failed to load the seeded hero slugs: {e}");
                    Default::default()
                }),
        ));
        let maps = Arc::new(SeededMaps::new(&MapFact::bundled().unwrap_or_else(|e| {
            log::error!("failed to load the bundled maps: {e}");
            Default::default()
        })));

        let permits = Arc::new(Semaphore::new(PARSE_WORKERS));
        let in_flight = Arc::new(Mutex::new(HashSet::new()));
        let (bundle_tx, bundle_rx) = tokio::sync::mpsc::channel(PARSE_WORKERS * 2);

        tauri::async_runtime::spawn(store(
            app.clone(),
            pool.clone(),
            bundle_rx,
            in_flight.clone(),
        ));

        while let Some(found) = rx.recv().await {
            let Ok(permit) = permits.clone().acquire_owned().await else {
                break;
            };
            let (app, pool, heroes, maps, in_flight, bundle_tx) = (
                app.clone(),
                pool.clone(),
                heroes.clone(),
                maps.clone(),
                in_flight.clone(),
                bundle_tx.clone(),
            );
            tauri::async_runtime::spawn(async move {
                let _permit = permit;
                let path = found.path.clone();
                let source = found.source;
                match prepare(&pool, found, heroes, maps, &in_flight).await {
                    Ok(Some(bundle)) => {
                        let hash = bundle.replay.hash.clone();
                        // Settled by the writer once stored.
                        if bundle_tx.send((source, bundle)).await.is_ok() {
                            return;
                        }
                        lock(&in_flight).remove(&hash);
                    }
                    Ok(None) => {}
                    Err(e) => log::warn!("failed to ingest {}: {e}", path.display()),
                }
                app.state::<Progress>().settle(&app, source);
            });
        }
    });
}

/// Switches the watch over to `dir` and imports the replays already in it. Returns
/// whether the watch is up; the previous one stops either way.
pub fn watch(app: &tauri::AppHandle, dir: PathBuf) -> bool {
    if !watch_folder(app, &dir) {
        return false;
    }

    let app = app.clone();
    tauri::async_runtime::spawn(async move { scan_folder(&app, dir).await });
    true
}

/// Whether a folder is being watched for new replays.
pub fn watching(app: &tauri::AppHandle) -> bool {
    lock(&app.state::<Watch>().0).is_some()
}

/// Replaces the watcher with one on `dir`, returning whether it's up.
fn watch_folder(app: &tauri::AppHandle, dir: &Path) -> bool {
    let tx = app.state::<Queue>().0.clone();
    let watch = app.state::<Watch>();
    let mut debouncer = lock(&watch.0);

    // Dropped first, so the old folder's events stop before the new one's start.
    *debouncer = None;
    *debouncer = watcher::watch(dir, tx);
    debouncer.is_some()
}

/// Queues the replays under `dir` that aren't stored yet. Started once the watch is up,
/// so a replay saved meanwhile is caught by one or the other. Both feed the same queue,
/// so a file found twice is skipped by hash instead of racing.
async fn scan_folder(app: &tauri::AppHandle, dir: PathBuf) {
    let pool = app.state::<SqlitePool>();
    let progress = app.state::<Progress>();
    let tx = &app.state::<Queue>().0;

    match scan::scan(&pool, dir.clone()).await {
        Ok(scan) => {
            // An unreadable root (e.g. an unmounted drive) would look like every file got
            // deleted. A file the watcher supersedes after the walk is pruned too, which
            // only costs a re-parse on the next start. Skipped if the user switched folders
            // mid-scan, or it'd prune the superseded files of the new one.
            let still_watched = app.state::<ReplaysFolder>().get().as_deref() == Some(&*dir);
            if let Some(seen) = scan.seen.filter(|_| still_watched) {
                if let Err(e) = db::replays::prune_superseded(&pool, &seen).await {
                    log::error!("failed to prune the superseded replays: {e}");
                }
            }
            // Counted before they're sent, so none can settle before it's queued.
            progress.queue(app, Source::Scan, scan.unseen.len());
            scan.unseen.into_iter().for_each(|path| {
                let _ = tx.send(FoundReplay {
                    path,
                    source: Source::Scan,
                });
            });
        }
        Err(e) => log::error!("failed to scan for existing replays: {e}"),
    }
}

/// Queues the stored replays to re-parse, after the new ones, which matter more.
async fn requeue_stale(app: &tauri::AppHandle) {
    let pool = app.state::<SqlitePool>();
    let progress = app.state::<Progress>();
    let tx = &app.state::<Queue>().0;

    // A restore that failed or ran without the ingester left these purged, so they
    // join the stale ones below.
    let cutoff = app.state::<EventRetention>().cutoff();
    match restorable(&pool, cutoff).await {
        Ok(restorable) => {
            let ids: Vec<i64> = restorable.iter().map(|(id, _)| *id).collect();
            if let Err(e) = db::replays::mark_stale(&pool, &ids).await {
                log::error!("failed to mark the restorable replays as stale: {e}");
            }
        }
        Err(e) => log::error!("failed to list the restorable replays: {e}"),
    }

    // A stale replay whose file is gone keeps its old data, and is refreshed if the file
    // turns up again.
    match scan::stale(&pool).await {
        Ok(stale) => {
            progress.queue(app, Source::Reparse, stale.len());
            stale.into_iter().for_each(|path| {
                let _ = tx.send(FoundReplay {
                    path,
                    source: Source::Reparse,
                });
            });
        }
        Err(e) => log::error!("failed to list the stale replays: {e}"),
    }
}

/// Re-parses the replays played since `cutoff` whose events were purged and whose file
/// is still on disk, so they get their events back. Returns how many were queued.
///
/// They're marked stale first, so without a running ingester the next start re-parses
/// them instead.
pub async fn restore_events(app: &tauri::AppHandle, cutoff: i64) -> Result<usize> {
    let pool = app.state::<SqlitePool>();
    let restorable = restorable(&pool, cutoff).await?;
    let ids: Vec<i64> = restorable.iter().map(|(id, _)| *id).collect();
    db::replays::mark_stale(&pool, &ids).await?;

    if let Some(queue) = app.try_state::<Queue>() {
        app.state::<Progress>()
            .queue(app, Source::Reparse, restorable.len());
        for (_, path) in &restorable {
            let _ = queue.0.send(FoundReplay {
                path: path.into(),
                source: Source::Reparse,
            });
        }
    }
    Ok(restorable.len())
}

/// Most replays stored in one transaction.
const MAX_BATCH: usize = 32;

/// How many replays are parsed at once. Few, so a bulk ingest runs in the background
/// without pegging the CPU and spinning up the fans.
const PARSE_WORKERS: usize = 2;

/// Stores the bundles from `bundles` in batches, streaming each replay stored to the
/// [`IngestSubscribers`].
async fn store(
    app: tauri::AppHandle,
    pool: SqlitePool,
    mut bundles: tokio::sync::mpsc::Receiver<(Source, NewReplayBundle)>,
    in_flight: Arc<Mutex<HashSet<String>>>,
) {
    let subscribers = app.state::<IngestSubscribers>();
    let progress = app.state::<Progress>();
    // Only this task stores replays, so the count can be kept up to date without
    // recounting after each one.
    let mut total = db::replays::count(&pool).await.unwrap_or_else(|e| {
        log::error!("failed to count the stored replays: {e}");
        0
    });

    let mut batch = Vec::with_capacity(MAX_BATCH);
    while bundles.recv_many(&mut batch, MAX_BATCH).await > 0 {
        let started = Instant::now();
        let (sources, stored): (Vec<Source>, Vec<NewReplayBundle>) =
            std::mem::take(&mut batch).into_iter().unzip();
        let hashes: Vec<String> = stored.iter().map(|b| b.replay.hash.clone()).collect();
        let paths: Vec<String> = stored.iter().map(|b| b.replay.path.clone()).collect();
        let size = stored.len();

        let cutoff = app.state::<EventRetention>().cutoff();
        let outcomes = db::replays::insert_bundles(&pool, stored, cutoff).await;
        // Stored or not, the hashes are settled: a known one is caught by `hash_status`.
        {
            let mut in_flight = lock(&in_flight);
            hashes.iter().for_each(|hash| {
                in_flight.remove(hash);
            });
        }
        let outcomes = match outcomes {
            Ok(outcomes) => outcomes,
            Err(e) => {
                log::error!("failed to store {size} replays: {e}");
                for source in sources {
                    progress.settle(&app, source);
                }
                continue;
            }
        };

        for ((outcome, path), source) in outcomes.into_iter().zip(&paths).zip(sources) {
            progress.settle(&app, source);
            let (id, refreshed) = match outcome {
                Ok(InsertOutcome::Inserted(id)) => {
                    total += 1;
                    (id, false)
                }
                Ok(InsertOutcome::Refreshed(id)) => (id, true),
                Ok(InsertOutcome::Skipped) => continue,
                Err(e) => {
                    log::warn!("failed to store {path}: {e}");
                    continue;
                }
            };
            notify_stored(&pool, &subscribers, id, refreshed, total).await;

            // Another account's replay of the game shows its data, which a longer file
            // may have just overwritten.
            match db::replays::sibling_ids(&pool, id).await {
                Ok(siblings) => {
                    for sibling in siblings {
                        notify_stored(&pool, &subscribers, sibling, true, total).await;
                    }
                }
                Err(e) => log::error!("failed to read the other replays of {id}'s game: {e}"),
            }
        }
        crate::tray::refresh_dot(&app, &pool).await;
        log::debug!("stored {size} replays in {:?}", started.elapsed());
    }
}

async fn notify_stored(
    pool: &SqlitePool,
    subscribers: &IngestSubscribers,
    id: i64,
    refreshed: bool,
    total: i64,
) {
    match db::replays::get_list_row(pool, id).await {
        Ok(Some(replay)) => subscribers.notify(&ReplayIngested {
            replay,
            refreshed,
            total,
        }),
        Ok(None) => {}
        Err(e) => log::error!("failed to read back replay {id}: {e}"),
    }
}

/// Hashes and parses a single replay, returning the rows to store.
///
/// Returns `None` without parsing if a file with the same content was already handled
/// or is being handled.
async fn prepare(
    pool: &SqlitePool,
    found: FoundReplay,
    heroes: Arc<SeededHeroes>,
    maps: Arc<SeededMaps>,
    in_flight: &Mutex<HashSet<String>>,
) -> Result<Option<NewReplayBundle>> {
    let started = Instant::now();
    let FoundReplay { path, source } = found;

    let path_buf = path.clone();
    let hash = tauri::async_runtime::spawn_blocking(move || file_hash(&path_buf)).await??;

    // The watcher and the scan can both find a file, so claim its hash before the lookup.
    if !lock(in_flight).insert(hash.clone()) {
        return Ok(None);
    }
    let bundle = parse_unknown(pool, path, hash.clone(), source, heroes, maps).await;
    // A stored bundle's hash is released by the writer, once it's known.
    if !matches!(bundle, Ok(Some(_))) {
        lock(in_flight).remove(&hash);
    }

    if let Ok(Some(bundle)) = &bundle {
        log::debug!("parsed {} in {:?}", bundle.replay.path, started.elapsed());
    }
    bundle
}

/// Parses the replay at `path`, unless a file with the same content was already handled
/// at the current [`INGEST_VERSION`].
async fn parse_unknown(
    pool: &SqlitePool,
    path: PathBuf,
    hash: String,
    source: Source,
    heroes: Arc<SeededHeroes>,
    maps: Arc<SeededMaps>,
) -> Result<Option<NewReplayBundle>> {
    let refreshes = match db::replays::hash_status(pool, &hash, INGEST_VERSION).await? {
        HashStatus::Current => return Ok(None),
        HashStatus::Unknown => None,
        HashStatus::Stale(id) => Some(id),
    };

    let is_new = source == Source::Watcher;
    // Parsing is CPU-heavy and synchronous, so keep it off the async runtime.
    let mut bundle = tauri::async_runtime::spawn_blocking(move || {
        bundle::build_bundle(&path, hash, is_new, &heroes, &maps)
    })
    .await??;
    bundle.refreshes = refreshes;
    Ok(Some(bundle))
}

fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|e| e.into_inner())
}

fn file_hash(path: &Path) -> std::io::Result<String> {
    let mut hasher = Sha256::new();
    std::io::copy(&mut File::open(path)?, &mut hasher)?;
    Ok(format!("{:x}", hasher.finalize()))
}

fn has_replay_extension(path: &Path) -> bool {
    path.extension().is_some_and(|ext| ext == REPLAY_EXTENSION)
}
