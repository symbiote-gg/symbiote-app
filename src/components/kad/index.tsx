import classNames from "classnames";
import type { ReactNode } from "react";

import styles from "./styles.module.css";

export interface KadProps {
    kills: number | null;
    assists: number | null;
    deaths: number | null;
    format?: (value: number) => ReactNode;
}

const plain = (value: number) => value;

export function Kad({ kills, assists, deaths, format = plain }: KadProps) {
    if (kills === null && assists === null && deaths === null) return "-";

    return (
        <>
            <span className={styles.kills}>
                {kills === null ? "-" : format(kills)}
            </span>
            <span className={styles.slash}>/</span>
            {assists === null ? "-" : format(assists)}
            <span className={styles.slash}>/</span>
            <span
                className={classNames({
                    [styles.deaths]: !!deaths,
                    [styles.deathless]: deaths === 0,
                })}
            >
                {deaths === null ? "-" : format(deaths)}
            </span>
        </>
    );
}
