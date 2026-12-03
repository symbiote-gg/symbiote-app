//! The owner's last weeks of play against the weeks before, each part of their game
//! ranked among their own games: 50 is their usual game.

use chrono::{DateTime, TimeDelta, Utc};

use crate::profile_score::survival_weights;
use crate::rating::baseline::{Baseline, MIN_OWN_GAMES};
use crate::rating::{game_totals, rate, PlayerGame, Weights};
use crate::types::hero::HeroRole;
use crate::types::role_performances::RoleStat;
use crate::types::stats::{FormAxis, FormAxisRow, FormWindows, RecentForm, RoleForm};

const WINDOW_DAYS: i64 = 28;

const MIN_GAMES: usize = 5;

pub(crate) const AXES: [FormAxis; 6] = [
    FormAxis::HeroDamage,
    FormAxis::SiegeDamage,
    FormAxis::Xp,
    FormAxis::KillParticipation,
    FormAxis::Survival,
    FormAxis::Healing,
];

/// Every stat an axis reads, for any hero.
const STATS: [RoleStat; 7] = [
    RoleStat::HeroDamage,
    RoleStat::SiegeDamage,
    RoleStat::Xp,
    RoleStat::KillParticipation,
    RoleStat::DeathShare,
    RoleStat::TimeDeadShare,
    RoleStat::Healing,
];

pub(crate) fn axis_weights(axis: FormAxis, slug: &str) -> Weights {
    match axis {
        FormAxis::HeroDamage => &[(RoleStat::HeroDamage, 1)],
        FormAxis::SiegeDamage => &[(RoleStat::SiegeDamage, 1)],
        FormAxis::Xp => &[(RoleStat::Xp, 1)],
        FormAxis::KillParticipation => &[(RoleStat::KillParticipation, 1)],
        FormAxis::Survival => survival_weights(slug),
        FormAxis::Healing => &[(RoleStat::Healing, 1)],
    }
}

struct OwnerGame<'a> {
    player: &'a PlayerGame,
    role: HeroRole,
    ended: DateTime<Utc>,
    rates: Vec<(RoleStat, f64)>,
}

impl OwnerGame<'_> {
    fn rate(&self, stat: RoleStat) -> Option<f64> {
        self.rates
            .iter()
            .find(|&&(s, _)| s == stat)
            .map(|&(_, rate)| rate)
    }
}

struct ScoredGame {
    hero_id: i64,
    role: HeroRole,
    ended: DateTime<Utc>,
    axes: [Option<f64>; AXES.len()],
}

/// A game the owner's role has too few games to rank still counts toward the window,
/// with every axis unrated.
fn score_game(game: &OwnerGame, baseline: &Baseline) -> ScoredGame {
    let axes = AXES.map(|axis| {
        let ranked: Vec<_> = axis_weights(axis, &game.player.hero_slug)
            .iter()
            .filter_map(|&(stat, weight)| {
                let percentile =
                    baseline.percentile(game.player.hero_id, game.role, stat, game.rate(stat)?)?;
                Some((f64::from(weight), percentile))
            })
            .collect();

        let total: f64 = ranked.iter().map(|&(weight, _)| weight).sum();
        (total > 0.0).then(|| ranked.iter().map(|&(w, p)| w * p).sum::<f64>() / total)
    });

    ScoredGame {
        hero_id: game.player.hero_id,
        role: game.role,
        ended: game.ended,
        axes,
    }
}

/// The games' count, and each axis's mean once enough of them rate it.
fn window(games: &[&ScoredGame]) -> (usize, [Option<u8>; AXES.len()]) {
    let axes = std::array::from_fn(|i| {
        let values: Vec<f64> = games.iter().filter_map(|game| game.axes[i]).collect();
        (values.len() >= MIN_GAMES)
            .then(|| (values.iter().sum::<f64>() / values.len() as f64 * 100.0).round() as u8)
    });

    (games.len(), axes)
}

fn windows<'a>(games: impl Iterator<Item = &'a ScoredGame>, end: DateTime<Utc>) -> FormWindows {
    let split = end - TimeDelta::days(WINDOW_DAYS);
    let start = split - TimeDelta::days(WINDOW_DAYS);

    let (recent, previous): (Vec<_>, Vec<_>) = games
        .filter(|game| game.ended > start && game.ended <= end)
        .partition(|game| game.ended > split);

    let (recent_games, recent) = window(&recent);
    let (previous_games, previous) = window(&previous);

    FormWindows {
        recent_games,
        previous_games,
        axes: AXES
            .iter()
            .zip(recent.into_iter().zip(previous))
            .map(|(&axis, (recent, previous))| FormAxisRow {
                axis,
                recent,
                previous,
            })
            .collect(),
    }
}

/// Ranks the owner's games in `players` among each other.
fn scored(players: &[PlayerGame]) -> Vec<ScoredGame> {
    let games: Vec<_> = players
        .chunk_by(|a, b| a.game_id == b.game_id)
        .map(|game| (game, game_totals(game)))
        .collect();
    let baseline = Baseline::own(games.iter().map(|(game, totals)| (*game, totals)), &STATS);

    let owned: Vec<OwnerGame> = games
        .iter()
        .flat_map(|(game, totals)| {
            game.iter()
                .filter(|player| player.is_owner)
                .filter_map(move |player| {
                    Some(OwnerGame {
                        player,
                        role: player.hero_role?,
                        ended: player.timestamp + TimeDelta::seconds(player.duration),
                        rates: STATS
                            .iter()
                            .filter_map(|&stat| Some((stat, rate(player, stat, totals)?)))
                            .collect(),
                    })
                })
        })
        .collect();

    owned
        .iter()
        .map(|game| score_game(game, &baseline))
        .collect()
}

/// The windows follow the last game rather than today, so a break from playing
/// doesn't empty them.
fn last_ended<'a>(games: impl Iterator<Item = &'a ScoredGame>) -> DateTime<Utc> {
    games
        .map(|game| game.ended)
        .max()
        .unwrap_or(DateTime::UNIX_EPOCH)
}

fn form(all: FormWindows, roles: Vec<RoleForm>) -> RecentForm {
    RecentForm {
        all,
        roles,
        min_games: MIN_GAMES,
        min_baseline_games: MIN_OWN_GAMES,
        window_days: WINDOW_DAYS,
    }
}

/// Averages the owner's games in `players` ended in the four weeks up to their last
/// game, and the four before them.
pub fn compute(players: &[PlayerGame]) -> RecentForm {
    let scored = scored(players);
    let end = last_ended(scored.iter());

    let roles = HeroRole::ALL
        .into_iter()
        .map(|role| RoleForm {
            role,
            form: windows(scored.iter().filter(|game| game.role == role), end),
        })
        .filter(|role| role.form.axes.iter().any(|row| row.recent.is_some()))
        .collect();

    form(windows(scored.iter(), end), roles)
}

/// The owner's games on one hero, in the weeks up to their last game on it. They are
/// still ranked among all the owner's games, as a hero with few leans on its role's.
pub fn compute_hero(players: &[PlayerGame], hero_id: i64) -> RecentForm {
    let scored = scored(players);
    let hero = || scored.iter().filter(|game| game.hero_id == hero_id);

    form(windows(hero(), last_ended(hero())), Vec::new())
}

#[cfg(test)]
mod tests {
    use super::*;

    const JAINA: i64 = 1;
    const MURADIN: i64 = 2;

    const DAY: i64 = 24 * 60 * 60;

    fn now() -> DateTime<Utc> {
        DateTime::from_timestamp(1_000 * DAY, 0).unwrap()
    }

    /// The owner on `hero_id` in a ten minute game ending `days_ago`, with an
    /// enemy giving them kills to take part in.
    fn game(game_id: i64, days_ago: i64, hero_id: i64, hero_damage: i64) -> Vec<PlayerGame> {
        let (slug, role) = if hero_id == JAINA {
            ("Jaina", HeroRole::RangedAssassin)
        } else {
            ("Muradin", HeroRole::Tank)
        };
        let ended = now() - TimeDelta::days(days_ago);

        let player = |team, is_owner| PlayerGame {
            game_id,
            timestamp: ended - TimeDelta::seconds(600),
            duration: 600,
            team,
            hero_id,
            hero_slug: slug.to_owned(),
            hero_role: Some(role),
            takedowns: Some(5),
            deaths: Some(2),
            hero_damage: Some(hero_damage),
            siege_damage: Some(10_000),
            xp: Some(10_000),
            time_dead_secs: Some(60.0),
            healing: Some(5_000),
            is_owner,
            ..Default::default()
        };

        vec![player(0, true), player(1, false)]
    }

    fn axis(form: &FormWindows, axis: FormAxis) -> &FormAxisRow {
        form.axes.iter().find(|row| row.axis == axis).unwrap()
    }

    #[test]
    fn a_usual_game_sits_at_fifty() {
        let players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id * 2, JAINA, 30_000))
            .collect();

        let form = compute(&players);
        let hero_damage = axis(&form.all, FormAxis::HeroDamage);
        assert_eq!(hero_damage.recent, Some(50));
        assert_eq!(hero_damage.previous, Some(50));
        assert_eq!(form.all.recent_games, 14);
    }

    #[test]
    fn the_best_recent_games_score_high_and_the_worst_low() {
        // Days ago 1..=10 are the career's top damage, 31..=40 its lowest.
        let players: Vec<_> = (1..=10)
            .flat_map(|id| game(id, id, JAINA, 50_000 + id))
            .chain((31..=40).flat_map(|id| game(id, id, JAINA, 10_000 + id)))
            .chain((61..=80).flat_map(|id| game(id, id, JAINA, 30_000 + id)))
            .collect();

        let form = compute(&players);
        let hero_damage = axis(&form.all, FormAxis::HeroDamage);
        assert!(hero_damage.recent.unwrap() > 80);
        assert!(hero_damage.previous.unwrap() < 20);
    }

    #[test]
    fn fewer_deaths_score_higher() {
        let mut players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id + 30, JAINA, 30_000))
            .collect();
        for id in 21..=25 {
            let mut recent = game(id, 1, JAINA, 30_000);
            recent[0].deaths = Some(0);
            recent[0].time_dead_secs = Some(0.0);
            players.extend(recent);
        }

        let form = compute(&players);
        let survival = axis(&form.all, FormAxis::Survival);
        assert!(survival.recent.unwrap() > 80);
    }

    #[test]
    fn roles_rank_among_their_own_games() {
        // A tank's damage is far under the assassin's, yet usual for a tank.
        let players: Vec<_> = (1..=12)
            .flat_map(|id| game(id, id, JAINA, 60_000))
            .chain((13..=24).flat_map(|id| game(id, id - 12, MURADIN, 15_000)))
            .collect();

        let form = compute(&players);
        assert_eq!(axis(&form.all, FormAxis::HeroDamage).recent, Some(50));

        let roles: Vec<_> = form.roles.iter().map(|role| role.role).collect();
        assert_eq!(roles, [HeroRole::Tank, HeroRole::RangedAssassin]);
        assert_eq!(form.roles[0].form.recent_games, 12);
    }

    #[test]
    fn windows_split_at_four_weeks() {
        let players: Vec<_> = [0, 27, 28, 29, 55, 56, 57]
            .into_iter()
            .zip(1..)
            .flat_map(|(days_ago, id)| game(id, days_ago, JAINA, 30_000))
            .chain((100..=110).flat_map(|id| game(id, id, JAINA, 30_000)))
            .collect();

        let form = compute(&players);
        assert_eq!(form.all.recent_games, 2);
        assert_eq!(form.all.previous_games, 3);
    }

    #[test]
    fn a_break_from_playing_keeps_the_form() {
        let players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id + 60, JAINA, 30_000))
            .collect();

        let form = compute(&players);
        assert_eq!(form.all.recent_games, 20);
        assert_eq!(axis(&form.all, FormAxis::HeroDamage).recent, Some(50));
    }

    #[test]
    fn too_few_games_leave_the_window_unrated() {
        let players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id, JAINA, 30_000))
            .chain((40..=43).flat_map(|id| game(id, id, JAINA, 30_000)))
            .collect();

        let form = compute(&players);
        assert_eq!(form.all.previous_games, 4);
        assert!(form.all.axes.iter().all(|row| row.previous.is_none()));
        assert!(form.all.axes.iter().all(|row| row.recent.is_some()));
    }

    #[test]
    fn an_axis_few_games_rate_goes_unrated() {
        let mut players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id, JAINA, 30_000))
            .collect();
        for player in &mut players {
            if player.game_id > 2 {
                player.healing = None;
            }
        }

        let form = compute(&players);
        assert_eq!(form.all.recent_games, 20);
        assert_eq!(axis(&form.all, FormAxis::Healing).recent, None);
        assert!(axis(&form.all, FormAxis::HeroDamage).recent.is_some());
    }

    #[test]
    fn games_in_a_role_without_a_usual_game_still_count() {
        let players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id + 30, JAINA, 30_000))
            .chain((21..=28).flat_map(|id| game(id, id - 20, MURADIN, 15_000)))
            .collect();

        let form = compute(&players);
        assert_eq!(form.all.recent_games, 8);
        assert!(form.all.axes.iter().all(|row| row.recent.is_none()));
        assert!(form.roles.is_empty());
    }

    #[test]
    fn healing_no_game_has_goes_unrated() {
        let mut players: Vec<_> = (1..=20)
            .flat_map(|id| game(id, id, JAINA, 30_000))
            .collect();
        for player in &mut players {
            player.healing = Some(0);
        }

        let form = compute(&players);
        assert_eq!(axis(&form.all, FormAxis::Healing).recent, None);
    }

    #[test]
    fn a_hero_windows_follow_its_own_last_game() {
        // Jaina last played 100 days ago, Muradin since.
        let players: Vec<_> = (1..=12)
            .flat_map(|id| game(id, id + 100, JAINA, 30_000))
            .chain((13..=24).flat_map(|id| game(id, id - 12, MURADIN, 15_000)))
            .collect();

        let form = compute_hero(&players, JAINA);
        assert_eq!(form.all.recent_games, 12);
        assert_eq!(axis(&form.all, FormAxis::HeroDamage).recent, Some(50));
        assert!(form.roles.is_empty());
    }

    #[test]
    fn a_hero_window_leaves_out_other_heroes() {
        let players: Vec<_> = (1..=12)
            .flat_map(|id| game(id, id, JAINA, 30_000))
            .chain((13..=18).flat_map(|id| game(id, id - 12, MURADIN, 15_000)))
            .collect();

        let form = compute_hero(&players, JAINA);
        assert_eq!(form.all.recent_games, 12);
    }
}
