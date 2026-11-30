use std::path::PathBuf;
use std::sync::RwLock;

use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::FromRow;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    /// How many years a replay's events are kept after it was played, or forever if `None`.
    pub event_retention_years: Option<u32>,
    /// Sent to the frontend as [`ReplaysFolderStats`] instead, with the folder in use.
    #[serde(skip)]
    pub replays_folder: Option<String>,
}

/// What changing the event retention would do to the stored replays.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RetentionPreview {
    /// Replays whose events would be purged.
    pub expiring: usize,
    /// Expiring replays whose file is gone, so their events can't be restored.
    pub lost: usize,
    /// Replays whose events would be restored from their file.
    pub restorable: usize,
    /// Replays inside the retention that would have their events once it's applied.
    pub kept: usize,
    /// Purged replays in range whose file is gone, so their events stay purged.
    pub unrestorable: usize,
    /// Replays played before it lose their events, `None` if they're kept forever.
    pub cutoff: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseStats {
    /// Size of the database's pages, not of its files, so it splits exactly into events
    /// and the rest.
    pub bytes: u64,
    /// Pages taken by the events and their index, out of `bytes`.
    pub event_bytes: u64,
    pub games_with_events: i64,
}

/// The folder the ingester watches for replays, if one was found or picked.
#[derive(Debug)]
pub struct ReplaysFolder(RwLock<Option<PathBuf>>);

impl ReplaysFolder {
    pub fn new(dir: Option<PathBuf>) -> Self {
        Self(RwLock::new(dir))
    }

    pub fn get(&self) -> Option<PathBuf> {
        self.0.read().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn set(&self, dir: PathBuf) {
        *self.0.write().unwrap_or_else(|e| e.into_inner()) = Some(dir);
    }
}

/// When the app was opened: games ended since are this session's.
#[derive(Debug, Clone, Copy)]
pub struct SessionStart(pub DateTime<Utc>);

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReplaysFolderStats {
    pub path: Option<String>,
    pub watching: bool,
    pub replays: i64,
    pub last_import: Option<DateTime<Utc>>,
    pub oldest_game: Option<DateTime<Utc>>,
}
