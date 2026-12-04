import classNames from "classnames";

import type { Award } from "@/api/replays";
import { Chip } from "@/ui";
import { AWARD_VARIANTS } from "@/utils/image-variants";
import { GameIcon } from "../game-icon";

import styles from "./styles.module.css";

type AwardPillVariant = (typeof AWARD_VARIANTS)["pill" | "pillExport"];

export interface AwardPillProps {
    award: Award;
    iconOnlyWhenNarrow?: boolean;
    variant?: AwardPillVariant;
    inset?: boolean;
    uppercase?: boolean;
}

export function AwardPill({
    award,
    iconOnlyWhenNarrow,
    variant = AWARD_VARIANTS.pill,
    inset,
    uppercase,
}: AwardPillProps) {
    const name = award.name ?? award.type;

    return (
        <Chip
            size="sm"
            tone={award.type === "mvp" ? "mvp" : "neutral"}
            uppercase={uppercase}
            leading={
                <GameIcon
                    category="matchawards"
                    icon={award.icon}
                    label={name}
                    variant={variant}
                    className={styles.icon}
                />
            }
            className={classNames(styles.root, {
                [styles.inset]: inset,
                [styles.iconOnlyWhenNarrow]: iconOnlyWhenNarrow,
            })}
        >
            <span className={styles.label}>{name}</span>
        </Chip>
    );
}

export interface AwardPillsProps {
    awards: Award[];
    iconOnlyWhenNarrow?: boolean;
    variant?: AwardPillVariant;
    inset?: boolean;
    uppercase?: boolean;
}

export function AwardPills({
    awards,
    iconOnlyWhenNarrow,
    variant,
    inset,
    uppercase,
}: AwardPillsProps) {
    return (
        <>
            {awards.map((award) => (
                <AwardPill
                    key={award.type}
                    award={award}
                    iconOnlyWhenNarrow={iconOnlyWhenNarrow}
                    variant={variant}
                    inset={inset}
                    uppercase={uppercase}
                />
            ))}
        </>
    );
}
