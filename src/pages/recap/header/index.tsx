import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Crown,
    Flame,
    Gamepad2,
    Trophy,
} from "lucide-react";
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "use-intl";
import { useLocation } from "wouter";

import { playedWeeksQuery } from "@/api/queries";
import type { SessionGame, SessionHero, WeeklyRecap } from "@/api/stats";
import {
    CareerTiles,
    HeroPortrait,
    Motes,
    SessionDelta,
    TimePanel,
} from "@/components";
import { usePrefetchRecap } from "@/hooks/usePrefetchRecap";
import { useWeekRange } from "@/hooks/useWeekRange";
import { GemIcon } from "@/pages/profile/score-card/gem";
import {
    TIERS,
    rankTone,
    tierIndex,
    tierProgress,
} from "@/pages/profile/score-card/tiers";
import {
    Button,
    EmptyState,
    ErrorMessage,
    Eyebrow,
    Skeleton,
    StatTile,
    Typography,
    WinRate,
    rolling,
    rollingChunks,
} from "@/ui";
import { hoursAndMinutes } from "@/utils/dates";
import { heroAccentStyle } from "@/utils/hero-accent";
import { isJudged, sessionRateChange, winRate } from "@/utils/hero-stats";
import { HeaderBodySkeleton, ResultSkeleton } from "./skeleton";
import { WeekSelect } from "./week-select";

import styles from "./styles.module.css";

const MOTE_COLORS = ["--accent", "--accent", "--color-brand-orange"];

const WEEKDAY_FORMAT = { weekday: "short" } as const;

const TILES = [
    "healing",
    "xp",
    "kills",
    "assists",
    "deaths",
    "heroDamage",
    "siegeDamage",
] as const;

// Under this many games a hero's week rate is a coin flip, not a standout.
const MIN_HERO_GAMES = 3;

const win = (chunks: ReactNode) => <span className={styles.win}>{chunks}</span>;

const loss = (chunks: ReactNode) => (
    <span className={styles.loss}>{chunks}</span>
);

/** The best week win rate among heroes played enough, more games breaking ties. */
function heroOfWeek(heroes: SessionHero[]) {
    let best: { hero: SessionHero; rate: number } | null = null;

    for (const hero of heroes) {
        const rate = winRate(hero.wins, hero.losses);
        if (hero.games < MIN_HERO_GAMES || rate === null) continue;

        const better =
            !best ||
            rate > best.rate ||
            (rate === best.rate && hero.games > best.hero.games);
        if (better) best = { hero, rate };
    }

    return best?.hero ?? null;
}

// The week holds the games that ended in it, so a run's days are read off their ends.
const ended = (game: SessionGame) =>
    dayjs(game.timestamp).add(game.duration, "second").toDate();

/** The longest run of wins in `games`, newest first as a record lists them. */
function longestWinRun(games: SessionGame[]) {
    const played = [...games].reverse();
    let best: { length: number; from: Date; to: Date } | null = null;
    let start = 0;

    for (let index = 0; index < played.length; index++) {
        if (played[index].win !== true) {
            start = index + 1;
            continue;
        }

        const length = index - start + 1;
        if (!best || length > best.length) {
            best = {
                length,
                from: ended(played[start]),
                to: ended(played[index]),
            };
        }
    }

    return best;
}

function weekChange(games: number, previous: number) {
    if (previous === 0) return "none";
    if (games > previous) return "more";
    if (games < previous) return "fewer";
    return "same";
}

export interface RecapHeaderProps {
    week: string;
    latest: string;
    recap: WeeklyRecap | undefined;
    error: Error | null;
}

export function RecapHeader({ week, latest, recap, error }: RecapHeaderProps) {
    const t = useTranslations("recap");
    const career = useTranslations("career");
    const weekRange = useWeekRange();
    const [, setLocation] = useLocation();
    const { data: playedWeeks } = useQuery(playedWeeksQuery());

    const range = weekRange(week);

    // The week still running has no recap yet.
    const weeks = playedWeeks?.filter((played) => played <= latest) ?? [];

    // Newest first, so the week before is the first older one and the week after
    // is the last newer one.
    const later = weeks.filter((played) => played > week);
    const previous = weeks.find((played) => played < week);
    const next = later[later.length - 1];

    const previousPrefetch = usePrefetchRecap(previous ?? week);
    const nextPrefetch = usePrefetchRecap(next ?? week);

    const onPrevious = () => setLocation(`/recap/${previous}`);

    const onNext = () => setLocation(`/recap/${next}`);

    const record = recap?.record;
    const played = !!record && record.games.length > 0;

    const rate = played ? winRate(record.wins, record.losses) : null;
    const judged = played && isJudged(record.wins, record.losses);
    const tone =
        rate === null || !judged || rate === 0.5
            ? undefined
            : rate > 0.5
              ? "win"
              : "loss";

    const loading = !recap && !error;
    const hero = played ? heroOfWeek(record.heroes) : null;

    const subtitle =
        played &&
        t("subtitle", {
            games: record.games.length,
            ...hoursAndMinutes(record.duration),
            change: weekChange(record.games.length, recap.previousGames),
            diff: Math.abs(record.games.length - recap.previousGames),
        });

    return (
        <header className={styles.root} data-tone={tone}>
            <Motes colors={MOTE_COLORS} className={styles.motes} />
            <div className={styles.identity}>
                <div className={styles.titles}>
                    <div className={styles.eyebrow}>
                        <CalendarDays aria-hidden className={styles.icon} />
                        <Eyebrow className={styles.label}>
                            {t("eyebrow")}
                        </Eyebrow>
                        <div className={styles.nav}>
                            <Button
                                variant="secondary"
                                size="iconSm"
                                aria-label={t("previous")}
                                disabled={!previous}
                                {...previousPrefetch}
                                onClick={onPrevious}
                            >
                                <ChevronLeft />
                            </Button>
                            <WeekSelect
                                week={week}
                                latest={latest}
                                weeks={weeks}
                            />
                            <Button
                                variant="secondary"
                                size="iconSm"
                                aria-label={t("next")}
                                disabled={!next}
                                {...nextPrefetch}
                                onClick={onNext}
                            >
                                <ChevronRight />
                            </Button>
                        </div>
                    </div>
                    <Typography as="h1" display className={styles.range}>
                        {range}
                    </Typography>
                    {subtitle && (
                        <Typography variant="secondary">{subtitle}</Typography>
                    )}
                    {loading && (
                        <Typography variant="secondary">
                            <Skeleton className={styles.subtitleBar} />
                        </Typography>
                    )}
                </div>

                {played && (
                    <div className={styles.result}>
                        {hero && <HeroOfWeek hero={hero} />}
                        <div className={styles.overall}>
                            {rate !== null && (
                                <Typography
                                    as="p"
                                    display
                                    className={styles.rate}
                                >
                                    <WinRate rate={rate} judged={judged} />
                                </Typography>
                            )}
                            <Typography as="p" mono className={styles.record}>
                                {career.rich("record", {
                                    wins: record.wins,
                                    losses: record.losses,
                                    num: rollingChunks,
                                    win,
                                    loss,
                                })}
                            </Typography>
                        </div>
                    </div>
                )}
                {loading && <ResultSkeleton />}
            </div>

            {error && <ErrorMessage error={error} />}
            {recap && !played && (
                <EmptyState icon={Gamepad2} title={t("empty.title")}>
                    {t("empty.body")}
                </EmptyState>
            )}
            {recap && played && <HeaderBody recap={recap} />}
            {loading && <HeaderBodySkeleton />}
        </header>
    );
}

interface HeroOfWeekProps {
    hero: SessionHero;
}

function HeroOfWeek({ hero }: HeroOfWeekProps) {
    const t = useTranslations("recap");

    return (
        <div className={styles.hero} style={heroAccentStyle(hero.accent)}>
            <HeroPortrait
                name={hero.name}
                portrait={hero.portrait}
                size="lg"
                className={styles.heroPortrait}
            />
            <div className={styles.heroText}>
                <div className={styles.heroEyebrow}>
                    <Crown aria-hidden className={styles.icon} />
                    <Eyebrow>{t("heroOfWeek")}</Eyebrow>
                </div>
                <div className={styles.heroLine}>
                    <Typography
                        as="span"
                        display
                        truncate
                        className={styles.heroName}
                    >
                        {hero.name}
                    </Typography>
                    <Typography as="span" display className={styles.heroRate}>
                        <WinRate rate={winRate(hero.wins, hero.losses)} />
                    </Typography>
                </div>
            </div>
        </div>
    );
}

interface HeaderBodyProps {
    recap: WeeklyRecap;
}

function HeaderBody({ recap }: HeaderBodyProps) {
    const t = useTranslations("recap");
    const career = useTranslations("career");
    const scoreT = useTranslations("profile.score");
    const format = useFormatter();

    const { record, score } = recap;

    const mvps = record.games.filter((game) => game.mvp).length;

    const streak = longestWinRun(record.games);
    const weekday = (date: Date) => format.dateTime(date, WEEKDAY_FORMAT);
    const streakDays =
        streak &&
        (weekday(streak.from) === weekday(streak.to)
            ? weekday(streak.from)
            : t("streakDays", {
                  from: weekday(streak.from),
                  to: weekday(streak.to),
              }));

    const rateChange = sessionRateChange(
        record.careerWins,
        record.careerLosses,
        record.careerSessionWins,
        record.careerSessionLosses,
    );

    const rated = score.score;
    const tier = rated !== null ? tierProgress(rated).tier : null;
    const rankStyle =
        rated !== null ? rankTone(TIERS[tierIndex(rated)].rank) : undefined;

    return (
        <div className={styles.body}>
            <TimePanel
                totals={recap.totals}
                mvps={mvps}
                title={t("thisWeek")}
                aliveColor="primary"
            />
            <CareerTiles
                totals={recap.totals}
                healing="team"
                tiles={TILES}
                className={styles.tiles}
            >
                <StatTile
                    variant="panel"
                    icon={Flame}
                    label={t("winStreak")}
                    accent={streak ? "tone" : undefined}
                    className={styles.winTone}
                    value={streak?.length ?? "-"}
                    detail={streakDays}
                />

                <StatTile
                    variant="panel"
                    icon={Trophy}
                    label={t("careerWinRate")}
                    value={
                        <span className={styles.valueRow}>
                            <WinRate
                                rate={winRate(
                                    record.careerWins,
                                    record.careerLosses,
                                )}
                                judged={isJudged(
                                    record.careerWins,
                                    record.careerLosses,
                                )}
                            />
                            {!!rateChange && (
                                <SessionDelta
                                    value={rateChange}
                                    unit="percent"
                                />
                            )}
                        </span>
                    }
                    detail={career.rich("record", {
                        wins: record.careerWins,
                        losses: record.careerLosses,
                        num: rollingChunks,
                        win,
                        loss,
                    })}
                />

                <StatTile
                    variant="panel"
                    icon={GemIcon}
                    label={t("careerScore")}
                    accent={rankStyle ? "tone" : undefined}
                    className={styles.score}
                    style={rankStyle}
                    value={
                        rated === null ? (
                            "-"
                        ) : (
                            <span className={styles.valueRow}>
                                {rolling(rated)}
                                {!!score.change && (
                                    <SessionDelta
                                        value={score.change}
                                        unit="points"
                                    />
                                )}
                            </span>
                        )
                    }
                    detail={tier ? scoreT(`tier.${tier}`) : scoreT("notEnough")}
                />
            </CareerTiles>
        </div>
    );
}
