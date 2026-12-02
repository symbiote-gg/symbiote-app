import {
    Castle,
    Flame,
    Handshake,
    HeartPlus,
    Star,
    Swords,
    Target,
    Tombstone,
    Trophy,
} from "lucide-react";
import { useTranslations } from "use-intl";

import { TimePanelSkeleton } from "@/components";
import { GemIcon } from "@/pages/profile/score-card/gem";
import { Skeleton, StatTile, Typography } from "@/ui";

import styles from "./styles.module.css";

const RECAP_TILES = [
    { key: "winStreak", icon: Flame },
    { key: "careerWinRate", icon: Trophy },
    { key: "careerScore", icon: GemIcon },
] as const;

const CAREER_TILES = [
    { key: "healing", icon: HeartPlus },
    { key: "xp", icon: Star },
    { key: "kills", icon: Swords },
    { key: "assists", icon: Handshake },
    { key: "deaths", icon: Tombstone },
    { key: "heroDamage", icon: Target },
    { key: "siegeDamage", icon: Castle },
] as const;

export function ResultSkeleton() {
    return (
        <div className={styles.result}>
            <Skeleton className={styles.heroBar} />
            <div className={styles.overall}>
                <Typography as="p" display className={styles.rate}>
                    <Skeleton className={styles.rateBar} />
                </Typography>
                <Typography as="p" mono className={styles.record}>
                    <Skeleton className={styles.recordBar} />
                </Typography>
            </div>
        </div>
    );
}

export function HeaderBodySkeleton() {
    const t = useTranslations("recap");
    const career = useTranslations("career");

    const tiles = [
        ...RECAP_TILES.map(({ key, icon }) => ({ key, icon, label: t(key) })),
        ...CAREER_TILES.map(({ key, icon }) => ({
            key,
            icon,
            label: career(key),
        })),
    ];

    return (
        <div className={styles.body}>
            <TimePanelSkeleton title={t("thisWeek")} />
            <div className={styles.tiles}>
                {tiles.map(({ key, icon, label }) => (
                    <StatTile
                        key={key}
                        variant="panel"
                        icon={icon}
                        label={label}
                        value={<Skeleton />}
                        detail={<Skeleton className={styles.detailBar} />}
                    />
                ))}
            </div>
        </div>
    );
}
