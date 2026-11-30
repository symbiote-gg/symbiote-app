import classNames from "classnames";
import type { MouseEvent, ReactNode } from "react";

import { RadioDot, Typography } from "@/ui";
import type { Retention } from "@/utils/retention";

import styles from "./styles.module.css";

export interface RetentionTile {
    value: Retention;
    label: ReactNode;
    size: ReactNode;
}

export interface RetentionTilesProps {
    label: string;
    tiles: RetentionTile[];
    value: Retention;
    disabled?: boolean;
    onChange: (value: Retention) => void;
}

export function RetentionTiles({
    label,
    tiles,
    value,
    disabled,
    onChange,
}: RetentionTilesProps) {
    const onClick = (e: MouseEvent<HTMLButtonElement>) =>
        onChange(e.currentTarget.value as Retention);

    return (
        <div role="radiogroup" aria-label={label} className={styles.root}>
            {tiles.map((tile) => {
                const checked = tile.value === value;

                return (
                    <button
                        key={tile.value}
                        type="button"
                        role="radio"
                        value={tile.value}
                        aria-checked={checked}
                        disabled={disabled}
                        className={classNames(styles.tile, {
                            [styles.checked]: checked,
                        })}
                        onClick={onClick}
                    >
                        <span className={styles.head}>
                            <RadioDot checked={checked} />
                            <Typography as="span" weight="semibold">
                                {tile.label}
                            </Typography>
                        </span>
                        <Typography
                            as="span"
                            mono
                            weight="semibold"
                            noWrap
                            className={styles.size}
                        >
                            {tile.size}
                        </Typography>
                    </button>
                );
            })}
        </div>
    );
}
