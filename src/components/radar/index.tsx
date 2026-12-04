import classNames from "classnames";
import { type AnimationPlaybackControls, animate } from "motion";
import { type CSSProperties, useEffect, useLayoutEffect, useRef } from "react";
import { useFormatter, useTranslations } from "use-intl";

import type { FormAxis, FormAxisRow } from "@/api/stats";
import {
    Eyebrow,
    Legend,
    type LegendItem,
    Skeleton,
    Tooltip,
    Typography,
} from "@/ui";
import { EASE_SETTLE_CURVE, TRAVEL_MS, reducedMotion } from "@/utils/motion";
import { Flame } from "../flame";

import styles from "./styles.module.css";

// Clockwise from the top, in the order the backend sends them.
const AXES: FormAxis[] = [
    "heroDamage",
    "siegeDamage",
    "xp",
    "killParticipation",
    "survival",
    "healing",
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

type Values = (number | null)[];

interface Shape {
    recent: Values;
    previous: Values;
}

const sameValues = (a: Values, b: Values) =>
    a.length === b.length && a.every((value, index) => value === b[index]);

const sameShape = (a: Shape | null, b: Shape | null) =>
    a === b ||
    (a !== null &&
        b !== null &&
        sameValues(a.recent, b.recent) &&
        sameValues(a.previous, b.previous));

// An axis gaining or losing its rating grows out of or shrinks into the centre.
const blend = (from: Values, to: Values, progress: number) =>
    to.map((value, index) => {
        const start = from[index] ?? 0;
        return start + ((value ?? 0) - start) * progress;
    });

interface Morph {
    target: Shape | null;
    shown: Shape | null;
    tween: AnimationPlaybackControls | null;
}

// Drawn here and not through React, so a change morphs from whatever is on
// screen, mid-tween included.
function useMorph(target: Shape | null) {
    const recentRef = useRef<SVGPolygonElement>(null);
    const previousRef = useRef<SVGPolygonElement>(null);
    const dotsRef = useRef<SVGGElement>(null);
    const morph = useRef<Morph>({ target: null, shown: null, tween: null });

    useLayoutEffect(() => {
        const state = morph.current;
        if (sameShape(state.target, target)) return;

        state.target = target;
        state.tween?.stop();
        state.tween = null;

        if (!target) {
            state.shown = null;
            return;
        }

        const draw = (shape: Shape) => {
            recentRef.current?.setAttribute("points", polygon(shape.recent));
            previousRef.current?.setAttribute(
                "points",
                polygon(shape.previous),
            );

            const dots = dotsRef.current?.children ?? [];
            shape.recent.forEach((value, index) => {
                const dot = dots[index];
                if (!dot) return;

                if (value === null) {
                    dot.setAttribute("display", "none");
                    return;
                }

                const { x, y } = point(index, value);
                dot.removeAttribute("display");
                dot.setAttribute("cx", String(x));
                dot.setAttribute("cy", String(y));
            });

            state.shown = shape;
        };

        const from = state.shown;
        if (!from || reducedMotion()) {
            draw(target);
            return;
        }

        state.tween = animate(0, 1, {
            duration: TRAVEL_MS / 1000,
            ease: [...EASE_SETTLE_CURVE],
            onUpdate: (progress) =>
                draw({
                    recent: blend(from.recent, target.recent, progress),
                    previous: blend(from.previous, target.previous, progress),
                }),
            onComplete: () => {
                draw(target);
                state.tween = null;
            },
        });
    });

    useEffect(() => () => morph.current.tween?.stop(), []);

    return { recentRef, previousRef, dotsRef };
}

export interface RadarLegend {
    recent: string;
    previous: string;
}

export interface RadarProps {
    /** Null while loading. */
    axes: FormAxisRow[] | null;
    /** Left out, a single shape goes without one. */
    legend?: RadarLegend;
    /** Off where the chart is captured still, as the flame only reads animated. */
    flame?: boolean;
}

export function Radar({ axes, legend, flame = true }: RadarProps) {
    const t = useTranslations("radar");
    const format = useFormatter();

    const rows = AXES.map((axis) => axes?.find((row) => row.axis === axis));
    const recent = rows.map((row) => row?.recent ?? null);
    const previous = rows.map((row) => row?.previous ?? null);
    const hasPrevious = rows.some((row) => row && row.previous !== null);

    const { recentRef, previousRef, dotsRef } = useMorph(
        axes ? { recent, previous } : null,
    );

    const legendItems: LegendItem[] = [];
    if (legend) {
        legendItems.push({
            key: "recent",
            label: legend.recent,
            swatch: styles.recentSwatch,
        });
    }
    if (legend && hasPrevious) {
        legendItems.push({
            key: "previous",
            label: legend.previous,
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
                        {axes && (
                            <>
                                <polygon
                                    ref={previousRef}
                                    className={styles.previous}
                                />
                                <polygon
                                    ref={recentRef}
                                    className={styles.recent}
                                />
                                <g ref={dotsRef}>
                                    {AXES.map((axis) => (
                                        <circle
                                            key={axis}
                                            className={styles.dot}
                                            r={3.5}
                                        />
                                    ))}
                                </g>
                            </>
                        )}
                    </svg>
                    {AXES.map((axis, index) => {
                        const row = rows[index];
                        const maxed = row?.recent === 100;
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
                                {axis === "killParticipation" ? (
                                    <Tooltip
                                        content={t("killParticipationName")}
                                        description={t("killParticipationHint")}
                                    >
                                        <Eyebrow noWrap>
                                            {t(`axes.${axis}`)}
                                        </Eyebrow>
                                    </Tooltip>
                                ) : (
                                    <Eyebrow noWrap>
                                        {t(`axes.${axis}`)}
                                    </Eyebrow>
                                )}
                                <div className={styles.figures}>
                                    <Typography
                                        as="span"
                                        display
                                        className={classNames(styles.value, {
                                            [styles.maxed]: maxed,
                                            [styles.flamed]: maxed && flame,
                                        })}
                                    >
                                        {maxed && flame && <Flame />}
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
            {axes && legend && (
                <Legend
                    size="xs"
                    className={styles.legend}
                    items={legendItems}
                />
            )}
        </>
    );
}
