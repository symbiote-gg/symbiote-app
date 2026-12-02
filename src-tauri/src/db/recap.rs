//! A week of the owner's games, beside the career as it stood when the week closed.

use chrono::{DateTime, Days, Local, NaiveDate, Utc};
use sqlx::SqlitePool;

use crate::db::hero_stats;
use crate::db::scope::Scope;
use crate::db::stats::{scoped_teammates, scored_players, window_bests, window_record};
use crate::profile_score;
use crate::types::stats::{ScoreScope, WeeklyRecap, WindowScore};

const TEAMMATES_LIMIT: i64 = 10;

/// A week's bounds and the start of the week before.
pub struct Week {
    pub previous: DateTime<Utc>,
    pub start: DateTime<Utc>,
    pub end: DateTime<Utc>,
}

impl Week {
    /// The week from the local `monday`, bounded at local midnights rather than seven
    /// days apart, so a week the clocks change in still meets the next one as
    /// [`played_weeks`] splits them.
    pub fn local(monday: NaiveDate) -> Self {
        Self {
            previous: local_midnight(monday - Days::new(7)),
            start: local_midnight(monday),
            end: local_midnight(monday + Days::new(7)),
        }
    }
}

fn local_midnight(day: NaiveDate) -> DateTime<Utc> {
    // A clock change at midnight skips it, so the day starts at its first hour.
    (0..24)
        .find_map(|hour| {
            day.and_hms_opt(hour, 0, 0)?
                .and_local_timezone(Local)
                .earliest()
        })
        .expect("a day has an hour")
        .with_timezone(&Utc)
}

/// Sums up the owner's games ended in `week`, all read from the same snapshot.
pub async fn weekly_recap(pool: &SqlitePool, week: Week) -> sqlx::Result<WeeklyRecap> {
    let Week {
        previous,
        start,
        end,
    } = week;
    let mut tx = pool.begin().await?;

    let record = window_record(&mut tx, start, Some(end)).await?;
    let bests = window_bests(&mut tx, start, Some(end)).await?;

    let week = Scope::career().ended_since(start).ended_before(end);
    let teammates = scoped_teammates(&mut tx, week, TEAMMATES_LIMIT, 2).await?;
    let totals = hero_stats::totals(&mut tx, week).await?;

    // An empty week shows no score, so it skips reading the whole career.
    let score = if record.games.is_empty() {
        WindowScore::default()
    } else {
        let players = scored_players(&mut tx, Scope::of(ScoreScope::All)).await?;
        profile_score::window(&players, start, end)
    };

    let previous_games: i64 = Scope::career()
        .ended_since(previous)
        .ended_before(start)
        .owner_games("SELECT COUNT(*)")
        .build_query_scalar()
        .fetch_one(&mut *tx)
        .await?;

    tx.commit().await?;

    Ok(WeeklyRecap {
        score,
        totals,
        record,
        bests,
        teammates,
        previous_games,
    })
}

/// The weeks the owner played, newest first, each as the local Monday of the week
/// its games ended in, as the recap reads them, in `YYYY-MM-DD`.
pub async fn played_weeks(pool: &SqlitePool) -> sqlx::Result<Vec<String>> {
    Scope::career()
        .owner_games(
            "SELECT DISTINCT date(r.timestamp + r.duration, 'unixepoch', 'localtime', 'weekday 0', '-6 days') AS week",
        )
        .push(" ORDER BY week DESC")
        .build_query_scalar()
        .fetch_all(pool)
        .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::replays::test_utils::insert_bundle;
    use crate::db::test_utils::{seeded_pool, GameBuilder};

    const DAY: i64 = 86_400;

    fn at(timestamp: i64) -> DateTime<Utc> {
        DateTime::from_timestamp(timestamp, 0).unwrap()
    }

    fn week(start: i64) -> Week {
        Week {
            previous: at(start - 7 * DAY),
            start: at(start),
            end: at(start + 7 * DAY),
        }
    }

    async fn insert(pool: &SqlitePool, games: Vec<GameBuilder>) {
        for game in games {
            insert_bundle(pool, game.build()).await.unwrap();
        }
    }

    #[tokio::test]
    async fn the_week_reads_its_games_and_the_career_up_to_its_close() {
        let pool = seeded_pool().await;
        let start = 10 * DAY;
        insert(
            &pool,
            vec![
                GameBuilder::new("last week").at(start - 2 * DAY).secs(600),
                GameBuilder::new("straddling").at(start - 300).secs(600),
                GameBuilder::new("in week").at(start + DAY).secs(900),
                GameBuilder::new("next week").at(start + 8 * DAY).secs(600),
            ],
        )
        .await;

        let recap = weekly_recap(&pool, week(start)).await.unwrap();

        assert_eq!(recap.record.games.len(), 2);
        assert_eq!(recap.record.duration, 1_500);
        assert_eq!(recap.totals.games, 2);
        assert_eq!(recap.totals.total_duration, 1_500);
        assert_eq!(recap.record.career_wins + recap.record.career_losses, 3);
        assert_eq!(recap.previous_games, 1);

        let hero = &recap.record.heroes[0];
        assert_eq!(hero.duration, 1_500);
        assert_eq!(
            (hero.avg_kills, hero.avg_assists, hero.avg_deaths),
            (Some(3.0), Some(6.0), Some(4.0))
        );
    }

    #[tokio::test]
    async fn a_hero_first_played_in_the_week_is_marked() {
        let pool = seeded_pool().await;
        let start = 10 * DAY;
        insert(
            &pool,
            vec![
                GameBuilder::new("old").at(start - DAY),
                GameBuilder::new("again").at(start + DAY),
                GameBuilder::new("new")
                    .at(start + DAY)
                    .owner_hero("Tyrande"),
            ],
        )
        .await;

        let recap = weekly_recap(&pool, week(start)).await.unwrap();
        let first_time: Vec<_> = recap
            .record
            .heroes
            .iter()
            .map(|hero| (hero.name.as_str(), hero.first_time))
            .collect();

        assert!(first_time.contains(&("Tyrande", true)));
        assert!(first_time
            .iter()
            .any(|&(name, first)| name != "Tyrande" && !first));
    }

    #[tokio::test]
    async fn an_empty_week_has_nothing_to_tell() {
        let pool = seeded_pool().await;
        // Enough games that the career is rated, so an unscored week is the skip: two
        // peers of the owner's role a game, and a role needs 30 to rank against.
        let games = (0..15)
            .map(|game| GameBuilder::new(&format!("old {game}")).at(DAY + game * 3_600))
            .collect();
        insert(&pool, games).await;

        let played = weekly_recap(&pool, week(0)).await.unwrap();
        assert!(played.score.score.is_some());

        let recap = weekly_recap(&pool, week(10 * DAY)).await.unwrap();

        assert!(recap.record.games.is_empty());
        assert!(recap.record.heroes.is_empty());
        assert!(recap.bests.is_empty());
        assert!(recap.score.heroes.is_empty());
        assert_eq!(recap.score.score, None);
        assert_eq!(recap.score.previous, None);
        assert_eq!(recap.score.change, None);
        assert_eq!(recap.totals.games, 0);
    }

    #[tokio::test]
    async fn played_weeks_are_their_local_mondays() {
        let pool = seeded_pool().await;
        // Wednesdays at noon, so any test timezone keeps them in the same week.
        let first = 6 * DAY + DAY / 2;
        let second = first + 7 * DAY;
        insert(
            &pool,
            vec![
                GameBuilder::new("first").at(first).secs(600),
                GameBuilder::new("first again").at(first + 3_600).secs(600),
                GameBuilder::new("second").at(second).secs(600),
            ],
        )
        .await;

        let weeks = played_weeks(&pool).await.unwrap();

        assert_eq!(weeks, ["1970-01-12", "1970-01-05"]);
    }

    #[test]
    fn a_local_week_runs_midnight_to_midnight() {
        // Spans the March and October clock changes of most zones that have them.
        for monday in ["2026-03-23", "2026-10-19", "2026-10-26"] {
            let monday: NaiveDate = monday.parse().unwrap();
            let week = Week::local(monday);
            let local = |at: DateTime<Utc>| at.with_timezone(&Local).naive_local();

            assert_eq!(local(week.start), monday.and_hms_opt(0, 0, 0).unwrap());
            assert_eq!(
                local(week.end),
                (monday + Days::new(7)).and_hms_opt(0, 0, 0).unwrap()
            );
            assert_eq!(
                local(week.previous),
                (monday - Days::new(7)).and_hms_opt(0, 0, 0).unwrap()
            );
        }
    }
}
