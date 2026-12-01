import type { ChatPhrase } from "@/utils/timeline/chat-summary";
import { type Emoticons, splitEmoticons } from "@/utils/timeline/emoticons";

const MAX_WORDS = 60;
const MIN_REM = 0.75;
const MAX_REM = 2.75;
/** Matches `leading-tight` on a word. */
const LINE_HEIGHT = 1.25;
/** Matches the `.phrase img` size. */
const EMOTICON_EM = 1.1;
const GAP_X = 8;
const GAP_Y = 2;
/** Wider than tall, so the cloud fills a card row instead of a circle. */
const STRETCH = 2.2;
/** Radial growth per full spiral turn, in px; under the smallest word height so no gap is skipped. */
const SPIRAL_PITCH = 6;
/** Distance between spiral samples, in px, so outer rings are sampled as densely as the centre. */
const ARC_STEP = 3;

interface Size {
    width: number;
    height: number;
}

interface Box extends Size {
    x: number;
    y: number;
}

export interface Layout extends Size {
    boxes: Box[];
}

const overlaps = (a: Box, b: Box) =>
    a.x < b.x + b.width + GAP_X &&
    b.x < a.x + a.width + GAP_X &&
    a.y < b.y + b.height + GAP_Y &&
    b.y < a.y + a.height + GAP_Y;

/** Distance from the centre in units of the stretched ellipse, so equal values trace the cloud's outline. */
const ellipticDistance = (x: number, y: number) => Math.hypot(x / STRETCH, y);

const farCorner = (box: Box) =>
    Math.max(
        ellipticDistance(box.x, box.y),
        ellipticDistance(box.x + box.width, box.y),
        ellipticDistance(box.x, box.y + box.height),
        ellipticDistance(box.x + box.width, box.y + box.height),
    );

/**
 * Biggest first, each walked out along a spiral to the free spot whose far
 * corner sits most inside the ellipse. A box's far corner is never closer than
 * its centre, so the walk stops once the spiral passes the best corner found.
 */
function placeWords(sizes: Size[]): Layout {
    const boxes: Box[] = [];

    for (const { width, height } of sizes) {
        let best: Box | null = null;
        let bestDistance = Infinity;

        for (let turn = 0; ;) {
            const radius = (SPIRAL_PITCH * turn) / (2 * Math.PI);
            if (radius > bestDistance) break;

            const box = {
                x: STRETCH * radius * Math.cos(turn) - width / 2,
                y: radius * Math.sin(turn) - height / 2,
                width,
                height,
            };

            if (!boxes.some((placed) => overlaps(box, placed))) {
                const distance = farCorner(box);
                if (distance < bestDistance) {
                    best = box;
                    bestDistance = distance;
                }
            }

            turn += ARC_STEP / Math.max(radius, 1);
        }

        boxes.push(best!);
    }

    if (boxes.length === 0) return { boxes, width: 0, height: 0 };

    const left = Math.min(...boxes.map((box) => box.x));
    const top = Math.min(...boxes.map((box) => box.y));
    const right = Math.max(...boxes.map((box) => box.x + box.width));
    const bottom = Math.max(...boxes.map((box) => box.y + box.height));

    return {
        boxes: boxes.map((box) => ({
            ...box,
            x: box.x - left,
            y: box.y - top,
        })),
        width: right - left,
        height: bottom - top,
    };
}

// Square root, so size tracks area and one "gg" spam doesn't flatten the rest.
export const fontRem = (count: number, max: number) =>
    max > 1
        ? MIN_REM + (MAX_REM - MIN_REM) * Math.sqrt((count - 1) / (max - 1))
        : (MIN_REM + MAX_REM) / 2;

export const topWords = (words: ChatPhrase[]) => words.slice(0, MAX_WORDS);

let canvas: CanvasRenderingContext2D | null = null;

function measureWord(
    label: string,
    fontPx: number,
    family: string,
    emoticons: Emoticons | null,
): Size {
    canvas ??= document.createElement("canvas").getContext("2d");
    if (!canvas) return { width: 0, height: 0 };

    canvas.font = `600 ${fontPx}px ${family}`;

    const width = splitEmoticons(label, emoticons).reduce(
        (sum, part) =>
            sum +
            (typeof part === "string"
                ? canvas!.measureText(part).width
                : fontPx * EMOTICON_EM),
        0,
    );

    return { width: Math.ceil(width), height: fontPx * LINE_HEIGHT };
}

export function layoutWords(
    words: ChatPhrase[],
    family: string,
    remPx: number,
    emoticons: Emoticons | null,
) {
    const shown = topWords(words);
    const max = shown[0]?.count ?? 1;

    return placeWords(
        shown.map((phrase) =>
            measureWord(
                phrase.label,
                fontRem(phrase.count, max) * remPx,
                family,
                emoticons,
            ),
        ),
    );
}

export const sideOfPhrase = (phrase: ChatPhrase) =>
    phrase.ally > phrase.enemy
        ? "ally"
        : phrase.enemy > phrase.ally
          ? "enemy"
          : null;
