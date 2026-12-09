import classNames from "classnames";
import { Star } from "lucide-react";
import type { Ref } from "react";
import { useTranslations } from "use-intl";

import type { ReplayDetail, ReplayPlayerDetail } from "@/api/replays";
import type { FormAxisRow } from "@/api/stats";
import { SymbioteLogo, SymbioteWordmark } from "@/assets";
import { AwardPills, FlowChip, Radar, ResultChip } from "@/components";
import { GameIcon } from "@/components/game-icon";
import { useFormatStat } from "@/hooks/useFormatStat";
import { useImageFallback } from "@/hooks/useImageFallback";
import { Eyebrow, Stat, Typography, sideClasses } from "@/ui";
import { formatDuration } from "@/utils/dates";
import { AWARD_VARIANTS } from "@/utils/image-variants";
import { matchResult } from "@/utils/result";
import { TIER_LEVELS } from "@/utils/talents";
import { bestInGame } from "./best-in-game";
import { Lattice } from "./lattice";

import styles from "./styles.module.css";

const MAX_AWARDS = 4;

export interface MatchCardProps {
    replay: ReplayDetail;
    owner: ReplayPlayerDetail;
    ref?: Ref<HTMLDivElement>;
}

export function MatchCard({ replay, owner, ref }: MatchCardProps) {
    const t = useTranslations();
    const { percent } = useFormatStat();
    const [artFailed, onArtError] = useImageFallback();
    const [portraitFailed, onPortraitError] = useImageFallback();

    const result = matchResult(replay.ownerWin);
    const awards = [...owner.awards]
        .sort((a, b) => Number(b.type === "mvp") - Number(a.type === "mvp"))
        .slice(0, MAX_AWARDS);
    const best = bestInGame(replay.matchShape, replay.players, owner.playerId);

    const kad = [
        { key: "kills", value: owner.kills },
        { key: "assists", value: owner.assists },
        { key: "deaths", value: owner.deaths },
    ] as const;

    const axes: FormAxisRow[] = replay.matchShape.map((row) => ({
        axis: row.axis,
        recent: row.value,
        previous: null,
    }));
    const hasShape = replay.matchShape.some((row) => row.value !== null);

    const ally = replay.teams[replay.ownerTeam];
    const enemy = replay.teams[1 - replay.ownerTeam];
    const teams = [
        { side: "ally", summary: ally },
        { side: "enemy", summary: enemy },
    ] as const;

    const talents = TIER_LEVELS.map((level, index) => ({
        level,
        pick: owner.talents.find((talent) => talent.tier === index + 1),
    }));

    const facts = [
        replay.mapName,
        t(`modes.${replay.mode}`),
        formatDuration(replay.duration),
    ];

    return (
        <div ref={ref} className={classNames(styles.root, styles[result])}>
            {replay.mapLoadingScreen && !artFailed && (
                <img
                    src={`/game/loadingscreens/${replay.mapLoadingScreen}`}
                    alt=""
                    className={styles.art}
                    onError={onArtError}
                />
            )}
            <div className={styles.shade} />
            <div className={styles.haze} />
            <Lattice className={styles.lattice} />
            <div className={styles.glow} />

            <div className={styles.content}>
                <div className={styles.main}>
                    <div className={styles.chips}>
                        {result !== "unknown" && (
                            <ResultChip win={replay.ownerWin} />
                        )}
                        {replay.flow && replay.ownerWin !== null && (
                            <FlowChip
                                flow={replay.flow}
                                ownerWin={replay.ownerWin}
                            />
                        )}
                        <AwardPills
                            awards={awards}
                            variant={AWARD_VARIANTS.pillExport}
                            inset
                            uppercase
                        />
                    </div>
                    <div className={styles.identity}>
                        <span className={styles.portrait}>
                            {replay.heroPortrait && !portraitFailed ? (
                                <img
                                    src={`/game/heroportraits/${replay.heroPortrait}`}
                                    alt=""
                                    className={styles.portraitImage}
                                    onError={onPortraitError}
                                />
                            ) : (
                                replay.heroName.slice(0, 2)
                            )}
                        </span>
                        <div className={styles.names}>
                            <Typography
                                as="p"
                                display
                                uppercase
                                weight="semibold"
                                noWrap
                                className={styles.player}
                            >
                                {owner.name}
                            </Typography>
                            <Typography
                                as="p"
                                display
                                uppercase
                                weight="semibold"
                                noWrap
                                className={styles.hero}
                            >
                                {replay.heroName}
                            </Typography>
                        </div>
                    </div>

                    <dl className={styles.kad}>
                        {kad.map(({ key, value }) => (
                            <Stat
                                key={key}
                                label={t(`career.${key}`)}
                                mono={false}
                                className={styles.kadStat}
                                valueClassName={styles.big}
                            >
                                {value ?? "-"}
                            </Stat>
                        ))}
                    </dl>

                    {best.length > 0 && (
                        <div
                            className={classNames(
                                styles.best,
                                best.length > 2 && styles.wide,
                            )}
                        >
                            {best.map(({ axis, share }) => (
                                <div key={axis} className={styles.bestLine}>
                                    <Typography
                                        as="span"
                                        display
                                        weight="semibold"
                                        className={styles.share}
                                    >
                                        {percent(share)}
                                    </Typography>
                                    <div className={styles.bestLabel}>
                                        <Eyebrow className={styles.bestTitle}>
                                            <Star aria-hidden />
                                            {t("replay.matchCard.bestInGame")}
                                        </Eyebrow>
                                        <Typography
                                            as="span"
                                            display
                                            weight="semibold"
                                            uppercase
                                            noWrap
                                            className={styles.shareLabel}
                                        >
                                            {t("replay.matchCard.axis", {
                                                axis,
                                            })}
                                        </Typography>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {owner.talents.length > 0 && (
                        <ol className={styles.talents}>
                            {talents.map(({ level, pick }) => (
                                <li key={level} className={styles.talent}>
                                    {pick ? (
                                        <GameIcon
                                            category="abilitytalents"
                                            icon={pick.icon}
                                            label={pick.name ?? pick.slug}
                                            className={styles.talentIcon}
                                        />
                                    ) : (
                                        <span className={styles.talentEmpty} />
                                    )}
                                    <Typography
                                        as="span"
                                        size="xs"
                                        weight="semibold"
                                        mono
                                        variant="tertiary"
                                    >
                                        {level}
                                    </Typography>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>

                <div className={styles.side}>
                    <div className={styles.score}>
                        {teams.map(({ side, summary }) => (
                            <div
                                key={side}
                                className={classNames(
                                    styles.team,
                                    styles[side],
                                    sideClasses(side),
                                )}
                            >
                                <Typography
                                    as="span"
                                    display
                                    weight="semibold"
                                    className={styles.teamKills}
                                >
                                    {summary.kills}
                                </Typography>
                                <div className={styles.teamText}>
                                    <Typography
                                        as="span"
                                        size="sm"
                                        weight="semibold"
                                        uppercase
                                        noWrap
                                        className={styles.teamName}
                                    >
                                        {t("replay.team", { side })}
                                    </Typography>
                                    {summary.level !== null && (
                                        <Typography
                                            as="span"
                                            size="xs"
                                            mono
                                            variant="tertiary"
                                            noWrap
                                        >
                                            {t("replay.matchCard.level", {
                                                level: summary.level,
                                            })}
                                        </Typography>
                                    )}
                                </div>
                            </div>
                        ))}
                        <Typography
                            as="span"
                            display
                            weight="semibold"
                            uppercase
                            variant="tertiary"
                            className={styles.versus}
                        >
                            {t("replay.matchCard.versus")}
                        </Typography>
                    </div>
                    {hasShape && (
                        <div className={styles.shape}>
                            <Radar axes={axes} flame={false} />
                        </div>
                    )}
                </div>
            </div>

            <footer className={styles.footer}>
                <div className={styles.facts}>
                    {facts.map((fact, index) => (
                        <Typography
                            key={index}
                            as="span"
                            size="lg"
                            variant="secondary"
                            noWrap
                            className={styles.fact}
                        >
                            {fact}
                        </Typography>
                    ))}
                </div>
                <div className={styles.brand}>
                    <SymbioteLogo className={styles.logo} />
                    <SymbioteWordmark className={styles.wordmark} />
                </div>
            </footer>
        </div>
    );
}
