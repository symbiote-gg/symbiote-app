import type { CSSProperties } from "react";

/** Sets `--hero-accent`, left to the stylesheet's fallback on a hero without one. */
export const heroAccentStyle = (accent: string | null | undefined) =>
    accent ? ({ "--hero-accent": accent } as CSSProperties) : undefined;
