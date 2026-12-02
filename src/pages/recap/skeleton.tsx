import classNames from "classnames";
import { Crown, Swords, Trophy, Users } from "lucide-react";
import { useTranslations } from "use-intl";

import { BestTilesSkeleton } from "@/components";
import { RoleTileSkeleton } from "@/pages/profile/roles";
import { Card, CardHeader, Skeleton, TableHead, Typography } from "@/ui";
import { BestDetailSkeleton, useHeroColumns } from "./lists";

import styles from "./styles.module.css";

const HERO_ROWS = 4;

const PLAYER_TILES = 3;

const BEST_TILES = 5;

const ROLE_TILES = 2;

const rows = (count: number) => Array.from({ length: count }, (_, i) => i);

function Who() {
    return (
        <div className={styles.who}>
            <Skeleton className={styles.portraitBar} />
            <div className={styles.names}>
                <Typography weight="semibold">
                    <Skeleton className={styles.nameBar} />
                </Typography>
                <Typography size="sm">
                    <Skeleton className={styles.detailBar} />
                </Typography>
            </div>
        </div>
    );
}

function Figure() {
    return (
        <div className={styles.figure}>
            <Typography as="span" display className={styles.number}>
                <Skeleton className={styles.figureBar} />
            </Typography>
        </div>
    );
}

export function HeroesCardSkeleton() {
    const t = useTranslations("recap.heroes");
    const columns = useHeroColumns();

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Crown}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <div className={styles.table}>
                <TableHead
                    columns={columns}
                    className={classNames(styles.tableHead, styles.heroColumns)}
                />
                <ul>
                    {rows(HERO_ROWS).map((row) => (
                        <li
                            key={row}
                            className={classNames(
                                styles.item,
                                styles.row,
                                styles.heroColumns,
                            )}
                        >
                            <Who />
                            <Typography
                                as="span"
                                size="sm"
                                className={styles.end}
                            >
                                <Skeleton className={styles.countBar} />
                            </Typography>
                            <Typography
                                as="span"
                                size="sm"
                                className={styles.end}
                            >
                                <Skeleton className={styles.timeBar} />
                            </Typography>
                            <Typography
                                as="span"
                                size="sm"
                                className={styles.end}
                            >
                                <Skeleton className={styles.kdaBar} />
                            </Typography>
                            <Typography
                                as="span"
                                size="sm"
                                className={styles.end}
                            >
                                <Skeleton className={styles.recordBar} />
                            </Typography>
                            <Figure />
                            <Figure />
                        </li>
                    ))}
                </ul>
            </div>
        </Card>
    );
}

export function RolesCardSkeleton() {
    const t = useTranslations("recap.roles");

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Swords}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <ul className={styles.roles}>
                {rows(ROLE_TILES).map((tile) => (
                    <RoleTileSkeleton key={tile} />
                ))}
            </ul>
        </Card>
    );
}

export function BestsCardSkeleton() {
    const t = useTranslations("recap.bests");

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Trophy}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <BestTilesSkeleton
                count={BEST_TILES}
                layout="grid"
                detail={<BestDetailSkeleton />}
            />
        </Card>
    );
}

export function PlayersCardSkeleton() {
    const t = useTranslations("recap.players");

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Users}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <ul className={styles.players}>
                {rows(PLAYER_TILES).map((tile) => (
                    <li key={tile} className={styles.player}>
                        <Who />
                        <div className={styles.together}>
                            <Typography
                                as="span"
                                display
                                className={styles.number}
                            >
                                <Skeleton className={styles.figureBar} />
                            </Typography>
                            <Typography as="span" size="sm">
                                <Skeleton className={styles.recordBar} />
                            </Typography>
                        </div>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
