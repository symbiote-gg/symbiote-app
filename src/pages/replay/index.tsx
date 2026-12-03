import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "use-intl";
import { useParams } from "wouter";

import { replayQuery, standoutsQuery } from "@/api/queries";
import type { ReplayDetail as ReplayDetailData } from "@/api/replays";
import { BackLink, Page } from "@/components";
import { ErrorMessage } from "@/ui";
import { MIN_CHAT_MESSAGES } from "@/utils/timeline/chat-summary";
import { ChatSenders } from "./chat-senders";
import { ChatSummary } from "./chat-summary";
import { DeathMap } from "./death-map";
import { Header } from "./header";
import { HeaderSkeleton } from "./header/skeleton";
import { KillLog } from "./kill-log";
import { MatchShape } from "./match-shape";
import { RolePerformances } from "./role-performances";
import { Scoreboard, ScoreboardTeam } from "./scoreboard";
import { ScoreboardSkeleton } from "./scoreboard/skeleton";
import { ShapeFigures } from "./shape-figures";
import { Standouts } from "./standouts";
import { StandoutsSkeleton } from "./standouts/skeleton";
import { Timeline } from "./timeline";
import { XpSources } from "./xp-sources";

import styles from "./styles.module.css";

const scoreboardTeam = (
    replay: ReplayDetailData,
    team: number,
): ScoreboardTeam => ({
    ally: team === replay.ownerTeam,
    summary: replay.teams[team],
    players: replay.players
        .filter((p) => p.team === team)
        .sort(
            (a, b) =>
                Number(b.slot === replay.ownerSlot) -
                Number(a.slot === replay.ownerSlot),
        ),
});

export function ReplayDetail() {
    const t = useTranslations("replay");
    const { replayId } = useParams<{ replayId: string }>();
    const { data: replay, error } = useQuery(replayQuery(Number(replayId)));

    const standouts = useQuery(standoutsQuery(Number(replayId)));
    const result = standouts.data ?? null;

    const loading = !replay && !error;

    // Standouts sit above the scoreboard, so the overview waits for them
    // instead of pushing the scoreboard down when they land.
    const standoutsPending = !replay?.eventsExpired && standouts.isPending;

    const owner = replay?.players.find((p) => p.slot === replay.ownerSlot);
    const allyTeam = replay?.ownerTeam ?? 0;
    const hasShape = replay?.matchShape.some(
        (row) => row.value !== null || row.figure !== null,
    );

    return (
        <Page>
            <div className={styles.main}>
                {error && (
                    <>
                        <BackLink href="/replays" label={t("replays")} />
                        <ErrorMessage error={error} />
                    </>
                )}
                {loading && (
                    <>
                        <HeaderSkeleton />
                        <StandoutsSkeleton />
                        <ScoreboardSkeleton />
                    </>
                )}
                {replay && (
                    <>
                        <Header
                            replay={replay}
                            owner={owner}
                            allyTeam={allyTeam}
                        />
                        {standoutsPending && (
                            <>
                                <StandoutsSkeleton />
                                <ScoreboardSkeleton />
                            </>
                        )}
                        {!standoutsPending && (
                            <>
                                {result && <Standouts result={result} />}
                                <Scoreboard
                                    ownerId={replay.ownerPlayerId}
                                    teams={[
                                        scoreboardTeam(replay, allyTeam),
                                        scoreboardTeam(replay, 1 - allyTeam),
                                    ]}
                                    duration={replay.duration}
                                />
                                <RolePerformances
                                    performances={replay.rolePerformances}
                                    players={replay.players}
                                    ownerId={replay.ownerPlayerId}
                                    ownerRole={replay.heroRole}
                                />
                                {hasShape && (
                                    <div className={styles.shapeRow}>
                                        <MatchShape shape={replay.matchShape} />
                                        <ShapeFigures
                                            shape={replay.matchShape}
                                            players={replay.players}
                                            allyTeam={allyTeam}
                                            ownerId={replay.ownerPlayerId}
                                        />
                                    </div>
                                )}
                                {!replay.eventsExpired && (
                                    <Timeline
                                        timeline={replay.timeline}
                                        duration={replay.duration}
                                        players={replay.players}
                                        allyTeam={allyTeam}
                                        ownerSlot={replay.ownerSlot}
                                        ownerWin={replay.ownerWin}
                                    />
                                )}
                                <XpSources
                                    ally={replay.teams[allyTeam]}
                                    enemy={replay.teams[1 - allyTeam]}
                                />
                                {!replay.eventsExpired && (
                                    <DeathMap
                                        key={replay.id}
                                        map={replay.map}
                                        timeline={replay.timeline}
                                        duration={replay.duration}
                                        players={replay.players}
                                        allyTeam={allyTeam}
                                        ownerSlot={replay.ownerSlot}
                                    />
                                )}
                                {!replay.eventsExpired && owner && (
                                    <KillLog
                                        timeline={replay.timeline}
                                        killLog={replay.killLog}
                                        duration={replay.duration}
                                        players={replay.players}
                                        allyTeam={allyTeam}
                                        owner={owner}
                                    />
                                )}
                                {!replay.eventsExpired &&
                                    replay.timeline.chat.length >=
                                        MIN_CHAT_MESSAGES && (
                                        <div className={styles.chatRow}>
                                            <ChatSummary
                                                chat={replay.timeline.chat}
                                                players={replay.players}
                                                allyTeam={allyTeam}
                                            />
                                            <ChatSenders
                                                chat={replay.timeline.chat}
                                                players={replay.players}
                                                allyTeam={allyTeam}
                                                ownerSlot={replay.ownerSlot}
                                            />
                                        </div>
                                    )}
                            </>
                        )}
                    </>
                )}
            </div>
        </Page>
    );
}
