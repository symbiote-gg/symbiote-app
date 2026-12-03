import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Hexagon } from "lucide-react";
import { useTranslations } from "use-intl";

import { heroFormQuery } from "@/api/queries";
import type { HeroRole } from "@/api/replays";
import type { ScoreScope } from "@/api/stats";
import { Radar } from "@/components";
import { Card, CardHeader, EmptyState, Skeleton } from "@/ui";

import styles from "./styles.module.css";

export interface HeroFormProps {
    heroId: number;
    /** Undefined while the hero loads. */
    hero?: string;
    role?: HeroRole | null;
    scope: ScoreScope;
}

export function HeroForm({ heroId, hero, role, scope }: HeroFormProps) {
    const t = useTranslations("hero.form");
    const tRoles = useTranslations("roles");
    const tRadar = useTranslations("radar");
    const { data, error } = useQuery(heroFormQuery(heroId, scope));

    if (error) return null;

    const form = data?.all;
    const rated = form?.axes.some((row) => row.recent !== null);
    const weeks = (data?.windowDays ?? 0) / 7;
    const legend = {
        recent: tRadar("legend.recent", { weeks }),
        previous: tRadar("legend.previous", { weeks }),
    };

    return (
        <Card className={styles.root}>
            <CardHeader
                size="sm"
                icon={Hexagon}
                title={t("title")}
                subtitle={
                    hero === undefined ? (
                        <Skeleton className={styles.subtitleBar} />
                    ) : (
                        t("subtitle", { hero })
                    )
                }
            />
            {data && form && !rated && hero !== undefined ? (
                <EmptyState icon={CalendarClock} title={t("empty.title")}>
                    {form.recentGames >= data.minGames && role
                        ? t("empty.noBaseline", {
                              count: data.minBaselineGames,
                              role: tRoles(role),
                          })
                        : t("empty.body", {
                              count: data.minGames,
                              hero,
                              weeks,
                          })}
                </EmptyState>
            ) : (
                <div className={styles.body}>
                    <Radar
                        axes={form && rated ? form.axes : null}
                        legend={legend}
                    />
                </div>
            )}
        </Card>
    );
}
