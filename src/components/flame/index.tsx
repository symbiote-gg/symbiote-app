import classNames from "classnames";
import { useEffect, useId, useRef } from "react";

import { reducedMotion } from "@/utils/motion";

import styles from "./styles.module.css";

const WIDTH = 60;
const HEIGHT = 80;
const BASE_Y = HEIGHT - 6;
const FRAME_MS = 1000 / 30;
const MAX_DT = 0.1;
const STILL_STEPS = 40;

interface Layer {
    count: number;
    spread: number;
    radius: [number, number];
    life: [number, number];
    rise: [number, number];
}

// The core burns shorter and narrower, so the outer layer shows as its edge.
const OUTER: Layer = {
    count: 22,
    spread: 18,
    radius: [7, 11],
    life: [0.7, 1.2],
    rise: [45, 65],
};

const CORE: Layer = {
    count: 14,
    spread: 10,
    radius: [5, 8],
    life: [0.5, 0.8],
    rise: [30, 45],
};

interface Tongue {
    x: number;
    radius: number;
    life: number;
    rise: number;
    phase: number;
    age: number;
}

const between = ([min, max]: [number, number]) =>
    min + Math.random() * (max - min);

function spawn(layer: Layer, spread: boolean): Tongue {
    const life = between(layer.life);

    return {
        x: WIDTH / 2 + between([-layer.spread, layer.spread]),
        radius: between(layer.radius),
        life,
        rise: between(layer.rise),
        phase: between([0, Math.PI * 2]),
        age: spread ? between([0, life]) : 0,
    };
}

// A tongue drifts to the middle as it rises and shrinks, so the merged blob
// tapers to a tip.
function place(circle: Element, tongue: Tongue, time: number) {
    const progress = tongue.age / tongue.life;
    const sway = Math.sin(time * 6 + tongue.phase) * 3 * progress;
    const x = tongue.x + (WIDTH / 2 - tongue.x) * progress * 0.7 + sway;
    const y = BASE_Y - tongue.rise * progress;
    const radius = tongue.radius * (1 - progress);

    circle.setAttribute("cx", x.toFixed(2));
    circle.setAttribute("cy", y.toFixed(2));
    circle.setAttribute("r", Math.max(radius, 0).toFixed(2));
}

function step(
    layer: Layer,
    tongues: Tongue[],
    group: SVGGElement,
    dt: number,
    time: number,
) {
    tongues.forEach((tongue, index) => {
        tongue.age += dt;
        if (tongue.age >= tongue.life) tongues[index] = spawn(layer, false);

        const circle = group.children[index];
        if (circle) place(circle, tongues[index]!, time);
    });
}

export interface FlameProps {
    className?: string;
}

export function Flame({ className }: FlameProps) {
    const id = useId();
    const outerRef = useRef<SVGGElement>(null);
    const coreRef = useRef<SVGGElement>(null);

    useEffect(() => {
        const outerGroup = outerRef.current;
        const coreGroup = coreRef.current;
        if (!outerGroup || !coreGroup) return;

        const outer = Array.from({ length: OUTER.count }, () =>
            spawn(OUTER, true),
        );
        const core = Array.from({ length: CORE.count }, () =>
            spawn(CORE, true),
        );

        const tick = (dt: number, time: number) => {
            step(OUTER, outer, outerGroup, dt, time);
            step(CORE, core, coreGroup, dt, time);
        };

        if (reducedMotion()) {
            for (let index = 0; index < STILL_STEPS; index++) {
                tick(FRAME_MS / 1000, (index * FRAME_MS) / 1000);
            }
            return;
        }

        let frame = 0;
        let last = performance.now();

        const loop = (now: number) => {
            frame = requestAnimationFrame(loop);

            const elapsed = now - last;
            if (elapsed < FRAME_MS) return;

            last = now;
            tick(Math.min(elapsed / 1000, MAX_DT), now / 1000);
        };

        tick(0, last / 1000);
        frame = requestAnimationFrame(loop);

        return () => cancelAnimationFrame(frame);
    }, []);

    const goo = `${id}-goo`;

    return (
        <svg
            className={classNames(styles.flame, className)}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="xMidYMax meet"
            aria-hidden
        >
            <defs>
                {/* Blurs the circles together, then hardens the alpha back to
                    an edge, so they read as one flame instead of bubbles. */}
                <filter id={goo}>
                    <feGaussianBlur stdDeviation={3} />
                    <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
                </filter>
            </defs>
            <g ref={outerRef} className={styles.outer} filter={`url(#${goo})`}>
                {Array.from({ length: OUTER.count }, (_, index) => (
                    <circle key={index} />
                ))}
            </g>
            <g ref={coreRef} className={styles.core} filter={`url(#${goo})`}>
                {Array.from({ length: CORE.count }, (_, index) => (
                    <circle key={index} />
                ))}
            </g>
        </svg>
    );
}
