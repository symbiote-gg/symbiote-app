import { invoke } from "@tauri-apps/api/core";

export type Settings = {
    /** `null` keeps timelines forever. */
    eventRetentionYears: number | null;
};

export type RetentionPreview = {
    expiring: number;
    /** Expiring games whose replay file is gone, so their timeline can't come back. */
    lost: number;
    restorable: number;
    /** Games in range that have their timeline once it's applied. */
    kept: number;
    /** Purged games in range whose replay file is gone, so their timeline stays purged. */
    unrestorable: number;
    /** Games played before it lose their timeline, `null` if kept forever. */
    cutoff: string | null;
};

export type DatabaseStats = {
    bytes: number;
    /** Out of `bytes`, the pages the events and their index take. */
    eventBytes: number;
    gamesWithEvents: number;
};

export type ReplaysFolderStats = {
    path: string | null;
    watching: boolean;
    replays: number;
    lastImport: string | null;
    oldestGame: string | null;
};

export const getSettings = () => invoke<Settings>("get_settings");

export const previewEventRetention = (years: number | null) =>
    invoke<RetentionPreview>("preview_event_retention", { years });

export const setEventRetention = (years: number | null) =>
    invoke<void>("set_event_retention", { years });

export const getDatabaseStats = () =>
    invoke<DatabaseStats>("get_database_stats");

export const getReplaysFolder = () =>
    invoke<ReplaysFolderStats>("get_replays_folder");

/** Resolves to `null` if the user cancels the folder picker. */
export const changeReplaysFolder = () =>
    invoke<ReplaysFolderStats | null>("change_replays_folder");

export const openReplaysFolder = () => invoke<void>("open_replays_folder");
