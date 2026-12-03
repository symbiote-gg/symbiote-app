use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use super::hero::HeroRole;
use super::hero_stats::{HeroBest, HeroTotals, WinStreak};
use super::replay::Mode;
use super::role_performances::RoleStat;

/// The owner's career across every hero, for the profile header.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileCareer {
    /// `None` until the first replay is in.
    pub name: Option<String>,
    pub account_level: Option<i64>,
    #[serde(flatten)]
    pub totals: HeroTotals,
    pub mvps: i64,
    pub main_role: Option<HeroRole>,
}

/// The owner's bests across every hero.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileBests {
    pub hero_damage: Option<HeroBest>,
    pub siege_damage: Option<HeroBest>,
    pub healing: Option<HeroBest>,
    pub win_streak: Option<WinStreak>,
    /// The shortest win, its length in seconds as the value.
    pub fastest_win: Option<HeroBest>,
    pub takedowns: Option<HeroBest>,
}

#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HeroStat {
    pub hero_id: i64,
    pub name: String,
    pub role: Option<HeroRole>,
    pub portrait: Option<String>,
    pub games: i64,
    pub wins: i64,
    pub losses: i64,
}

/// The owner's games with a party of `size` players, owner included.
#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PartySize {
    pub size: i64,
    pub games: i64,
    pub wins: i64,
    pub losses: i64,
}

/// The owner's games as heroes of `role`.
#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoleRecord {
    pub role: HeroRole,
    pub games: i64,
    pub wins: i64,
    pub losses: i64,
}

/// A player the owner shared games with on their team, and the owner's record in them.
#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Teammate {
    pub player_id: i64,
    pub name: String,
    pub games: i64,
    pub wins: i64,
    pub losses: i64,
    pub last_played: DateTime<Utc>,
    /// The hero they picked most in the shared games.
    pub hero_name: String,
    pub hero_portrait: Option<String>,
    pub hero_accent: Option<String>,
}

#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MapStat {
    pub id: String,
    pub name: String,
    pub loading_screen: Option<String>,
    pub games: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MostPlayedHeroes {
    pub played: i64,
    pub total: i64,
    pub heroes: Vec<HeroStat>,
}

/// The games a profile score reads, and the players it ranks the owner against.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ScoreScope {
    All,
    Draft,
    QuickMatch,
}

impl ScoreScope {
    /// The modes played five against five on a full map. ARAM's single lane inflates
    /// damage and leaves no XP or siege to choose.
    pub fn modes(self) -> &'static [Mode] {
        match self {
            Self::All => &[
                Mode::QuickMatch,
                Mode::UnrankedDraft,
                Mode::StormLeague,
                Mode::HeroLeague,
                Mode::TeamLeague,
            ],
            Self::Draft => &[
                Mode::UnrankedDraft,
                Mode::StormLeague,
                Mode::HeroLeague,
                Mode::TeamLeague,
            ],
            Self::QuickMatch => &[Mode::QuickMatch],
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ScorePillarId {
    Fighting,
    Survival,
    TeamRole,
    Map,
}

/// The owner's score out of 100 over their latest games, 50 being an average player
/// on the same heroes, split into the points each stat brought.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileScore {
    /// `None` under `min_games` scored games.
    pub score: Option<u8>,
    /// How far `score` could move through the swings between games alone.
    pub margin: Option<u8>,
    /// Scored games in the window.
    pub games: usize,
    /// The score over every scored game, `None` under `min_games` of them.
    pub career: Option<u8>,
    pub career_margin: Option<u8>,
    pub career_games: usize,
    /// The points, to a tenth, this session's games moved `career` by, `None` without any or
    /// when the career wasn't rated before them.
    pub session_change: Option<f64>,
    /// This session's scored games, in the order played.
    pub session_games: Vec<GameScore>,
    /// The owner's games on a hero with a role, scored or not: those short of
    /// players to rank against go unscored.
    pub eligible_games: usize,
    /// Other players' games ranked against, a player counting once per game.
    pub baseline_players: usize,
    pub min_games: usize,
    pub window: usize,
    /// Over every scored game: their points sum to `career` and their maxes to 100.
    pub pillars: Vec<ScorePillar>,
    /// Each pillar's fixed share of a game, rated or not.
    pub pillar_maxes: Vec<PillarMax>,
    /// Over every scored game.
    pub heroes: Vec<HeroScoreRow>,
    /// The score after each game since the first rated one, oldest first, the last
    /// being the score. Every point ranks against today's players, so new games
    /// shift past ones too.
    pub history: Vec<ScorePoint>,
}

#[derive(Debug, Serialize)]
pub struct ScorePoint {
    pub timestamp: DateTime<Utc>,
    pub score: u8,
}

#[derive(Debug, Serialize)]
pub struct PillarMax {
    pub id: ScorePillarId,
    pub max: u8,
}

#[derive(Debug, Serialize)]
pub struct ScorePillar {
    pub id: ScorePillarId,
    pub points: u8,
    pub max: u8,
    /// The share of players the owner is ahead of on the part's stats, by weight.
    pub percentile: f64,
    pub stats: Vec<ScoreStat>,
}

#[derive(Debug, Serialize)]
pub struct ScoreStat {
    pub stat: RoleStat,
    /// The average share of other players the owner did better than, from 0 to 1.
    pub percentile: f64,
    pub points: u8,
    /// The points a game gives the stat on average.
    pub max: u8,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HeroScoreRow {
    pub hero_id: i64,
    pub name: String,
    pub role: Option<HeroRole>,
    pub portrait: Option<String>,
    pub games: usize,
    pub score: u8,
    /// Games by other players on the hero the owner is compared with.
    pub hero_samples: usize,
    /// How much of the comparison is against the hero's players, the rest being
    /// against its role's, from 0 to 1.
    pub hero_weight: f64,
    /// The points, to a tenth, this session's games moved `score` by, `None` without any or
    /// on a hero first played in them.
    pub session_change: Option<f64>,
    pub pillars: Vec<ScorePillar>,
    /// As `ProfileScore::history`, over the hero's games alone.
    pub history: Vec<ScorePoint>,
}

/// The owner's games ended since the app was opened, with the career they add to.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionRecord {
    pub started: DateTime<Utc>,
    pub wins: i64,
    pub losses: i64,
    /// The session's games' lengths summed, in seconds.
    pub duration: i64,
    /// Over the games in [`ScoreScope::All`]'s modes, the session's included.
    pub career_wins: i64,
    pub career_losses: i64,
    /// The session's games counted in the career, to tell the rate before the session.
    pub career_session_wins: i64,
    pub career_session_losses: i64,
    /// The heroes played in the session, the most played first.
    pub heroes: Vec<SessionHero>,
    /// Newest first.
    pub games: Vec<SessionGame>,
}

#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionHero {
    pub hero_id: i64,
    pub name: String,
    pub role: Option<HeroRole>,
    pub portrait: Option<String>,
    pub accent: Option<String>,
    pub games: i64,
    /// No game on the hero ended before the window, in any mode.
    pub first_time: bool,
    pub wins: i64,
    pub losses: i64,
    /// Over the games in [`ScoreScope::All`]'s modes, as on the hero page.
    pub career_wins: i64,
    pub career_losses: i64,
    /// The session's games counted in the career, to tell the rate before the session.
    pub career_session_wins: i64,
    pub career_session_losses: i64,
    /// In seconds, over the window's games.
    pub duration: i64,
    /// Over the window's games that recorded them.
    pub avg_kills: Option<f64>,
    pub avg_assists: Option<f64>,
    pub avg_deaths: Option<f64>,
}

#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionGame {
    pub replay_id: i64,
    pub game_id: i64,
    pub timestamp: DateTime<Utc>,
    /// In seconds.
    pub duration: i64,
    pub hero_id: i64,
    pub hero: String,
    pub portrait: Option<String>,
    pub map: String,
    pub win: Option<bool>,
    pub mvp: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum BestMetric {
    HeroDamage,
    SiegeDamage,
    Healing,
    DamageTaken,
    Xp,
    Takedowns,
    /// The shortest win, its length in seconds as the value.
    FastestWin,
    FewestDeathsWin,
    /// The value is the number of games.
    WinStreak,
}

/// A best the owner beat this session.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionBest {
    pub metric: BestMetric,
    /// Beaten across every hero, otherwise only on the hero.
    pub career: bool,
    pub hero_id: i64,
    pub hero: String,
    pub value: f64,
    /// The best before the session.
    pub previous: f64,
    /// The game that set it, the last of the run for a win streak.
    pub replay_id: i64,
    pub timestamp: DateTime<Utc>,
}

/// What one of the owner's games scored out of 100.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameScore {
    pub game_id: i64,
    pub score: u8,
}

#[derive(Debug, FromRow)]
pub struct ScoredHero {
    pub id: i64,
    pub name: String,
    pub role: Option<HeroRole>,
    pub portrait: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FormAxis {
    HeroDamage,
    SiegeDamage,
    Xp,
    KillParticipation,
    Survival,
    Healing,
}

/// An axis from 0 to 100, 50 being the owner's usual game. `None` with too few games
/// in the window, or none putting a number on it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FormAxisRow {
    pub axis: FormAxis,
    pub recent: Option<u8>,
    pub previous: Option<u8>,
}

/// An axis from 0 to 100 by where the owner ranked among a match's players, 50 being
/// the middle of the lobby. `None` when there's nothing to rank them on.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShapeAxisRow {
    pub axis: FormAxis,
    pub value: Option<u8>,
    pub figure: Option<ShapeFigure>,
}

/// The owner's number behind an axis, their place in the lobby on it, and who had
/// the best. The owner leads a tie for the best.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShapeFigure {
    pub value: f64,
    pub place: u8,
    pub leader_id: i64,
    pub leader_value: f64,
    /// Every player with the number, the owner included.
    pub lobby: Vec<LobbyFigure>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LobbyFigure {
    pub player_id: i64,
    pub value: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FormWindows {
    pub recent_games: usize,
    pub previous_games: usize,
    pub axes: Vec<FormAxisRow>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoleForm {
    pub role: HeroRole,
    #[serde(flatten)]
    pub form: FormWindows,
}

/// The owner's last weeks against the weeks before, across roles and by role.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentForm {
    pub all: FormWindows,
    /// Only the roles with enough recent games to rate.
    pub roles: Vec<RoleForm>,
    pub min_games: usize,
    /// Games a role needs before its usual game is known.
    pub min_baseline_games: usize,
    pub window_days: i64,
}

/// The owner's career score as it stood at a window's close and before it.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowScore {
    /// `None` under the score's minimum games, as the others.
    pub score: Option<u8>,
    pub previous: Option<u8>,
    /// In points, to a tenth. `None` without a game in the window or the minimum
    /// games before it.
    pub change: Option<f64>,
    /// The heroes played in the window.
    pub heroes: Vec<WindowHeroScore>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowHeroScore {
    pub hero_id: i64,
    /// Scored on the hero up to the window's close.
    pub games: usize,
    pub score: u8,
    /// `None` on a hero first scored in the window.
    pub change: Option<f64>,
}

/// One week of the owner's games, beside the career they add to.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WeeklyRecap {
    /// The career up to the week's close. `started` is the week's start.
    pub record: SessionRecord,
    /// Left unscored in a week without games.
    pub score: WindowScore,
    pub bests: Vec<SessionBest>,
    /// Only the ones shared more than one game.
    pub teammates: Vec<Teammate>,
    /// Over the week's games in every mode, as `record.games`.
    pub totals: HeroTotals,
}
