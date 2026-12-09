use std::path::PathBuf;

use commands::heroes::{get_hero_detail, get_hero_list, get_random_build};
use commands::ingest::{get_ingest_progress, subscribe_ingest, unsubscribe_ingest};
use commands::replays::{
    copy_png, count_replays, get_replay, get_standouts, list_replays, mark_replay_as_seen,
    save_png, watch_replay,
};
use commands::settings::{
    change_replays_folder, get_database_stats, get_replays_folder, get_settings,
    open_replays_folder, preview_event_retention, set_event_retention,
};
use commands::stats::{
    get_hero_form, get_most_played_heroes, get_party_sizes, get_played_maps, get_played_modes,
    get_played_weeks, get_profile_bests, get_profile_career, get_profile_score, get_recent_form,
    get_role_records, get_session_bests, get_session_record, get_teammates, get_weekly_recap,
};
use retention::EventRetention;
use tauri::webview::PageLoadEvent;
use tauri::{Manager, WindowEvent};
use types::settings::{ReplaysFolder, SessionStart};

mod commands;
mod db;
mod error;
mod ingester;
mod match_shape;
mod profile_score;
mod rating;
mod recent_form;
mod retention;
mod role_performances;
mod session_bests;
mod standouts;
mod timeline;
mod tray;
mod types;

const ACCOUNTS_DIR_ENV: &str = "SYMBIOTE_ACCOUNTS_DIR";

/// Resolves the folder to watch for replays: the env override, else the one the user
/// picked if it's still there, else the Heroes of the Storm `Accounts` folder, where the
/// game saves them.
fn replays_dir(app: &tauri::AppHandle, picked: Option<String>) -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os(ACCOUNTS_DIR_ENV) {
        return Some(dir.into());
    }

    // A missing pick (e.g. an unmounted drive) falls back to the default; the pick stays
    // saved, so it's used again once it's back.
    picked
        .map(PathBuf::from)
        .filter(|dir| dir.is_dir())
        .or_else(|| default_accounts_dir(app))
}

#[cfg(target_os = "windows")]
fn default_accounts_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let docs = app.path().document_dir().ok()?;
    Some(docs.join("Heroes of the Storm").join("Accounts"))
}

#[cfg(target_os = "macos")]
fn default_accounts_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let home = app.path().home_dir().ok()?;
    Some(home.join("Library/Application Support/Blizzard/Heroes of the Storm/Accounts"))
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn default_accounts_dir(_app: &tauri::AppHandle) -> Option<PathBuf> {
    None
}

/// Builds and runs the Tauri application.
///
/// # Panics
///
/// Panics if the application fails to start, including when database setup fails.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        tray::show(app);
    }));

    builder
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let started = std::time::Instant::now();
            let pool = tauri::async_runtime::block_on(db::init(app.handle()))?;
            log::info!("database ready in {:?}", started.elapsed());
            let settings = tauri::async_runtime::block_on(db::settings::get(&pool))?;
            app.manage(EventRetention::new(settings.event_retention_years));
            if let Err(e) = tray::create(app.handle()) {
                log::error!("failed to add the tray icon: {e}");
            }
            let purge_app = app.handle().clone();
            let purge_pool = pool.clone();
            tauri::async_runtime::spawn(async move {
                retention::purge_expired(&purge_app, &purge_pool).await;
            });
            let dot_app = app.handle().clone();
            let dot_pool = pool.clone();
            tauri::async_runtime::spawn(async move {
                tray::refresh_dot(&dot_app, &dot_pool).await;
            });
            app.manage(pool);
            app.manage(SessionStart(chrono::Utc::now()));
            app.manage(ingester::IngestSubscribers::default());
            app.manage(ingester::Progress::default());
            let dir = replays_dir(app.handle(), settings.replays_folder);
            if dir.is_none() {
                log::warn!("couldn't find the replays folder, pick one or set {ACCOUNTS_DIR_ENV}");
            }
            // Managed first: the scan checks it to tell whether its folder is still watched.
            app.manage(ReplaysFolder::new(dir.clone()));
            ingester::start(app.handle().clone(), dir);
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Without a tray icon, a hidden window couldn't be brought back.
                if tray::has_tray(window.app_handle()) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .on_page_load(|webview, payload| {
            // A reload drops the frontend's channels without unsubscribing them.
            if payload.event() == PageLoadEvent::Started {
                webview.state::<ingester::IngestSubscribers>().clear();
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_replays,
            get_replay,
            get_standouts,
            mark_replay_as_seen,
            watch_replay,
            save_png,
            copy_png,
            count_replays,
            get_profile_career,
            get_profile_bests,
            get_party_sizes,
            get_profile_score,
            get_recent_form,
            get_hero_form,
            get_role_records,
            get_teammates,
            get_session_record,
            get_session_bests,
            get_weekly_recap,
            get_played_weeks,
            get_most_played_heroes,
            get_played_maps,
            get_played_modes,
            get_hero_list,
            get_hero_detail,
            get_random_build,
            subscribe_ingest,
            unsubscribe_ingest,
            get_ingest_progress,
            get_settings,
            preview_event_retention,
            set_event_retention,
            get_database_stats,
            get_replays_folder,
            change_replays_folder,
            open_replays_folder
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, _event| {
            // Clicking the dock icon brings back a window closed to the tray.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                tray::show(_app);
            }
        });
}
