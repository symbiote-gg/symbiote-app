import { ChartSpline } from "lucide-react";
import { useTranslations } from "use-intl";

import { useFormatStat } from "@/hooks/useFormatStat";
import { Card, CardHeader, Skeleton, Typography } from "@/ui";
import { type Point, curve } from "./days";

import styles from "./styles.module.css";

const TICKS = [0, 100 / 3, 200 / 3, 100];

const SLOTS = 30;

const LABELS = 6;

// Fixed waves rather than random ones, so every load shows the same shape.
const LINE: Point[] = Array.from({ length: SLOTS }, (_, i) => {
    const x = ((i + 0.5) / SLOTS) * 100;

    return { x, y: 50 + 18 * Math.sin(i / 4) + 6 * Math.sin(i / 1.7) };
});

const BARS = Array.from(
    { length: SLOTS },
    (_, i) => 30 + 35 * Math.abs(Math.sin(i * 1.3)) + 20 * Math.sin(i / 3) ** 2,
);

export function TrendSkeleton() {
    const t = useTranslations("hero.trend");
    const { percent } = useFormatStat();

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={ChartSpline}
                title={t("title")}
                subtitle={<Skeleton className={styles.subtitleBar} />}
            />
            <div className={styles.body}>
                <div className={styles.ticks}>
                    <Typography
                        as="span"
                        size="xs"
                        mono
                        aria-hidden
                        className={styles.tickSizer}
                    >
                        {percent(1)}
                    </Typography>
                    {TICKS.map((top) => (
                        <Skeleton
                            key={top}
                            className={styles.tickBar}
                            style={{ top: `${top}%` }}
                        />
                    ))}
                </div>
                <div className={styles.rate}>
                    <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className={styles.line}
                        aria-hidden
                    >
                        <path
                            d={curve(LINE)}
                            className={styles.strokeSkeleton}
                        />
                    </svg>
                </div>
                <div className={styles.games}>
                    {BARS.map((height, i) => (
                        <span key={i} className={styles.slot}>
                            <span
                                className={styles.barSkeleton}
                                style={{ height: `${height}%` }}
                            />
                        </span>
                    ))}
                </div>
                <div className={styles.labels}>
                    {Array.from({ length: LABELS }, (_, i) => (
                        <span key={i} className={styles.label}>
                            <Typography as="span" size="xs" mono noWrap>
                                <Skeleton className={styles.labelBar} />
                            </Typography>
                        </span>
                    ))}
                </div>
            </div>
        </Card>
    );
}
