import classNames from "classnames";
import { Database } from "lucide-react";
import { useTranslations } from "use-intl";

import { useFormatSize } from "@/hooks/useFormatSize";
import { Eyebrow, Legend, Typography } from "@/ui";

import styles from "./styles.module.css";

export interface SizeProjectionProps {
    events: number;
    rest: number;
    /** Size with every timeline kept, `null` when that's the one shown. */
    forever: number | null;
    estimate: boolean;
}

export function SizeProjection({
    events,
    rest,
    forever,
    estimate,
}: SizeProjectionProps) {
    const t = useTranslations("settings.storage");
    const formatSize = useFormatSize();

    const total = events + rest;
    const scale = Math.max(total, forever ?? 0) || 1;
    const width = (part: number) => `${(part / scale) * 100}%`;

    const label = (key: "events" | "rest", size: number) => (
        <>
            {t(`legend.${key}`)}
            <span className={styles.value}>{formatSize(size)}</span>
        </>
    );

    return (
        <div className={styles.root}>
            <div className={styles.header}>
                <div className={styles.title}>
                    <Database className={styles.icon} />
                    <Eyebrow>{t("size")}</Eyebrow>
                </div>
                <Typography
                    mono
                    weight="semibold"
                    noWrap
                    className={styles.total}
                >
                    {estimate ? `~${formatSize(total)}` : formatSize(total)}
                </Typography>
            </div>
            <div className={styles.track} aria-hidden>
                <span
                    className={classNames(styles.segment, styles.events)}
                    style={{ width: width(events) }}
                />
                <span
                    className={classNames(styles.segment, styles.rest)}
                    style={{ width: width(rest) }}
                />
            </div>
            <div className={styles.footer}>
                <Legend
                    items={[
                        {
                            key: "events",
                            label: label("events", events),
                            swatch: styles.events,
                        },
                        {
                            key: "rest",
                            label: label("rest", rest),
                            swatch: styles.rest,
                        },
                    ]}
                />
            </div>
        </div>
    );
}
