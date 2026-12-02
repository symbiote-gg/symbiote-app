import {
    Castle,
    CircleDot,
    Handshake,
    HeartPlus,
    type LucideIcon,
    Shield,
    Star,
    Swords,
    Target,
    Tent,
    Tombstone,
} from "lucide-react";
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "use-intl";

import type { CareerTotals } from "@/api/heroes";
import { useFormatStat } from "@/hooks/useFormatStat";
import { StatTile, type StatTileProps } from "@/ui";

export const CAREER_TILES = [
    "kills",
    "assists",
    "deaths",
    "heroDamage",
    "siegeDamage",
    "healing",
    "damageTaken",
    "xp",
    "globes",
    "camps",
] as const;

export type CareerTileKey = (typeof CAREER_TILES)[number];

type Tile = {
    icon: LucideIcon;
    label: string;
    value: string;
    detail: string | undefined;
    accent?: StatTileProps["accent"];
};

export interface CareerTilesProps {
    totals: CareerTotals;
    /** Whether the healing tile counts healing done to the team or to oneself. */
    healing: "team" | "self";
    /** The tiles shown, in order. */
    tiles?: readonly CareerTileKey[];
    className?: string;
    /** Tiles of the caller's own, before the career ones. */
    children?: ReactNode;
}

export function CareerTiles({
    totals,
    healing,
    tiles = CAREER_TILES,
    className,
    children,
}: CareerTilesProps) {
    const t = useTranslations("career");
    const format = useFormatter();
    const { total, compact } = useFormatStat();

    const perGame = (value: number | null) =>
        value === null
            ? undefined
            : t("perGameDetail", { value: compact(value, { fixed: true }) });

    const team = healing === "team";

    const tile = (key: CareerTileKey): Tile => {
        switch (key) {
            case "kills":
                return {
                    icon: Swords,
                    label: t("kills"),
                    value: format.number(totals.kills),
                    detail: perGame(totals.avgKills),
                };
            case "assists":
                return {
                    icon: Handshake,
                    label: t("assists"),
                    value: format.number(totals.assists),
                    detail: perGame(totals.avgAssists),
                };
            case "deaths":
                return {
                    icon: Tombstone,
                    label: t("deaths"),
                    value: format.number(totals.deaths),
                    detail: perGame(totals.avgDeaths),
                    accent: "loss",
                };
            case "heroDamage":
                return {
                    icon: Target,
                    label: t("heroDamage"),
                    value: total(totals.heroDamage),
                    detail: perGame(totals.avgHeroDamage),
                };
            case "siegeDamage":
                return {
                    icon: Castle,
                    label: t("siegeDamage"),
                    value: total(totals.siegeDamage),
                    detail: perGame(totals.avgSiegeDamage),
                };
            case "healing":
                return {
                    icon: HeartPlus,
                    label: team ? t("healing") : t("selfHealing"),
                    value: total(team ? totals.healing : totals.selfHealing),
                    detail: perGame(
                        team ? totals.avgHealing : totals.avgSelfHealing,
                    ),
                };
            case "damageTaken":
                return {
                    icon: Shield,
                    label: t("damageTaken"),
                    value: total(totals.damageTaken),
                    detail: perGame(totals.avgDamageTaken),
                };
            case "xp":
                return {
                    icon: Star,
                    label: t("xp"),
                    value: total(totals.xp),
                    detail: perGame(totals.avgXp),
                };
            case "globes":
                return {
                    icon: CircleDot,
                    label: t("globes"),
                    value: format.number(totals.globes),
                    detail: perGame(totals.globes / totals.games),
                };
            case "camps":
                return {
                    icon: Tent,
                    label: t("camps"),
                    value: format.number(totals.camps),
                    detail: perGame(totals.camps / totals.games),
                };
        }
    };

    return (
        <div className={className}>
            {children}
            {tiles.map((key) => (
                <StatTile key={key} variant="panel" {...tile(key)} />
            ))}
        </div>
    );
}
