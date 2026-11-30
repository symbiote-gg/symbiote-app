use std::path::Path;

use sqlx::SqlitePool;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

use crate::error::{Error, Result};
use crate::types::settings::{
    DatabaseStats, ReplaysFolder, ReplaysFolderStats, RetentionPreview, Settings,
};

#[tauri::command]
pub async fn get_settings(pool: State<'_, SqlitePool>) -> Result<Settings> {
    Ok(crate::db::settings::get(&pool).await?)
}

/// Counts the replays whose events a retention of `years`, or forever if `None`, would
/// purge or restore.
#[tauri::command]
pub async fn preview_event_retention(
    pool: State<'_, SqlitePool>,
    years: Option<u32>,
) -> Result<RetentionPreview> {
    crate::retention::preview(&pool, years).await
}

/// Keeps replays' events for `years`, or forever if `None`, applying it right away.
#[tauri::command]
pub async fn set_event_retention(app: AppHandle, years: Option<u32>) -> Result<()> {
    crate::retention::set(&app, years).await
}

/// Returns how many bytes the database's pages take, how many of them the events take,
/// and how many games it holds with their events.
#[tauri::command]
pub async fn get_database_stats(pool: State<'_, SqlitePool>) -> Result<DatabaseStats> {
    let bytes = crate::db::bytes(&pool).await?;
    let event_bytes = crate::db::replays::event_bytes(&*pool).await?;

    Ok(DatabaseStats {
        bytes: u64::try_from(bytes).unwrap_or(0),
        event_bytes: u64::try_from(event_bytes).unwrap_or(0),
        games_with_events: crate::db::replays::count_with_events(&*pool).await?,
    })
}

/// Returns the folder watched for replays, with how many replays were imported, when the
/// latest was and when the oldest game was played.
#[tauri::command]
pub async fn get_replays_folder(
    app: AppHandle,
    pool: State<'_, SqlitePool>,
    folder: State<'_, ReplaysFolder>,
) -> Result<ReplaysFolderStats> {
    replays_folder_stats(&app, &pool, &folder).await
}

/// Lets the user pick the folder to watch for replays, then remembers it and switches the
/// watch over. Returns `None` if they cancel.
#[tauri::command]
pub async fn change_replays_folder(
    app: AppHandle,
    pool: State<'_, SqlitePool>,
    folder: State<'_, ReplaysFolder>,
) -> Result<Option<ReplaysFolderStats>> {
    let mut dialog = app.dialog().file();
    if let Some(dir) = folder.get() {
        dialog = dialog.set_directory(dir);
    }

    let (tx, rx) = tokio::sync::oneshot::channel();
    dialog.pick_folder(move |picked| {
        let _ = tx.send(picked);
    });
    let Some(dir) = rx
        .await
        .ok()
        .flatten()
        .and_then(|picked| picked.as_path().map(Path::to_path_buf))
    else {
        return Ok(None);
    };

    // Saved as text, so a non-UTF-8 path would come back as a different folder.
    let path = dir.to_str().ok_or_else(|| {
        Error::InvalidArgument(format!("unsupported folder path: {}", dir.display()))
    })?;
    crate::db::settings::set_replays_folder(&pool, path).await?;
    folder.set(dir.clone());
    crate::ingester::watch(&app, dir);

    Ok(Some(replays_folder_stats(&app, &pool, &folder).await?))
}

async fn replays_folder_stats(
    app: &AppHandle,
    pool: &SqlitePool,
    folder: &ReplaysFolder,
) -> Result<ReplaysFolderStats> {
    let (replays, last_import, oldest_game) = crate::db::replays::import_summary(pool).await?;
    Ok(ReplaysFolderStats {
        path: folder.get().map(|dir| dir.display().to_string()),
        watching: crate::ingester::watching(app),
        replays,
        last_import,
        oldest_game,
    })
}

/// Opens the folder watched for replays in the file manager.
#[tauri::command]
pub fn open_replays_folder(app: AppHandle, folder: State<'_, ReplaysFolder>) -> Result<()> {
    let dir = folder.get().ok_or(Error::ReplaysFolderNotFound)?;
    app.opener()
        .open_path(dir.display().to_string(), None::<&str>)?;
    Ok(())
}
