import classNames from "classnames";

import type { ReplayPlayerDetail } from "@/api/replays";
import { sideClasses } from "@/ui";
import type { Side } from "@/utils/timeline/types";
import { HeroPortrait, type HeroPortraitProps } from "../hero-portrait";

import styles from "./styles.module.css";

interface SidePortraitProps {
    player: ReplayPlayerDetail;
    side: Exclude<Side, null>;
    owner: boolean;
    size: HeroPortraitProps["size"];
}

export function SidePortrait({ player, side, owner, size }: SidePortraitProps) {
    return (
        <HeroPortrait
            name={player.heroName}
            portrait={player.heroPortrait}
            size={size}
            className={classNames(styles.portrait, sideClasses(side), {
                [styles.owner]: owner,
            })}
        />
    );
}
