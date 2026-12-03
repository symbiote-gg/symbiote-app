//! The owner's match as a shape: each part of their game ranked among the other
//! players of the same match, 50 being the middle of the lobby.

use crate::rating::baseline::rank;
use crate::rating::{
    game_totals, kill_participation, lower_is_better, rate, side, team_totals, GameTotals,
    PlayerGame, TeamTotals,
};
use crate::recent_form::{axis_weights, AXES};
use crate::types::role_performances::RoleStat;
use crate::types::stats::{FormAxis, LobbyFigure, ShapeAxisRow, ShapeFigure};

/// Where `owner` sits among `others`, from 0 to 1. `None` when there's no one to rank
/// against or every player shares the value, as when no one healed.
fn rank_among(owner: f64, mut others: Vec<f64>, fewer_is_better: bool) -> Option<f64> {
    if others.iter().all(|&other| other == owner) {
        return None;
    }

    others.sort_by(f64::total_cmp);
    let ranked = rank(&others, owner);

    Some(if fewer_is_better {
        1.0 - ranked
    } else {
        ranked
    })
}

/// `None` for healing when the owner healed nothing, as a hero without heals would
/// otherwise sit mid-lobby on ties with the rest.
fn stat_rank(
    owner: &PlayerGame,
    others: &[&PlayerGame],
    stat: RoleStat,
    totals: &GameTotals,
) -> Option<f64> {
    let owner_rate = rate(owner, stat, totals)?;
    if stat == RoleStat::Healing && owner_rate == 0.0 {
        return None;
    }

    let rates = others
        .iter()
        .filter_map(|player| rate(player, stat, totals))
        .collect();

    rank_among(owner_rate, rates, lower_is_better(stat))
}

/// Survival ranks the scoreboard deaths its figure shows, so the shape and the
/// figures never disagree; every other axis weighs its stats as recent form does.
fn axis_rank(
    axis: FormAxis,
    owner: &PlayerGame,
    others: &[&PlayerGame],
    totals: &GameTotals,
    teams: &TeamTotals,
) -> Option<f64> {
    if axis == FormAxis::Survival {
        let deaths = others
            .iter()
            .filter_map(|player| figure(axis, player, teams))
            .collect();

        return rank_among(figure(axis, owner, teams)?, deaths, true);
    }

    let ranked: Vec<_> = axis_weights(axis, &owner.hero_slug)
        .iter()
        .filter_map(|&(stat, weight)| {
            Some((f64::from(weight), stat_rank(owner, others, stat, totals)?))
        })
        .collect();

    let total: f64 = ranked.iter().map(|&(weight, _)| weight).sum();
    (total > 0.0).then(|| ranked.iter().map(|&(w, r)| w * r).sum::<f64>() / total)
}

/// The number an axis is read from, as the scoreboard shows it. Survival is read
/// from deaths alone, as time dead has no place on the scoreboard, and its shape
/// ranks the same number.
fn figure(axis: FormAxis, player: &PlayerGame, teams: &TeamTotals) -> Option<f64> {
    let total = |value: Option<i64>| value.map(|value| value as f64);

    match axis {
        FormAxis::HeroDamage => total(player.hero_damage),
        FormAxis::SiegeDamage => total(player.siege_damage),
        FormAxis::Xp => total(player.xp),
        FormAxis::KillParticipation => {
            kill_participation(player.takedowns?, teams.deaths[1 - side(player)])
        }
        FormAxis::Survival => total(player.deaths),
        FormAxis::Healing => total(player.healing),
    }
}

fn shape_figure(
    axis: FormAxis,
    owner: &PlayerGame,
    game: &[PlayerGame],
    teams: &TeamTotals,
) -> Option<ShapeFigure> {
    let fewer_is_better = axis == FormAxis::Survival;
    let better = |a: f64, b: f64| if fewer_is_better { a < b } else { a > b };

    let value = figure(axis, owner, teams)?;
    let figures: Vec<_> = game
        .iter()
        .filter_map(|player| Some((player, figure(axis, player, teams)?)))
        .collect();

    let ahead = figures
        .iter()
        .filter(|&&(_, other)| better(other, value))
        .count();
    let (leader, leader_value) =
        figures
            .iter()
            .fold((owner, value), |(best, best_value), &(player, other)| {
                if better(other, best_value) {
                    (player, other)
                } else {
                    (best, best_value)
                }
            });

    Some(ShapeFigure {
        value,
        place: (ahead + 1) as u8,
        leader_id: leader.player_id,
        leader_value,
        lobby: figures
            .iter()
            .map(|&(player, value)| LobbyFigure {
                player_id: player.player_id,
                value,
            })
            .collect(),
    })
}

/// Ranks the owner of `game`, one match's players, on each axis among the rest.
pub fn compute(game: &[PlayerGame]) -> Vec<ShapeAxisRow> {
    let Some(owner) = game.iter().find(|player| player.is_owner) else {
        return Vec::new();
    };

    let others: Vec<_> = game.iter().filter(|player| !player.is_owner).collect();
    let totals = game_totals(game);
    let teams = team_totals(game);

    AXES.iter()
        .map(|&axis| {
            let value = axis_rank(axis, owner, &others, &totals, &teams)
                .map(|ranked| (ranked * 100.0).round() as u8);

            ShapeAxisRow {
                axis,
                value,
                figure: shape_figure(axis, owner, game, &teams),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Ten players, the owner first on team 0, each with `hero_damage` from `damage`.
    fn lobby(damage: [i64; 10]) -> Vec<PlayerGame> {
        damage
            .into_iter()
            .enumerate()
            .map(|(index, hero_damage)| PlayerGame {
                game_id: 1,
                player_id: index as i64,
                duration: 600,
                team: (index / 5) as i64,
                hero_id: index as i64,
                hero_slug: "Jaina".to_owned(),
                takedowns: Some(5),
                deaths: Some(2),
                hero_damage: Some(hero_damage),
                siege_damage: Some(10_000),
                xp: Some(10_000),
                time_dead_secs: Some(60.0),
                healing: Some(0),
                is_owner: index == 0,
                ..Default::default()
            })
            .collect()
    }

    fn value(rows: &[ShapeAxisRow], axis: FormAxis) -> Option<u8> {
        rows.iter().find(|row| row.axis == axis).unwrap().value
    }

    #[test]
    fn the_top_of_the_lobby_scores_100_and_the_bottom_0() {
        let mut damage = [20_000; 10];
        for (index, slot) in damage.iter_mut().enumerate() {
            *slot += index as i64 * 1_000;
        }

        assert_eq!(
            value(&compute(&lobby(damage)), FormAxis::HeroDamage),
            Some(0)
        );

        damage[0] = 99_000;
        assert_eq!(
            value(&compute(&lobby(damage)), FormAxis::HeroDamage),
            Some(100)
        );
    }

    #[test]
    fn the_middle_of_the_lobby_scores_50() {
        let damage = [
            25_000, 10_000, 10_000, 10_000, 10_000, 40_000, 40_000, 40_000, 40_000, 25_000,
        ];

        assert_eq!(
            value(&compute(&lobby(damage)), FormAxis::HeroDamage),
            Some(50)
        );
    }

    #[test]
    fn fewer_deaths_score_higher() {
        let mut players = lobby([30_000; 10]);
        players[0].deaths = Some(0);
        players[0].time_dead_secs = Some(0.0);

        assert_eq!(value(&compute(&players), FormAxis::Survival), Some(100));
    }

    #[test]
    fn a_stat_everyone_shares_goes_unrated() {
        let rows = compute(&lobby([30_000; 10]));

        assert_eq!(value(&rows, FormAxis::Healing), None);
        assert_eq!(value(&rows, FormAxis::HeroDamage), None);
    }

    #[test]
    fn survival_ranks_scoreboard_deaths() {
        let mut players = lobby([30_000; 10]);
        players[0].deaths = Some(0);
        players[0].time_dead_secs = Some(600.0);

        assert_eq!(value(&compute(&players), FormAxis::Survival), Some(100));
    }

    #[test]
    fn no_healing_goes_unrated() {
        let mut players = lobby([30_000; 10]);
        players[3].healing = Some(20_000);
        players[8].healing = Some(15_000);
        let rows = compute(&players);

        assert_eq!(value(&rows, FormAxis::Healing), None);
        assert_eq!(figure_of(&rows, FormAxis::Healing).place, 3);
    }

    #[test]
    fn a_stat_the_owner_lacks_goes_unrated() {
        let mut players = lobby([30_000; 10]);
        players[0].healing = None;
        players[3].healing = Some(20_000);

        assert_eq!(value(&compute(&players), FormAxis::Healing), None);
    }

    #[test]
    fn no_owner_draws_no_shape() {
        let mut players = lobby([30_000; 10]);
        players[0].is_owner = false;

        assert!(compute(&players).is_empty());
    }

    fn figure_of(rows: &[ShapeAxisRow], axis: FormAxis) -> &ShapeFigure {
        rows.iter()
            .find(|row| row.axis == axis)
            .and_then(|row| row.figure.as_ref())
            .unwrap()
    }

    #[test]
    fn the_figure_places_the_owner_and_names_the_leader() {
        let damage = [
            50_000, 10_000, 60_000, 20_000, 30_000, 40_000, 70_000, 5_000, 1_000, 2_000,
        ];
        let figure = figure_of(&compute(&lobby(damage)), FormAxis::HeroDamage).clone();

        assert_eq!(figure.value, 50_000.0);
        assert_eq!(figure.place, 3);
        assert_eq!(figure.leader_id, 6);
        assert_eq!(figure.leader_value, 70_000.0);
        assert_eq!(figure.lobby.len(), 10);
    }

    #[test]
    fn the_owner_leads_a_tie_for_the_best() {
        let mut damage = [10_000; 10];
        damage[0] = 50_000;
        damage[4] = 50_000;
        let figure = figure_of(&compute(&lobby(damage)), FormAxis::HeroDamage).clone();

        assert_eq!(figure.place, 1);
        assert_eq!(figure.leader_id, 0);
    }

    #[test]
    fn the_fewest_deaths_place_first() {
        let mut players = lobby([30_000; 10]);
        players[0].deaths = Some(1);
        players[7].deaths = Some(0);
        let figure = figure_of(&compute(&players), FormAxis::Survival).clone();

        assert_eq!(figure.place, 2);
        assert_eq!(figure.leader_id, 7);
        assert_eq!(figure.leader_value, 0.0);
    }

    #[test]
    fn a_number_the_owner_lacks_has_no_figure() {
        let mut players = lobby([30_000; 10]);
        players[0].healing = None;
        let rows = compute(&players);

        assert!(rows
            .iter()
            .find(|row| row.axis == FormAxis::Healing)
            .unwrap()
            .figure
            .is_none());
    }
}
