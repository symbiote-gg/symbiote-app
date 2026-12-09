use std::path::Path;

use sqlx::SqlitePool;
use tauri::image::Image;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, State};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

use crate::db::replays::StandoutsLoad;
use crate::error::{Error, Result};
use crate::retention::EventRetention;
use crate::types::replay::{ReplayCursor, ReplayDetail, ReplayFilters, ReplayPage, ReplaySort};
use crate::types::standouts::StandoutsResult;

const MAX_PAGE_SIZE: i64 = 100;
/// Most games a hero baseline is read from.
const MAX_BASELINE_GAMES: i64 = 20;

/// Returns a page of the stored replays matching `filters`, or all of them if it's
/// `None`, in `sort` order, newest first if it's `None`, along with how many match.
///
/// The page starts right after the replay at `after`, or at the first one if it's
/// `None`. `limit` is clamped to `1..=MAX_PAGE_SIZE`.
#[tauri::command]
pub async fn list_replays(
    pool: State<'_, SqlitePool>,
    filters: Option<ReplayFilters>,
    sort: Option<ReplaySort>,
    after: Option<ReplayCursor>,
    limit: i64,
) -> Result<ReplayPage> {
    let page = crate::db::replays::list_page(
        &pool,
        &filters.unwrap_or_default(),
        sort.unwrap_or_default(),
        after,
        limit.clamp(1, MAX_PAGE_SIZE),
    )
    .await?;
    Ok(page)
}

/// Returns the full detail of the replay with the given `id`, flagging whether its
/// file is still on disk.
///
/// # Errors
///
/// Fails if no replay has that id or the database query fails.
#[tauri::command]
pub async fn get_replay(
    pool: State<'_, SqlitePool>,
    retention: State<'_, EventRetention>,
    id: i64,
) -> Result<ReplayDetail> {
    let mut detail = crate::db::replays::get_detail(&pool, id, retention.cutoff())
        .await?
        .ok_or(Error::ReplayNotFound(id))?;
    detail.on_disk = Path::new(&detail.replay.path).is_file();
    Ok(detail)
}

/// Returns the coaching standouts of the replay `id`, judged against the owner's
/// last games on the same hero. Only ids, variant keys and numbers: the copy lives
/// in the frontend's i18n catalog.
///
/// # Errors
///
/// Fails if no replay has that id or the database query fails.
#[tauri::command]
pub async fn get_standouts(
    pool: State<'_, SqlitePool>,
    retention: State<'_, EventRetention>,
    id: i64,
) -> Result<StandoutsResult> {
    let load =
        crate::db::replays::get_standouts_input(&pool, id, retention.cutoff(), MAX_BASELINE_GAMES)
            .await?
            .ok_or(Error::ReplayNotFound(id))?;
    Ok(match load {
        StandoutsLoad::Expired => StandoutsResult::expired(),
        StandoutsLoad::Ready(input) => crate::standouts::compute(&input),
    })
}

/// Opens the file of the replay with the given `id` in its default app, i.e. the game.
///
/// Looked up by id rather than taking a path, so the frontend can't open arbitrary files.
#[tauri::command]
pub async fn watch_replay(app: AppHandle, pool: State<'_, SqlitePool>, id: i64) -> Result<()> {
    let path = crate::db::replays::get_path(&pool, id)
        .await?
        .ok_or(Error::ReplayNotFound(id))?;
    app.opener().open_path(path, None::<&str>)?;
    Ok(())
}

/// Asks where to save a PNG sent as the raw request body, named after the
/// `file-name` header, and writes it there. Returns whether it was saved, `false`
/// when the user cancels.
///
/// # Errors
///
/// Fails if the body isn't raw bytes or the file can't be written.
#[tauri::command]
pub async fn save_png(app: AppHandle, request: Request<'_>) -> Result<bool> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(Error::InvalidArgument("expected the PNG bytes".into()));
    };
    let name = request
        .headers()
        .get("file-name")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("match-card.png");

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .add_filter("PNG", &["png"])
        .set_file_name(name)
        .save_file(move |picked| {
            let _ = tx.send(picked);
        });
    let Some(path) = rx
        .await
        .ok()
        .flatten()
        .and_then(|picked| picked.as_path().map(Path::to_path_buf))
    else {
        return Ok(false);
    };

    tokio::fs::write(path, bytes).await?;
    Ok(true)
}

/// Copies a PNG sent as the raw request body to the clipboard. Sent raw, not
/// through the clipboard plugin's `writeImage`, whose JSON number array stalls the
/// page.
///
/// # Errors
///
/// Fails if the body isn't raw PNG bytes or the clipboard can't be written.
#[tauri::command]
pub async fn copy_png(app: AppHandle, request: Request<'_>) -> Result<()> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(Error::InvalidArgument("expected the PNG bytes".into()));
    };

    let bytes = bytes.clone();

    // Decoding the PNG and writing the clipboard both block.
    tauri::async_runtime::spawn_blocking(move || {
        let image = Image::from_bytes(&bytes)?;
        app.clipboard().write_image(&image)?;
        Ok::<_, Error>(())
    })
    .await?
}

#[tauri::command]
pub async fn mark_replay_as_seen(
    app: AppHandle,
    pool: State<'_, SqlitePool>,
    id: i64,
) -> Result<()> {
    crate::db::replays::mark_seen(&pool, id).await?;
    crate::tray::refresh_dot(&app, &pool).await;
    Ok(())
}

#[tauri::command]
pub async fn count_replays(pool: State<'_, SqlitePool>) -> Result<i64> {
    Ok(crate::db::replays::count(&*pool).await?)
}
