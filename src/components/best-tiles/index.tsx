import classNames from "classnames";
import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "wouter";

import { Eyebrow, Skeleton, Typography } from "@/ui";

import styles from "./styles.module.css";

export type BestTile = {
    key: string;
    label: string;
    value: string;
    detail: ReactNode;
    icon: LucideIcon;
    replayId?: number;
    /** Overrides the page accent the tile's tint and watermark take. */
    tone?: string;
    badge?: ReactNode;
};

export type BestTilesLayout = "row" | "grid" | "pairs";

export interface BestTilesProps {
    tiles: BestTile[];
    /**
     * A row keeps the tiles on one line at xl; a grid wraps them, for lists of any
     * length; pairs puts two to a line at xl, for a card sharing its row with another.
     */
    layout?: BestTilesLayout;
}

const toneStyle = (tone: string | undefined) =>
    tone ? ({ "--accent": tone } as CSSProperties) : undefined;

export function BestTiles({ tiles, layout = "row" }: BestTilesProps) {
    return (
        <ul className={classNames(styles.tiles, styles[layout])}>
            {tiles.map((tile) => (
                <li
                    key={tile.key}
                    className={styles.item}
                    style={toneStyle(tile.tone)}
                >
                    {tile.replayId === undefined ? (
                        <div className={styles.tile}>
                            <TileBody tile={tile} />
                        </div>
                    ) : (
                        <Link
                            href={`/replays/${tile.replayId}`}
                            className={classNames(styles.tile, styles.link)}
                        >
                            <TileBody tile={tile} />
                        </Link>
                    )}
                </li>
            ))}
        </ul>
    );
}

interface TileBodyProps {
    tile: BestTile;
}

function TileBody({ tile }: TileBodyProps) {
    return (
        <>
            <tile.icon aria-hidden className={styles.watermark} />
            <Eyebrow truncate>{tile.label}</Eyebrow>
            <div className={styles.body}>
                <div className={styles.valueRow}>
                    <Typography display className={styles.value}>
                        {tile.value}
                    </Typography>
                    {tile.badge}
                </div>
                {/* A rich detail truncates its own text, and clipping it here
                    would cut what draws past its box, like a portrait's ring. */}
                <Typography
                    as="div"
                    size="sm"
                    variant="secondary"
                    truncate={typeof tile.detail === "string"}
                >
                    {tile.detail}
                </Typography>
            </div>
        </>
    );
}

export interface BestTilesSkeletonProps {
    count: number;
    layout?: BestTilesLayout;
    /** Stands in for a detail richer than a line of text, so the tiles keep their height. */
    detail?: ReactNode;
}

export function BestTilesSkeleton({
    count,
    layout = "row",
    detail,
}: BestTilesSkeletonProps) {
    return (
        <ul className={classNames(styles.tiles, styles[layout])}>
            {Array.from({ length: count }, (_, i) => (
                <li key={i} className={styles.item}>
                    <div className={styles.tile}>
                        <Eyebrow>
                            <Skeleton />
                        </Eyebrow>
                        <div className={styles.body}>
                            <Typography display className={styles.value}>
                                <Skeleton className={styles.valueBar} />
                            </Typography>
                            <Typography as="div" size="sm">
                                {detail ?? (
                                    <Skeleton className={styles.detailBar} />
                                )}
                            </Typography>
                        </div>
                    </div>
                </li>
            ))}
        </ul>
    );
}
