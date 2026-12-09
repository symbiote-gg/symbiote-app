import { snapdom } from "@zumer/snapdom";
import { useEffect, useState } from "react";

import { copyPngToClipboard, savePng } from "@/api/replays";

const COPIED_MS = 2000;
// 1200x675 card out as 1600x900: sharp when opened full size, small enough to
// build quickly.
const WIDTH = 1600;

export type MatchCardStatus = "idle" | "building" | "copying" | "copied";

async function capture(node: HTMLElement) {
    await document.fonts.ready;
    await Promise.all(
        Array.from(node.querySelectorAll("img"), (img) =>
            img.decode().catch(() => undefined),
        ),
    );

    // dpr pinned so the output size doesn't follow the monitor's scaling.
    // fast: false yields about every frame, shortening the page's stalls.
    const blob = await snapdom.toBlob(node, {
        width: WIDTH,
        dpr: 1,
        format: "png",
        fast: false,
    });
    return new Uint8Array(await blob.arrayBuffer());
}

async function tryCopy(png: Uint8Array) {
    try {
        await copyPngToClipboard(png);
        return true;
    } catch (error) {
        console.error("copying the match card failed", error);
        return false;
    }
}

/**
 * Builds the match card into a PNG once; copying and saving are separate steps.
 * `staged` asks for the card to be mounted offscreen, its node handed back
 * through `setNode`.
 */
export function useMatchCard(fileName: string) {
    const [status, setStatus] = useState<MatchCardStatus>("idle");
    const [node, setNode] = useState<HTMLDivElement | null>(null);
    const [png, setPng] = useState<Uint8Array | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [copyFailed, setCopyFailed] = useState(false);
    const [buildFailed, setBuildFailed] = useState(false);
    const [saveFailed, setSaveFailed] = useState(false);

    const staged = status === "building";

    const finishCopy = (copied: boolean) => {
        setCopyFailed(!copied);
        setStatus(copied ? "copied" : "idle");
    };

    useEffect(() => {
        if (!staged || !node) return;

        let cancelled = false;

        const run = async () => {
            try {
                const bytes = await capture(node);
                if (cancelled) return;

                setPng(bytes);
                setPreviewUrl(
                    URL.createObjectURL(
                        new Blob([bytes], { type: "image/png" }),
                    ),
                );
                setStatus("idle");
            } catch (error) {
                console.error("match card failed", error);
                if (!cancelled) setStatus("idle");
            }
        };

        run();

        return () => {
            cancelled = true;
        };
    }, [staged, node]);

    useEffect(() => {
        if (status !== "copied") return;

        const timeout = setTimeout(() => setStatus("idle"), COPIED_MS);

        return () => clearTimeout(timeout);
    }, [status]);

    useEffect(() => {
        if (!previewUrl) return;

        return () => URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    const copy = async () => {
        if (!png || status === "copying") return;

        setStatus("copying");
        finishCopy(await tryCopy(png));
    };

    // The card can't change while the page is open, so it is built once.
    const build = () => {
        if (status === "building" || png) return;

        setBuildFailed(false);
        setStatus("building");
    };

    const save = async () => {
        if (!png) return;

        try {
            await savePng(png, fileName);
            setSaveFailed(false);
        } catch (error) {
            console.error("saving the match card failed", error);
            setSaveFailed(true);
        }
    };

    return {
        status,
        staged,
        setNode,
        previewUrl,
        copyFailed,
        buildFailed,
        saveFailed,
        build,
        copy,
        save,
    };
}
