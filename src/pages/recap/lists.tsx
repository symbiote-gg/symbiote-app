import classNames from "classnames";
import { ArrowRight, Crown, Swords, Trophy, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import { Link } from "wouter";

import { HERO_ROLES } from "@/api/replays";
import type {
    RoleRecord,
    SessionHero,
    Teammate,
    WeeklyRecap,
    WindowHeroScore,
} from "@/api/stats";
import {
    type BestTile,
    BestTiles,
    BestTilesSkeleton,
    HeroPortrait,
    Kad,
    SessionDelta,
} from "@/components";
import { type SessionBestTile, useBestTiles } from "@/hooks/useBestTiles";
import { useFormatStat } from "@/hooks/useFormatStat";
import { usePrefetchHero } from "@/hooks/usePrefetchHero";
import { RoleTile } from "@/pages/profile/roles";
import { TIERS, rankTone, tierIndex } from "@/pages/profile/score-card/tiers";
import { isMain } from "@/pages/profile/score-heroes/swarm";
import {
    Card,
    CardHeader,
    Chip,
    EmptyState,
    Skeleton,
    TableHead,
    Typography,
    WinRate,
} from "@/ui";
import { hoursAndMinutes } from "@/utils/dates";
import { heroAccentStyle } from "@/utils/hero-accent";
import { isJudged, sessionRateChange, winRate } from "@/utils/hero-stats";

import styles from "./styles.module.css";

const num = (chunks: ReactNode) => chunks;

const win = (chunks: ReactNode) => <span className={styles.win}>{chunks}</span>;

const loss = (chunks: ReactNode) => (
    <span className={styles.loss}>{chunks}</span>
);

export interface RecapCardProps {
    recap: WeeklyRecap;
}

export function useHeroColumns() {
    const t = useTranslations("recap.heroes");

    return [
        { key: "hero", label: t("columns.hero") },
        { key: "games", label: t("columns.games"), className: styles.end },
        { key: "time", label: t("columns.time"), className: styles.end },
        { key: "kda", label: t("columns.kda"), className: styles.end },
        { key: "week", label: t("columns.week"), className: styles.end },
        { key: "winRate", label: t("columns.winRate"), className: styles.end },
        { key: "score", label: t("columns.score"), className: styles.end },
    ];
}

export function HeroesCard({ recap }: RecapCardProps) {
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
                    {recap.record.heroes.map((hero) => (
                        <HeroRow
                            key={hero.heroId}
                            hero={hero}
                            score={recap.score.heroes.find(
                                (row) => row.heroId === hero.heroId,
                            )}
                        />
                    ))}
                </ul>
            </div>
        </Card>
    );
}

interface HeroRowProps {
    hero: SessionHero;
    score: WindowHeroScore | undefined;
}

function HeroRow({ hero, score }: HeroRowProps) {
    const t = useTranslations("recap.heroes");
    const career = useTranslations("career");
    const roles = useTranslations("roles");
    const { compact } = useFormatStat();
    const { onPointerEnter, onPointerLeave } = usePrefetchHero(hero.heroId);

    const rateChange = sessionRateChange(
        hero.careerWins,
        hero.careerLosses,
        hero.careerSessionWins,
        hero.careerSessionLosses,
    );

    const rated = score && isMain(score) ? score : null;
    const rank = rated ? rankTone(TIERS[tierIndex(rated.score)].rank) : null;

    const average = (value: number) => compact(value, { fixed: true });

    return (
        <li className={styles.item}>
            <Link
                href={`/heroes/${hero.heroId}`}
                className={classNames(styles.row, styles.heroColumns)}
                style={heroAccentStyle(hero.accent)}
                onPointerEnter={onPointerEnter}
                onPointerLeave={onPointerLeave}
            >
                <div className={styles.who}>
                    <HeroPortrait
                        name={hero.name}
                        portrait={hero.portrait}
                        size="lg"
                        className={styles.portrait}
                    />
                    <div className={styles.names}>
                        <div className={styles.nameRow}>
                            <Typography weight="semibold" truncate>
                                {hero.name}
                            </Typography>
                            {hero.firstTime && (
                                <Chip size="sm" tone="win" uppercase>
                                    {t("firstTime")}
                                </Chip>
                            )}
                        </div>
                        {hero.role && (
                            <Typography size="sm" variant="secondary" truncate>
                                {roles(hero.role)}
                            </Typography>
                        )}
                    </div>
                </div>

                <Typography as="span" size="sm" mono className={styles.end}>
                    {hero.games}
                </Typography>

                <Typography as="span" size="sm" mono className={styles.end}>
                    {t("time", hoursAndMinutes(hero.duration))}
                </Typography>

                <Typography as="span" size="sm" mono className={styles.end}>
                    <Kad
                        kills={hero.avgKills}
                        assists={hero.avgAssists}
                        deaths={hero.avgDeaths}
                        format={average}
                    />
                </Typography>

                <Typography as="span" size="sm" mono className={styles.end}>
                    {career.rich("record", {
                        wins: hero.wins,
                        losses: hero.losses,
                        num,
                        win,
                        loss,
                    })}
                </Typography>

                <div className={styles.figure}>
                    <Typography as="span" display className={styles.number}>
                        <WinRate
                            rate={winRate(hero.careerWins, hero.careerLosses)}
                            judged={isJudged(
                                hero.careerWins,
                                hero.careerLosses,
                            )}
                        />
                    </Typography>
                    {!!rateChange && (
                        <SessionDelta value={rateChange} unit="percent" />
                    )}
                </div>

                <div className={styles.figure} style={rank ?? undefined}>
                    <Typography
                        as="span"
                        display
                        className={rank ? styles.ranked : styles.number}
                    >
                        {rated?.score ?? "-"}
                    </Typography>
                    {!!rated?.change && (
                        <SessionDelta value={rated.change} unit="points" />
                    )}
                </div>
            </Link>
        </li>
    );
}

export function BestsCard({ recap }: RecapCardProps) {
    const t = useTranslations("recap.bests");
    const { fromSessionBest } = useBestTiles();

    const heroOf = (heroId: number) =>
        recap.record.heroes.find((hero) => hero.heroId === heroId);

    const tiles: BestTile[] = recap.bests
        .map(fromSessionBest)
        .sort((a, b) => Number(b.career) - Number(a.career))
        .map((best) => ({
            ...best,
            detail: <BestDetail best={best} hero={heroOf(best.heroId)} />,
            badge: best.career && <CareerBadge />,
        }));

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Trophy}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            {tiles.length === 0 ? (
                <div className={styles.emptyBests}>
                    <div aria-hidden className={styles.ghost}>
                        <BestTilesSkeleton
                            count={1}
                            layout="grid"
                            detail={<BestDetailSkeleton />}
                        />
                    </div>
                    <EmptyState
                        icon={Trophy}
                        title={t("empty.title")}
                        size="sm"
                    >
                        {t("empty.body")}
                    </EmptyState>
                </div>
            ) : (
                <BestTiles tiles={tiles} layout="grid" />
            )}
        </Card>
    );
}

interface BestDetailProps {
    best: SessionBestTile;
    hero: SessionHero | undefined;
}

function BestDetail({ best, hero }: BestDetailProps) {
    return (
        <div className={styles.bestDetail}>
            <span className={styles.bestChange}>
                {best.previous}
                <ArrowRight aria-hidden />
                <Chip size="sm" tone="win">
                    {best.gain}
                </Chip>
            </span>
            <span
                className={styles.bestMeta}
                style={heroAccentStyle(hero?.accent)}
            >
                <HeroPortrait
                    name={best.hero}
                    portrait={hero?.portrait ?? null}
                    size="xs"
                    className={styles.bestPortrait}
                />
                <span className={styles.bestHero}>{best.hero}</span>
            </span>
        </div>
    );
}

export function BestDetailSkeleton() {
    return (
        <div className={styles.bestDetail}>
            <span className={styles.bestChange}>
                <Skeleton className={styles.changeBar} />
            </span>
            <span className={styles.bestMeta}>
                <Skeleton className={styles.bestPortraitBar} />
                <Skeleton className={styles.heroBar} />
            </span>
        </div>
    );
}

function CareerBadge() {
    const t = useTranslations("bests.session");

    return (
        <Chip size="sm" tone="mvp" icon={Trophy} uppercase>
            {t("careerBest")}
        </Chip>
    );
}

/** The week's games by role, the roles not played left out. */
function weekRoles(recap: WeeklyRecap): RoleRecord[] {
    return HERO_ROLES.map((role) => {
        const heroes = recap.record.heroes.filter((hero) => hero.role === role);

        return {
            role,
            games: heroes.reduce((sum, hero) => sum + hero.games, 0),
            wins: heroes.reduce((sum, hero) => sum + hero.wins, 0),
            losses: heroes.reduce((sum, hero) => sum + hero.losses, 0),
        };
    }).filter((record) => record.games > 0);
}

export function RolesCard({ recap }: RecapCardProps) {
    const t = useTranslations("recap.roles");

    const records = weekRoles(recap);
    if (records.length === 0) return null;

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Swords}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            <ul className={styles.roles}>
                {records.map((record) => (
                    <RoleTile key={record.role} record={record} />
                ))}
            </ul>
        </Card>
    );
}

export function PlayersCard({ recap }: RecapCardProps) {
    const t = useTranslations("recap.players");

    return (
        <Card>
            <CardHeader
                size="sm"
                icon={Users}
                title={t("title")}
                subtitle={t("subtitle")}
            />
            {recap.teammates.length === 0 ? (
                <EmptyState icon={Users} title={t("empty.title")}>
                    {t("empty.body")}
                </EmptyState>
            ) : (
                <ul className={styles.players}>
                    {recap.teammates.map((mate) => (
                        <PlayerTile key={mate.playerId} mate={mate} />
                    ))}
                </ul>
            )}
        </Card>
    );
}

interface PlayerTileProps {
    mate: Teammate;
}

function PlayerTile({ mate }: PlayerTileProps) {
    const t = useTranslations("recap.players");
    const career = useTranslations("career");

    const rate = winRate(mate.wins, mate.losses);
    const judged = isJudged(mate.wins, mate.losses);

    return (
        <li className={styles.player} style={heroAccentStyle(mate.heroAccent)}>
            <div className={styles.who}>
                <HeroPortrait
                    name={mate.heroName}
                    portrait={mate.heroPortrait}
                    size="lg"
                    className={styles.portrait}
                />
                <div className={styles.names}>
                    <Typography weight="semibold" truncate>
                        {mate.name}
                    </Typography>
                    <Typography size="sm" variant="secondary" truncate>
                        {t("detail", {
                            count: mate.games,
                            hero: mate.heroName,
                        })}
                    </Typography>
                </div>
            </div>

            <div className={classNames(styles.together, !judged && styles.few)}>
                <Typography as="span" display className={styles.number}>
                    <WinRate rate={rate} judged={judged} />
                </Typography>
                <Typography as="span" size="sm" mono noWrap>
                    {career.rich("record", {
                        wins: mate.wins,
                        losses: mate.losses,
                        num,
                        win,
                        loss,
                    })}
                </Typography>
            </div>
        </li>
    );
}
