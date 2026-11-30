import type { DatabaseStats, RetentionPreview } from "@/api/settings";

export const RETENTIONS = ["1", "2", "5", "forever"] as const;

export type Retention = (typeof RETENTIONS)[number];

export const toYears = (retention: Retention) =>
    retention === "forever" ? null : Number(retention);

export const toRetention = (years: number | null): Retention =>
    RETENTIONS.find((retention) => toYears(retention) === years) ?? "5";

export const RETENTION_YEARS = RETENTIONS.map(toYears);

export const keptFor = (years: number | null) => years ?? Infinity;

export const bytesPerGame = (stats: DatabaseStats | undefined) =>
    stats && stats.gamesWithEvents > 0
        ? stats.eventBytes / stats.gamesWithEvents
        : 0;

/** Bytes that stay whatever the retention: results, scoreboards, stats. */
export const restBytes = (stats: DatabaseStats) =>
    Math.max(stats.bytes - stats.eventBytes, 0);

export const eventBytesFor = (stats: DatabaseStats, kept: number) =>
    bytesPerGame(stats) * kept;

export type RetentionChange = {
    years: number | null;
    kind: "delete" | "restore" | "shorter" | "longer";
    preview: RetentionPreview;
    freed: number;
    restored: number;
};

export function buildRetentionChange(
    pending: Retention | null,
    current: number | null,
    preview: RetentionPreview | undefined,
    perGame: number,
): RetentionChange | null {
    if (pending === null || preview === undefined) return null;

    const years = toYears(pending);
    if (years === current) return null;

    const longer = keptFor(years) > keptFor(current);
    const kind: RetentionChange["kind"] = longer
        ? preview.restorable > 0
            ? "restore"
            : "longer"
        : preview.expiring > 0
          ? "delete"
          : "shorter";

    return {
        years,
        kind,
        preview,
        freed: longer ? 0 : preview.expiring * perGame,
        restored: longer ? preview.restorable * perGame : 0,
    };
}
