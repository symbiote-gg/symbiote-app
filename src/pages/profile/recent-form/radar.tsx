import classNames from "classnames";
import type { CSSProperties } from "react";
import { useFormatter, useTranslations } from "use-intl";

import type { FormAxis, FormAxisRow } from "@/api/stats";
import { Eyebrow, Legend, type LegendItem, Skeleton, Typography } from "@/ui";

import styles from "./styles.module.css";

// Clockwise from the top, in the order the backend sends them.
const AXES: FormAxis[] = [
    "heroDamage",
    "siegeDamage",
    "xp",
    "killParticipation",
    "survival",
    "camps",
];

const RADIUS = 95;
const RINGS = [25, 50, 75, 100];
const USUAL = 50;

const angle = (index: number) => (index / AXES.length) * 2 * Math.PI;

function point(index: number, value: number) {
    const r = (RADIUS * value) / 100;

    return {
        x: r * Math.sin(angle(index)),
        y: -r * Math.cos(angle(index)),
    };
}

// The view box hugs the outer ring; the labels get their room from the chart's padding.
const HALF_WIDTH = Math.max(
    ...AXES.map((_, index) => Math.abs(point(index, 100).x)),
);
const VIEW_BOX = `${-HALF_WIDTH} ${-RADIUS} ${2 * HALF_WIDTH} ${2 * RADIUS}`;
const AREA_STYLE: CSSProperties = { aspectRatio: `${HALF_WIDTH} / ${RADIUS}` };

// An unrated axis is left out rather than drawn at 0, which would read as a bad game.
function polygon(values: (number | null)[]) {
    return values
        .flatMap((value, index) => {
            if (value === null) return [];

            const { x, y } = point(index, value);
            return `${x},${y}`;
        })
        .join(" ");
}

type Side = "top" | "right" | "bottom" | "left";

function side(index: number): Side {
    if (index === 0) return "top";
    if (index === AXES.length / 2) return "bottom";
    return index < AXES.length / 2 ? "right" : "left";
}

// Labels are anchored at their axis's tip by the edge facing the chart, so long
// names and deltas grow outwards.
function labelStyle(index: number): CSSProperties {
    const { x, y } = point(index, 100);

    return {
        left: `${((x + HALF_WIDTH) / (2 * HALF_WIDTH)) * 100}%`,
        top: `${((y + RADIUS) / (2 * RADIUS)) * 100}%`,
    };
}

// A few points either way is the swing between games, not form.
function deltaTone(delta: number) {
    if (delta >= 3) return styles.up;
    if (delta > -3) return styles.flat;
    if (delta > -10) return styles.down;
    return styles.drop;
}

export interface RadarProps {
    /** Null while loading. */
    axes: FormAxisRow[] | null;
    weeks: number;
}

export function Radar({ axes, weeks }: RadarProps) {
    const t = useTranslations("profile.recentForm");
    const format = useFormatter();

    const rows = AXES.map((axis) => axes?.find((row) => row.axis === axis));
    const recent = rows.map((row) => row?.recent ?? null);
    const previous = rows.map((row) => row?.previous ?? null);
    const hasPrevious = rows.some((row) => row && row.previous !== null);

    const legend: LegendItem[] = [
        {
            key: "recent",
            label: t("legend.recent", { weeks }),
            swatch: styles.recentSwatch,
        },
    ];
    if (hasPrevious) {
        legend.push({
            key: "previous",
            label: t("legend.previous", { weeks }),
            swatch: styles.previousSwatch,
        });
    }

    return (
        <>
            <div className={styles.chart}>
                <div className={styles.area} style={AREA_STYLE}>
                    <svg className={styles.plot} viewBox={VIEW_BOX} aria-hidden>
                        {RINGS.map((ring) => (
                            <polygon
                                key={ring}
                                className={classNames(styles.ring, {
                                    [styles.usual]: ring === USUAL,
                                })}
                                points={polygon(AXES.map(() => ring))}
                            />
                        ))}
                        {AXES.map((axis, index) => {
                            const { x, y } = point(index, 100);
                            return (
                                <line
                                    key={axis}
                                    className={styles.spoke}
                                    x1={0}
                                    y1={0}
                                    x2={x}
                                    y2={y}
                                />
                            );
                        })}
                        {hasPrevious && (
                            <polygon
                                className={styles.previous}
                                points={polygon(previous)}
                            />
                        )}
                        {axes && (
                            <>
                                <polygon
                                    className={styles.recent}
                                    points={polygon(recent)}
                                />
                                {rows.map((row, index) => {
                                    if (row?.recent == null) return null;

                                    const { x, y } = point(index, row.recent);
                                    return (
                                        <circle
                                            key={row.axis}
                                            className={styles.dot}
                                            cx={x}
                                            cy={y}
                                            r={3.5}
                                        />
                                    );
                                })}
                            </>
                        )}
                    </svg>
                    {AXES.map((axis, index) => {
                        const row = rows[index];
                        const delta =
                            row?.recent != null && row.previous !== null
                                ? row.recent - row.previous
                                : null;

                        return (
                            <div
                                key={axis}
                                className={classNames(
                                    styles.label,
                                    styles[side(index)],
                                )}
                                style={labelStyle(index)}
                            >
                                <Eyebrow noWrap>{t(`axes.${axis}`)}</Eyebrow>
                                <div className={styles.figures}>
                                    <Typography
                                        as="span"
                                        display
                                        className={styles.value}
                                    >
                                        {!axes ? (
                                            <Skeleton
                                                className={styles.valueBar}
                                            />
                                        ) : (
                                            (row?.recent ?? t("noValue"))
                                        )}
                                    </Typography>
                                    {delta !== null && (
                                        <Typography
                                            as="span"
                                            size="sm"
                                            mono
                                            className={classNames(
                                                styles.delta,
                                                deltaTone(delta),
                                            )}
                                        >
                                            {format.number(delta, {
                                                signDisplay: "exceptZero",
                                            })}
                                        </Typography>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            {axes && (
                <Legend size="xs" className={styles.legend} items={legend} />
            )}
        </>
    );
}
