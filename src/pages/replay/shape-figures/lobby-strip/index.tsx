import { useTranslations } from "use-intl";

import type { ReplayPlayerDetail } from "@/api/replays";
import type { FormAxis, ShapeFigure } from "@/api/stats";
import { SidePortrait } from "@/components";
import { useFormatFigure } from "@/hooks/useFormatFigure";
import { usePlotWidth } from "@/hooks/usePlotWidth";
import { Tooltip, Typography } from "@/ui";

import styles from "./styles.module.css";

// The xs portrait's size, kept inside the strip at both ends.
const PORTRAIT_PX = 24;

export interface LobbyStripProps {
    axis: FormAxis;
    figure: ShapeFigure;
    players: ReplayPlayerDetail[];
    allyTeam: number;
    ownerId: number;
}

// Better always sits to the right, so fewer deaths are flipped.
export function LobbyStrip({
    axis,
    figure,
    players,
    allyTeam,
    ownerId,
}: LobbyStripProps) {
    const t = useTranslations("replay.shapeFigures");
    const formatFigure = useFormatFigure();
    const { ref, width } = usePlotWidth();

    const max = Math.max(...figure.lobby.map((entry) => entry.value));
    const fewerIsBetter = axis === "survival";

    const position = (value: number) => {
        // A lobby all on zero has no one ahead, whichever way is better.
        if (max === 0) return width - PORTRAIT_PX / 2;

        const share = value / max;
        const better = fewerIsBetter ? 1 - share : share;
        return PORTRAIT_PX / 2 + better * (width - PORTRAIT_PX);
    };

    const better = (a: number, b: number) => (fewerIsBetter ? a < b : a > b);

    const tied = (value: number) =>
        figure.lobby.filter((other) => other.value === value).length > 1;

    const place = (value: number) =>
        1 + figure.lobby.filter((other) => better(other.value, value)).length;

    // The leader has their own column, so only the owner keeps a spot on top.
    const shown = figure.lobby.filter(
        (entry) =>
            entry.playerId !== figure.leaderId || entry.playerId === ownerId,
    );

    const ownerFirst = (a: ReplayPlayerDetail, b: ReplayPlayerDetail) =>
        Number(a.playerId === ownerId) - Number(b.playerId === ownerId);

    // Players on the same value share one spot and one tooltip, as their
    // portraits sit right on top of each other.
    const values = [...new Set(shown.map((entry) => entry.value))];
    const groups = values.map((value) => ({
        value,
        players: shown
            .filter((entry) => entry.value === value)
            .flatMap((entry) =>
                players.filter((p) => p.playerId === entry.playerId),
            )
            .sort(ownerFirst),
    }));

    const hasOwner = (group: (typeof groups)[number]) =>
        group.players.some((p) => p.playerId === ownerId);

    // The owner's spot is drawn last, so it stays on top where spots overlap.
    const ordered = [
        ...groups.filter((group) => !hasOwner(group)),
        ...groups.filter(hasOwner),
    ];

    return (
        <div ref={ref} className={styles.root} aria-hidden>
            <span className={styles.track} />
            {width > 0 &&
                ordered.map((group) => (
                    <span
                        key={group.value}
                        className={styles.spot}
                        style={{ left: position(group.value) }}
                    >
                        <Tooltip
                            content={
                                <span className={styles.tip}>
                                    {group.players.map((player) => (
                                        <Typography
                                            key={player.playerId}
                                            as="span"
                                            size="xs"
                                        >
                                            <span className={styles.tipName}>
                                                {player.name}
                                            </span>{" "}
                                            <span className={styles.tipHero}>
                                                {player.heroName}
                                            </span>
                                        </Typography>
                                    ))}
                                    <Typography
                                        as="span"
                                        size="xs"
                                        variant="tertiary"
                                    >
                                        {t("portrait", {
                                            place: t("ordinal", {
                                                place: place(group.value),
                                                tied: String(tied(group.value)),
                                            }),
                                            value: formatFigure(
                                                axis,
                                                group.value,
                                            ),
                                        })}
                                    </Typography>
                                </span>
                            }
                        >
                            <span className={styles.stack}>
                                {group.players.map((player) => (
                                    <SidePortrait
                                        key={player.playerId}
                                        player={player}
                                        side={
                                            player.team === allyTeam
                                                ? "ally"
                                                : "enemy"
                                        }
                                        owner={player.playerId === ownerId}
                                        size="xs"
                                    />
                                ))}
                            </span>
                        </Tooltip>
                    </span>
                ))}
        </div>
    );
}
