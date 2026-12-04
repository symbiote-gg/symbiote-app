import { useId } from "react";

// A honeycomb of pointy-top hexagons, the radar's shape. One tile holds a whole
// hexagon and the stem down to the next row; the side edges are clipped in half
// and meet the next tile's half.
const RADIUS = 40;
const WIDTH = Math.sqrt(3) * RADIUS;
const HEIGHT = 3 * RADIUS;

const MID = WIDTH / 2;
const TILE = [
    `M${MID} 0L${WIDTH} ${RADIUS / 2}V${RADIUS * 1.5}`,
    `L${MID} ${RADIUS * 2}L0 ${RADIUS * 1.5}V${RADIUS / 2}Z`,
    `M${MID} ${RADIUS * 2}V${HEIGHT}`,
].join("");

export interface LatticeProps {
    className?: string;
}

export function Lattice({ className }: LatticeProps) {
    const id = useId();

    return (
        <svg className={className} aria-hidden>
            <defs>
                <pattern
                    id={id}
                    width={WIDTH}
                    height={HEIGHT}
                    patternUnits="userSpaceOnUse"
                >
                    <path d={TILE} fill="none" stroke="currentColor" />
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
    );
}
