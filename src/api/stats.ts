import { invoke } from "@tauri-apps/api/core";

import type { CareerTotals, HeroBest, WinStreak } from "./heroes";
import type { HeroRole, Mode, RoleStat } from "./replays";

export type ProfileCareer = CareerTotals & {
    /** `null` until the first replay is in. */
    name: string | null;
    accountLevel: number | null;
    mvps: number;
    mainRole: HeroRole | null;
};

export type ProfileBests = {
    heroDamage: HeroBest | null;
    siegeDamage: HeroBest | null;
    healing: HeroBest | null;
    winStreak: WinStreak | null;
    /** The shortest win, its length in seconds as the value. */
    fastestWin: HeroBest | null;
    takedowns: HeroBest | null;
};

export type PartySize = {
    size: 1 | 2 | 3 | 4 | 5;
    games: number;
    wins: number;
    losses: number;
};

export type RoleRecord = {
    role: HeroRole;
    games: number;
    wins: number;
    losses: number;
};

export type HeroStat = {
    heroId: number;
    name: string;
    role: HeroRole | null;
    portrait: string | null;
    games: number;
    wins: number;
    losses: number;
};

export type MapStat = {
    id: string;
    name: string;
    loadingScreen: string | null;
    games: number;
};

export type MostPlayedHeroes = {
    played: number;
    total: number;
    heroes: HeroStat[];
};

export type ScorePillarId = "fighting" | "survival" | "teamRole" | "map";

export type ScoreStat = {
    stat: RoleStat;
    percentile: number;
    points: number;
    max: number;
};

export type ScorePillar = {
    id: ScorePillarId;
    points: number;
    max: number;
    percentile: number;
    stats: ScoreStat[];
};

export type PillarMax = {
    id: ScorePillarId;
    max: number;
};

export type HeroScoreRow = {
    heroId: number;
    name: string;
    role: HeroRole | null;
    portrait: string | null;
    games: number;
    score: number;
    heroSamples: number;
    heroWeight: number;
    sessionChange: number | null;
    pillars: ScorePillar[];
    history: ScorePoint[];
};

export type ScorePoint = {
    timestamp: string;
    score: number;
};

export type GameScore = {
    gameId: number;
    score: number;
};

export type ProfileScore = {
    score: number | null;
    margin: number | null;
    games: number;
    career: number | null;
    careerMargin: number | null;
    careerGames: number;
    sessionChange: number | null;
    sessionGames: GameScore[];
    eligibleGames: number;
    baselinePlayers: number;
    minGames: number;
    window: number;
    pillars: ScorePillar[];
    pillarMaxes: PillarMax[];
    heroes: HeroScoreRow[];
    history: ScorePoint[];
};

export const getProfileCareer = (scope: ScoreScope) =>
    invoke<ProfileCareer>("get_profile_career", { scope });

export type ScoreScope = "all" | "draft" | "quickMatch";

export const getProfileBests = (scope: ScoreScope) =>
    invoke<ProfileBests>("get_profile_bests", { scope });

export const getPartySizes = (scope: ScoreScope) =>
    invoke<PartySize[]>("get_party_sizes", { scope });

export const getRoleRecords = (scope: ScoreScope) =>
    invoke<RoleRecord[]>("get_role_records", { scope });

export type Teammate = {
    playerId: number;
    name: string;
    games: number;
    wins: number;
    losses: number;
    lastPlayed: string;
    heroName: string;
    heroPortrait: string | null;
    heroAccent: string | null;
};

export const getTeammates = (scope: ScoreScope) =>
    invoke<Teammate[]>("get_teammates", { scope });

export type FormAxis =
    | "heroDamage"
    | "siegeDamage"
    | "xp"
    | "killParticipation"
    | "survival"
    | "healing";

export type FormAxisRow = {
    axis: FormAxis;
    /** From 0 to 100, 50 being the owner's usual game. */
    recent: number | null;
    previous: number | null;
};

export type ShapeAxisRow = {
    axis: FormAxis;
    /** From 0 to 100 by the owner's rank among the match's players. */
    value: number | null;
    figure: ShapeFigure | null;
};

/** The owner's number behind an axis, their place in the lobby, and the best. */
export type ShapeFigure = {
    value: number;
    place: number;
    leaderId: number;
    leaderValue: number;
    /** Every player with the number, the owner included. */
    lobby: LobbyFigure[];
};

export type LobbyFigure = {
    playerId: number;
    value: number;
};

export type FormWindows = {
    recentGames: number;
    previousGames: number;
    axes: FormAxisRow[];
};

export type RoleForm = FormWindows & {
    role: HeroRole;
};

export type RecentForm = {
    all: FormWindows;
    roles: RoleForm[];
    minGames: number;
    minBaselineGames: number;
    windowDays: number;
};

export const getRecentForm = (scope: ScoreScope) =>
    invoke<RecentForm>("get_recent_form", { scope });

export const getHeroForm = (heroId: number, scope: ScoreScope) =>
    invoke<RecentForm>("get_hero_form", { heroId, scope });

export const getProfileScore = (scope: ScoreScope) =>
    invoke<ProfileScore>("get_profile_score", { scope });

export type SessionHero = {
    heroId: number;
    name: string;
    role: HeroRole | null;
    portrait: string | null;
    accent: string | null;
    games: number;
    /** No game on the hero ended before the window, in any mode. */
    firstTime: boolean;
    wins: number;
    losses: number;
    careerWins: number;
    careerLosses: number;
    careerSessionWins: number;
    careerSessionLosses: number;
    /** In seconds, over the window's games. */
    duration: number;
    /** Over the window's games that recorded them. */
    avgKills: number | null;
    avgAssists: number | null;
    avgDeaths: number | null;
};

export type SessionGame = {
    replayId: number;
    gameId: number;
    timestamp: string;
    /** In seconds. */
    duration: number;
    heroId: number;
    hero: string;
    portrait: string | null;
    map: string;
    win: boolean | null;
    mvp: boolean;
};

export type SessionRecord = {
    started: string;
    wins: number;
    losses: number;
    duration: number;
    careerWins: number;
    careerLosses: number;
    careerSessionWins: number;
    careerSessionLosses: number;
    heroes: SessionHero[];
    games: SessionGame[];
};

export const getSessionRecord = () =>
    invoke<SessionRecord>("get_session_record");

export type BestMetric =
    | "heroDamage"
    | "siegeDamage"
    | "healing"
    | "damageTaken"
    | "xp"
    | "takedowns"
    | "fastestWin"
    | "fewestDeathsWin"
    | "winStreak";

/** A best the owner beat this session. */
export type SessionBest = {
    metric: BestMetric;
    /** Beaten across every hero, otherwise only on the hero. */
    career: boolean;
    heroId: number;
    hero: string;
    value: number;
    /** The best before the session. */
    previous: number;
    /** The game that set it, the last of the run for a win streak. */
    replayId: number;
    timestamp: string;
};

/** Newest first. */
export const getSessionBests = () => invoke<SessionBest[]>("get_session_bests");

export type WindowHeroScore = {
    heroId: number;
    /** Scored on the hero up to the window's close. */
    games: number;
    score: number;
    /** `null` on a hero first scored in the window. */
    change: number | null;
};

/** The career score as it stood at a window's close and before it. */
export type WindowScore = {
    score: number | null;
    previous: number | null;
    change: number | null;
    heroes: WindowHeroScore[];
};

/** One week of the owner's games, beside the career they add to. */
export type WeeklyRecap = {
    /** The career up to the week's close. `started` is the week's start. */
    record: SessionRecord;
    /** Left unscored in a week without games. */
    score: WindowScore;
    bests: SessionBest[];
    /** Only the ones shared more than one game. */
    teammates: Teammate[];
    /** Over the week's games in every mode, as `record.games`. */
    totals: CareerTotals;
};

/** `week` is the local Monday it starts on, as `YYYY-MM-DD`. */
export const getWeeklyRecap = (week: string) =>
    invoke<WeeklyRecap>("get_weekly_recap", { week });

export const getPlayedWeeks = () => invoke<string[]>("get_played_weeks");

export const getMostPlayedHeroes = (limit: number) =>
    invoke<MostPlayedHeroes>("get_most_played_heroes", { limit });

export const getPlayedModes = () => invoke<Mode[]>("get_played_modes");

export const getPlayedMaps = () => invoke<MapStat[]>("get_played_maps");
