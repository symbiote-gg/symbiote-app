use chrono::{DateTime, Utc};
use sqlx::{SqliteConnection, SqlitePool};

use crate::db::scope::Scope;
use crate::rating::heroes::CHEAP_DEATH_HEROES;
use crate::types::hero_stats::{
    AwardCount, GameLength, HeroBest, HeroBests, HeroDetail, HeroGame, HeroInfo, HeroTotals,
    MapRecord, TalentRecord, TrendPoint, WinStreak,
};
use crate::types::stats::{ProfileBests, ScoreScope};

/// The trend covers this many days, ending on the day of the hero's last game.
const TREND_DAYS: i64 = 90;

/// Shorter win streaks aren't worth calling a best.
const MIN_WIN_STREAK: i64 = 2;

/// Where [`lengths`] splits games, in seconds.
const LENGTH_CUTS: [i64; 3] = [15 * 60, 20 * 60, 25 * 60];

/// Returns the owner's stats on a hero in `scope`, or `None` if the hero doesn't exist.
/// All of them are read from the same snapshot.
pub async fn hero_detail(
    pool: &SqlitePool,
    hero_id: i64,
    scope: ScoreScope,
) -> sqlx::Result<Option<HeroDetail>> {
    let mut tx = pool.begin().await?;
    let Some(hero) = sqlx::query_as::<_, HeroInfo>(
        "SELECT id AS hero_id, name, role, portrait, banner, accent
         FROM heroes WHERE id = ?",
    )
    .bind(hero_id)
    .fetch_optional(&mut *tx)
    .await?
    else {
        return Ok(None);
    };
    let slug: String = sqlx::query_scalar("SELECT slug FROM heroes WHERE id = ?")
        .bind(hero_id)
        .fetch_one(&mut *tx)
        .await?;
    let cheap_deaths = CHEAP_DEATH_HEROES.contains(&slug.as_str());
    let scope = Scope::of(scope).hero(hero_id);

    let totals = totals(&mut tx, scope).await?;
    let awards = awards(&mut tx, scope).await?;
    let maps = maps(&mut tx, scope).await?;
    let talents = talents(&mut tx, scope, hero_id).await?;
    let trend = trend(&mut tx, scope).await?;
    let bests = bests(&mut tx, scope, cheap_deaths).await?;
    let best_game = best_game(&mut tx, scope).await?;
    let last_game = last_game(&mut tx, scope).await?;
    let lengths = lengths(&mut tx, scope).await?;
    tx.commit().await?;

    Ok(Some(HeroDetail {
        hero,
        totals,
        awards,
        maps,
        talents,
        trend,
        bests,
        best_game,
        last_game,
        lengths,
    }))
}

/// Sums up the owner's games in `scope`.
pub async fn totals(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<HeroTotals> {
    let mut query = scope.owner_games(
        "WITH games AS (
             SELECT r.owner_win, r.duration, r.timestamp, orp.time_dead_secs,
                 orp.kills, orp.deaths, orp.assists, orp.takedowns, orp.hero_damage,
                 orp.siege_damage, orp.healing, orp.self_healing, orp.damage_taken, orp.xp_contribution,
                 orp.regen_globes, orp.merc_camp_captures,
                 (SELECT SUM(ep.deaths) FROM games_players ep
                     WHERE ep.game_id = r.game_id AND ep.team <> orp.team) AS enemy_deaths,
                 SUM(tp.hero_damage) AS team_hero_damage,
                 SUM(tp.siege_damage) AS team_siege_damage,
                 SUM(tp.damage_taken) AS team_damage_taken,
                 SUM(tp.healing) AS team_healing,
                 SUM(tp.xp_contribution) AS team_xp",
    );
    // Shares average each game's share, so a zero team total drops that game out. Kill
    // participation is `rating::kill_participation`: takedowns over the enemy team's
    // scoreboard deaths.
    query.push(
        " JOIN games_players tp ON tp.game_id = r.game_id AND tp.team = orp.team
         GROUP BY r.id)
         SELECT COUNT(*) AS games,
             COALESCE(SUM(owner_win = 1), 0) AS wins,
             COALESCE(SUM(owner_win = 0), 0) AS losses,
             COALESCE(SUM(takedowns), 0) AS takedowns,
             COALESCE(SUM(deaths), 0) AS deaths,
             COALESCE(SUM(kills), 0) AS kills,
             COALESCE(SUM(assists), 0) AS assists,
             COALESCE(SUM(hero_damage), 0) AS hero_damage,
             COALESCE(SUM(siege_damage), 0) AS siege_damage,
             COALESCE(SUM(healing), 0) AS healing,
             COALESCE(SUM(self_healing), 0) AS self_healing,
             COALESCE(SUM(damage_taken), 0) AS damage_taken,
             COALESCE(SUM(xp_contribution), 0) AS xp,
             COALESCE(SUM(regen_globes), 0) AS globes,
             COALESCE(SUM(merc_camp_captures), 0) AS camps,
             AVG(kills) AS avg_kills,
             AVG(deaths) AS avg_deaths,
             AVG(assists) AS avg_assists,
             AVG(hero_damage) AS avg_hero_damage,
             AVG(siege_damage) AS avg_siege_damage,
             AVG(healing) AS avg_healing,
             AVG(self_healing) AS avg_self_healing,
             AVG(damage_taken) AS avg_damage_taken,
             AVG(xp_contribution) AS avg_xp,
             AVG(time_dead_secs) AS avg_time_dead_secs,
             AVG(takedowns * 1.0 / NULLIF(enemy_deaths, 0)) AS kill_participation,
             AVG(hero_damage * 1.0 / NULLIF(team_hero_damage, 0))
                 AS share_hero_damage,
             AVG(siege_damage * 1.0 / NULLIF(team_siege_damage, 0))
                 AS share_siege_damage,
             AVG(damage_taken * 1.0 / NULLIF(team_damage_taken, 0))
                 AS share_damage_taken,
             AVG(healing * 1.0 / NULLIF(team_healing, 0))
                 AS share_healing,
             AVG(xp_contribution * 1.0 / NULLIF(team_xp, 0))
                 AS share_xp,
             AVG(duration) AS avg_duration,
             COALESCE(SUM(duration), 0) AS total_duration,
             COALESCE(SUM(time_dead_secs), 0.0) AS total_time_dead_secs
         FROM games",
    );
    query.build_query_as().fetch_one(conn).await
}

async fn awards(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Vec<AwardCount>> {
    let mut query =
        scope.owner_games("SELECT rpa.award, a.name, a.description, a.icon, COUNT(*) AS count");
    query.push(
        " JOIN games_players_awards rpa
             ON rpa.game_id = r.game_id AND rpa.player_id = r.owner_player_id
         LEFT JOIN awards a ON a.id = rpa.award
         GROUP BY rpa.award
         ORDER BY rpa.award = 'mvp' DESC, count DESC, rpa.award",
    );
    query.build_query_as().fetch_all(conn).await
}

async fn maps(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Vec<MapRecord>> {
    let mut query = scope.owner_games(
        "SELECT r.map AS id, COALESCE(m.name, r.map) AS name, m.loading_screen,
             COUNT(*) AS games,
             COALESCE(SUM(r.owner_win = 1), 0) AS wins,
             COALESCE(SUM(r.owner_win = 0), 0) AS losses",
    );
    query.push(
        " LEFT JOIN maps m ON m.id = r.map
         GROUP BY r.map
         ORDER BY games DESC, name",
    );
    query.build_query_as().fetch_all(conn).await
}

/// `hero_id` lists the hero's talents never picked in `scope`.
async fn talents(
    conn: &mut SqliteConnection,
    scope: Scope,
    hero_id: i64,
) -> sqlx::Result<Vec<TalentRecord>> {
    let mut query = scope.owner_games("WITH picks AS (SELECT rpt.tier, rpt.talent_id, r.owner_win");
    query
        .push(
            " JOIN games_players_talents rpt
                 ON rpt.game_id = r.game_id AND rpt.player_id = r.owner_player_id)
             SELECT p.tier, t.id AS talent_id, t.slug, t.name, t.description, t.icon,
                 COALESCE(t.sort, 10) AS sort,
                 COUNT(*) AS picks,
                 COALESCE(SUM(p.owner_win = 1), 0) AS wins,
                 COALESCE(SUM(p.owner_win = 0), 0) AS losses
             FROM picks p
             JOIN talents t ON t.id = p.talent_id
             GROUP BY p.tier, t.id
             UNION ALL
             SELECT t.tier, t.id, t.slug, t.name, t.description, t.icon,
                 COALESCE(t.sort, 10), 0, 0, 0
             FROM talents t
             WHERE t.hero_id = ",
        )
        .push_bind(hero_id)
        .push(
            " AND NOT EXISTS (
                 SELECT 1 FROM picks p WHERE p.talent_id = t.id AND p.tier = t.tier)
             ORDER BY tier, sort, picks DESC, name, slug",
        );
    query.build_query_as().fetch_all(conn).await
}

async fn trend(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Vec<TrendPoint>> {
    let mut query = scope.owner_games(
        "WITH games AS (
             SELECT r.id, r.timestamp, r.owner_win,
                 date(r.timestamp, 'unixepoch', 'localtime') AS day",
    );
    // The day cutoff filters the output only: `rates` is unfiltered, so games before
    // the cutoff still feed the career rate.
    query.push(format!(
        "),
         days AS (
             SELECT day, COUNT(*) AS games,
                 COALESCE(SUM(owner_win = 1), 0) AS wins,
                 COALESCE(SUM(owner_win = 0), 0) AS losses
             FROM games
             WHERE day >= (SELECT date(MAX(timestamp), 'unixepoch', 'localtime',
                 '-{back} days') FROM games)
             GROUP BY day),
         rates AS (
             SELECT day, rate,
                 ROW_NUMBER() OVER (PARTITION BY day ORDER BY timestamp DESC, id DESC)
                     AS newest
             FROM (
                 SELECT day, timestamp, id,
                     AVG(owner_win) OVER (ORDER BY timestamp, id
                         ROWS UNBOUNDED PRECEDING) AS rate
                 FROM games
                 WHERE owner_win IS NOT NULL))
         SELECT d.day, d.games, d.wins, d.losses, rt.rate
         FROM days d
         LEFT JOIN rates rt ON rt.day = d.day AND rt.newest = 1
         ORDER BY d.day",
        back = TREND_DAYS - 1,
    ));
    query.build_query_as().fetch_all(conn).await
}

/// What a best ranks the games by, among those meeting `condition`.
struct BestBy {
    value: &'static str,
    condition: &'static str,
    lowest: bool,
    /// Whether a value of zero counts, like a deathless game.
    zero: bool,
}

const fn highest(value: &'static str) -> BestBy {
    BestBy {
        value,
        condition: "",
        lowest: false,
        zero: false,
    }
}

const MOST_HERO_DAMAGE: BestBy = highest("orp.hero_damage");
const MOST_SIEGE_DAMAGE: BestBy = highest("orp.siege_damage");
const MOST_HEALING: BestBy = highest("orp.healing");
const MOST_DAMAGE_TAKEN: BestBy = highest("orp.damage_taken");
const MOST_XP: BestBy = highest("orp.xp_contribution");
const MOST_TAKEDOWNS: BestBy = highest("orp.takedowns");
/// Healing on healers only, so a player who never heals gets no best from a stray
/// talent. Needs the `h` join, so only for bests across heroes.
const MOST_HEALER_HEALING: BestBy = BestBy {
    value: "orp.healing",
    condition: " AND h.role = 'healer'",
    lowest: false,
    zero: false,
};
const FASTEST_WIN: BestBy = BestBy {
    value: "r.duration",
    condition: " AND r.owner_win = 1",
    lowest: true,
    zero: false,
};
const FEWEST_DEATHS_WIN: BestBy = BestBy {
    value: "orp.deaths",
    condition: " AND r.owner_win = 1",
    lowest: true,
    zero: true,
};

/// `cheap_deaths` drops the fewest-deaths win: the scoreboard's deaths miss most
/// of those heroes' deaths.
async fn bests(
    conn: &mut SqliteConnection,
    scope: Scope,
    cheap_deaths: bool,
) -> sqlx::Result<HeroBests> {
    let fewest_deaths_win = if cheap_deaths {
        None
    } else {
        best(conn, scope, &FEWEST_DEATHS_WIN).await?
    };

    Ok(HeroBests {
        hero_damage: best(conn, scope, &MOST_HERO_DAMAGE).await?,
        siege_damage: best(conn, scope, &MOST_SIEGE_DAMAGE).await?,
        healing: best(conn, scope, &MOST_HEALING).await?,
        damage_taken: best(conn, scope, &MOST_DAMAGE_TAKEN).await?,
        xp: best(conn, scope, &MOST_XP).await?,
        takedowns: best(conn, scope, &MOST_TAKEDOWNS).await?,
        fastest_win: best(conn, scope, &FASTEST_WIN).await?,
        fewest_deaths_win,
        win_streak: win_streak(conn, scope).await?,
    })
}

/// Like [`bests`], over every hero.
pub async fn profile_bests(
    conn: &mut SqliteConnection,
    scope: ScoreScope,
) -> sqlx::Result<ProfileBests> {
    let scope = Scope::of(scope);

    Ok(ProfileBests {
        hero_damage: best(conn, scope, &MOST_HERO_DAMAGE).await?,
        siege_damage: best(conn, scope, &MOST_SIEGE_DAMAGE).await?,
        healing: best(conn, scope, &MOST_HEALER_HEALING).await?,
        win_streak: win_streak(conn, scope).await?,
        fastest_win: best(conn, scope, &FASTEST_WIN).await?,
        takedowns: best(conn, scope, &MOST_TAKEDOWNS).await?,
    })
}

/// Returns the owner's game in `scope` with the best positive value, or the best
/// non-negative one when zero counts. Ties go to the latest game.
async fn best(
    conn: &mut SqliteConnection,
    scope: Scope,
    by: &BestBy,
) -> sqlx::Result<Option<HeroBest>> {
    let BestBy {
        value,
        condition,
        lowest,
        zero,
    } = by;
    // Across heroes, the game names its hero.
    let (hero, heroes) = if scope.spans_heroes() {
        (
            ", h.name AS hero",
            " JOIN heroes h ON h.id = r.owner_hero_id",
        )
    } else {
        ("", "")
    };

    let mut query = scope.owner_games(&format!(
        "SELECT r.id AS replay_id, CAST({value} AS REAL) AS value{hero},
             COALESCE(m.name, r.map) AS map, r.timestamp"
    ));
    query.push(format!(
        "{heroes}
         LEFT JOIN maps m ON m.id = r.map
         WHERE {value} {} 0{condition}
         ORDER BY value {}, r.timestamp DESC, r.id DESC
         LIMIT 1",
        if *zero { ">=" } else { ">" },
        if *lowest { "ASC" } else { "DESC" },
    ));
    query.build_query_as().fetch_optional(conn).await
}

/// Returns the owner's game in `scope` with the most kills, with its line. Ties go to
/// the latest game.
async fn best_game(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Option<HeroGame>> {
    let value = "orp.kills";
    let tail = format!(
        " WHERE {value} > 0
         ORDER BY {value} DESC, r.timestamp DESC, r.id DESC
         LIMIT 1",
    );
    hero_game(conn, scope, &tail).await
}

/// Returns the owner's latest game in `scope`, with its line.
async fn last_game(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Option<HeroGame>> {
    hero_game(
        conn,
        scope,
        " ORDER BY r.timestamp DESC, r.id DESC
         LIMIT 1",
    )
    .await
}

/// Returns the first of the owner's games in `scope` picked by `tail`, a `WHERE` and
/// `ORDER BY` over `r`, `orp` and `m`.
async fn hero_game(
    conn: &mut SqliteConnection,
    scope: Scope,
    tail: &str,
) -> sqlx::Result<Option<HeroGame>> {
    let mut query = scope.owner_games(
        "SELECT r.id AS replay_id, COALESCE(m.name, r.map) AS map, m.loading_screen,
             r.timestamp, r.duration, r.owner_win,
             COALESCE(orp.kills, 0) AS kills,
             COALESCE(orp.deaths, 0) AS deaths,
             COALESCE(orp.assists, 0) AS assists,
             COALESCE(orp.hero_damage, 0) AS hero_damage",
    );
    query.push(" LEFT JOIN maps m ON m.id = r.map").push(tail);
    query.build_query_as().fetch_optional(conn).await
}

/// Returns the owner's results per game length, split at [`LENGTH_CUTS`].
async fn lengths(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Vec<GameLength>> {
    let cases: String = LENGTH_CUTS
        .iter()
        .enumerate()
        .map(|(index, cut)| format!(" WHEN r.duration < {cut} THEN {index}"))
        .collect();
    let mut query = scope.owner_games(&format!(
        "SELECT CASE{cases} ELSE {} END AS bucket,
             COUNT(*),
             COALESCE(SUM(r.owner_win = 1), 0),
             COALESCE(SUM(r.owner_win = 0), 0)",
        LENGTH_CUTS.len(),
    ));
    query.push(" GROUP BY bucket");
    let rows: Vec<(i64, i64, i64, i64)> = query.build_query_as().fetch_all(conn).await?;

    Ok((0..=LENGTH_CUTS.len())
        .map(|index| {
            let (games, wins, losses) = rows
                .iter()
                .find(|row| row.0 == index as i64)
                .map_or((0, 0, 0), |row| (row.1, row.2, row.3));
            GameLength {
                from: index.checked_sub(1).map_or(0, |prev| LENGTH_CUTS[prev]),
                to: LENGTH_CUTS.get(index).copied(),
                games,
                wins,
                losses,
            }
        })
        .collect())
}

/// Returns the owner's longest win streak in `scope`.
async fn win_streak(conn: &mut SqliteConnection, scope: Scope) -> sqlx::Result<Option<WinStreak>> {
    let mut query = scope.owner_games("SELECT r.owner_win, r.timestamp");
    query.push(" ORDER BY r.timestamp, r.id");
    let results: Vec<(Option<bool>, DateTime<Utc>)> =
        query.build_query_as().fetch_all(conn).await?;

    Ok(longest_streak(&results))
}

/// Finds the longest run of wins, the latest of the longest on a tie. A game without a
/// result neither breaks the run nor adds to it.
fn longest_streak(results: &[(Option<bool>, DateTime<Utc>)]) -> Option<WinStreak> {
    let mut longest: Option<WinStreak> = None;
    let mut current = 0;

    for &(win, timestamp) in results {
        match win {
            Some(true) => {
                current += 1;
                if longest
                    .as_ref()
                    .is_none_or(|streak| current >= streak.games)
                {
                    longest = Some(WinStreak {
                        games: current,
                        ended: timestamp,
                    });
                }
            }
            Some(false) => current = 0,
            None => {}
        }
    }

    longest.filter(|streak| streak.games >= MIN_WIN_STREAK)
}

#[cfg(test)]
mod tests {
    use chrono::DateTime;

    use super::*;
    use crate::db::replays::test_utils::{hero_game, insert_bundle};
    use crate::db::test_utils::{pool, seeded_pool, GameBuilder};
    use crate::types::hero::Hero;
    use crate::types::player::Player;
    use crate::types::replay::{Mode, NewReplayBundle, NewReplayPlayer, NewScore, NewTalent};

    fn talent(tier: i64, slug: &str) -> NewTalent {
        NewTalent {
            tier,
            slug: slug.to_owned(),
            gameloop: 0,
        }
    }

    async fn insert_games(pool: &SqlitePool) -> i64 {
        let mut a = hero_game(
            "a",
            400,
            Mode::StormLeague,
            "braxis_holdout",
            "Wizard",
            true,
        );
        a.replay_players[0].score = NewScore {
            kills: Some(4),
            takedowns: Some(10),
            deaths: Some(2),
            hero_damage: Some(1000),
            regen_globes: Some(5),
            ..Default::default()
        };
        a.replay_players[0].time_dead_secs = Some(30.0);
        a.replay_players[0].talents = vec![talent(1, "spark"), talent(2, "flare")];
        let mut b = hero_game("b", 300, Mode::QuickMatch, "cursed_hollow", "Wizard", false);
        b.replay_players[0].score = NewScore {
            kills: Some(2),
            takedowns: Some(4),
            deaths: Some(3),
            hero_damage: Some(3000),
            ..Default::default()
        };
        b.replay_players[0].awards = vec!["most_kills".to_owned()];
        b.replay_players[0].talents = vec![talent(1, "spark"), talent(2, "blink")];
        let mut c = hero_game("c", 200, Mode::QuickMatch, "cursed_hollow", "Wizard", true);
        c.replay.winner_team = None;
        c.replay_players[0].talents = vec![talent(1, "spark"), talent(2, "spark_moved")];
        let d = hero_game("d", 100, Mode::QuickMatch, "cursed_hollow", "Tyrande", true);

        for game in [a, b, c, d] {
            insert_bundle(pool, game).await.unwrap();
        }
        let wizard = sqlx::query_scalar("SELECT id FROM heroes WHERE slug = 'Wizard'")
            .fetch_one(pool)
            .await
            .unwrap();

        // A talent seeded at the third tier but picked at the second in an old game,
        // and one never picked.
        sqlx::query("UPDATE talents SET tier = 3 WHERE slug = 'spark_moved'")
            .execute(pool)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO talents (hero_id, slug, tier, name) VALUES (?, 'nova', 3, 'Nova')",
        )
        .bind(wizard)
        .execute(pool)
        .await
        .unwrap();
        wizard
    }

    fn talent_rows(detail: &HeroDetail) -> Vec<(i64, &str, i64, i64, i64)> {
        detail
            .talents
            .iter()
            .map(|t| (t.tier, t.slug.as_str(), t.picks, t.wins, t.losses))
            .collect()
    }

    #[tokio::test]
    async fn sums_up_the_owner_on_a_hero() {
        let pool = pool().await;
        let wizard = insert_games(&pool).await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(detail.hero.name, "Wizard");

        let totals = &detail.totals;
        assert_eq!((totals.games, totals.wins, totals.losses), (3, 1, 1));
        assert_eq!((totals.takedowns, totals.deaths), (14, 5));
        assert_eq!(totals.avg_kills, Some(3.0));
        assert_eq!(totals.avg_hero_damage, Some(2000.0));
        assert_eq!(totals.avg_healing, None);
        assert_eq!(totals.avg_time_dead_secs, Some(30.0));
        assert_eq!(
            (totals.kills, totals.hero_damage, totals.healing),
            (6, 4000, 0)
        );
        assert_eq!((totals.globes, totals.camps), (5, 0));
        assert_eq!(totals.total_time_dead_secs, 30.0);
        assert_eq!(
            Some(totals.total_duration as f64),
            totals.avg_duration.map(|avg| avg * 3.0)
        );

        let awards: Vec<_> = detail
            .awards
            .iter()
            .map(|a| (a.award.award.as_str(), a.count))
            .collect();
        assert_eq!(awards, [("mvp", 2), ("most_kills", 1)]);

        let maps: Vec<_> = detail
            .maps
            .iter()
            .map(|m| (m.id.as_str(), m.games, m.wins, m.losses))
            .collect();
        assert_eq!(
            maps,
            [("cursed_hollow", 2, 0, 1), ("braxis_holdout", 1, 1, 0)]
        );

        assert_eq!(
            talent_rows(&detail),
            [
                (1, "spark", 3, 1, 1),
                (2, "blink", 1, 0, 1),
                (2, "flare", 1, 1, 0),
                (2, "spark_moved", 1, 0, 0),
                (3, "spark_moved", 0, 0, 0),
                (3, "nova", 0, 0, 0),
            ]
        );
    }

    #[tokio::test]
    async fn shares_the_owners_team_totals() {
        let pool = pool().await;

        let mut a = hero_game("a", 200, Mode::QuickMatch, "cursed_hollow", "Wizard", true);
        a.replay_players[0].score = NewScore {
            kills: Some(2),
            takedowns: Some(6),
            hero_damage: Some(1000),
            healing: Some(0),
            xp_contribution: Some(500),
            ..Default::default()
        };
        with_player(&mut a, "ally", 0, "Knight");
        a.replay_players[1].score = NewScore {
            kills: Some(2),
            hero_damage: Some(3000),
            healing: Some(0),
            xp_contribution: Some(1500),
            ..Default::default()
        };
        with_player(&mut a, "enemy", 1, "Rogue");
        a.replay_players[2].score = NewScore {
            kills: Some(10),
            deaths: Some(8),
            hero_damage: Some(9000),
            healing: Some(5000),
            xp_contribution: Some(9000),
            ..Default::default()
        };

        let mut b = hero_game("b", 100, Mode::QuickMatch, "cursed_hollow", "Wizard", false);
        b.replay_players[0].score = NewScore {
            kills: Some(1),
            takedowns: Some(2),
            hero_damage: Some(1000),
            ..Default::default()
        };
        with_player(&mut b, "ally", 0, "Knight");
        b.replay_players[1].score = NewScore {
            kills: Some(3),
            hero_damage: Some(1000),
            ..Default::default()
        };

        for game in [a, b] {
            insert_bundle(&pool, game).await.unwrap();
        }
        let wizard = sqlx::query_scalar("SELECT id FROM heroes WHERE slug = 'Wizard'")
            .fetch_one(&pool)
            .await
            .unwrap();

        let totals = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap()
            .totals;

        // Game a's 6 takedowns are of 8 enemy deaths. No enemy died in game b, so it
        // has no kill participation to average.
        assert_eq!(totals.kill_participation, Some(0.75));
        assert_eq!(totals.share_hero_damage, Some(0.375));
        assert_eq!(totals.share_xp, Some(0.25));
        assert_eq!(totals.share_healing, None);
        assert_eq!(totals.share_siege_damage, None);
    }

    async fn replay_id(pool: &SqlitePool, name: &str) -> i64 {
        sqlx::query_scalar("SELECT id FROM replays WHERE path = ?")
            .bind(format!("{name}.StormReplay"))
            .fetch_one(pool)
            .await
            .unwrap()
    }

    fn best(best: &Option<HeroBest>) -> Option<(i64, f64, &str)> {
        best.as_ref()
            .map(|best| (best.replay_id, best.value, best.map.as_str()))
    }

    #[tokio::test]
    async fn finds_the_owners_bests_on_a_hero() {
        let pool = pool().await;
        let wizard = insert_games(&pool).await;
        let a = replay_id(&pool, "a").await;
        let b = replay_id(&pool, "b").await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        let bests = &detail.bests;
        assert_eq!(best(&bests.hero_damage), Some((b, 3000.0, "cursed_hollow")));
        assert_eq!(best(&bests.takedowns), Some((a, 10.0, "braxis_holdout")));
        assert_eq!(best(&bests.siege_damage), None);
        assert_eq!(best(&bests.fastest_win), Some((a, 62.0, "braxis_holdout")));
        assert!(bests.win_streak.is_none());
    }

    #[tokio::test]
    async fn finds_the_owners_volume_and_deathless_bests() {
        let pool = pool().await;

        let mut a = hero_game("a", 300, Mode::QuickMatch, "braxis_holdout", "Wizard", true);
        a.replay_players[0].score = NewScore {
            deaths: Some(1),
            healing: Some(0),
            damage_taken: Some(40000),
            xp_contribution: Some(9000),
            ..Default::default()
        };
        let mut b = hero_game("b", 200, Mode::QuickMatch, "cursed_hollow", "Wizard", true);
        b.replay_players[0].score = NewScore {
            deaths: Some(0),
            healing: Some(0),
            damage_taken: Some(20000),
            xp_contribution: Some(12000),
            ..Default::default()
        };
        // A deathless loss is not a deathless win.
        let mut c = hero_game("c", 400, Mode::QuickMatch, "cursed_hollow", "Wizard", false);
        c.replay_players[0].score = NewScore {
            deaths: Some(0),
            healing: Some(0),
            ..Default::default()
        };

        for game in [a, b, c] {
            insert_bundle(&pool, game).await.unwrap();
        }
        let wizard = sqlx::query_scalar("SELECT id FROM heroes WHERE slug = 'Wizard'")
            .fetch_one(&pool)
            .await
            .unwrap();
        let a = replay_id(&pool, "a").await;
        let b = replay_id(&pool, "b").await;

        let bests = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap()
            .bests;
        assert_eq!(
            best(&bests.fewest_deaths_win),
            Some((b, 0.0, "cursed_hollow"))
        );
        assert_eq!(
            best(&bests.damage_taken),
            Some((a, 40000.0, "braxis_holdout"))
        );
        assert_eq!(best(&bests.xp), Some((b, 12000.0, "cursed_hollow")));
        assert_eq!(best(&bests.healing), None);
    }

    #[tokio::test]
    async fn finds_the_owners_bests_across_heroes() {
        let pool = seeded_pool().await;

        let mut a = hero_game("a", 100, Mode::QuickMatch, "braxis_holdout", "Wizard", true);
        a.replay_players[0].score = NewScore {
            siege_damage: Some(3000),
            hero_damage: Some(5000),
            // A stray heal off a healer is no healing best.
            healing: Some(9000),
            ..Default::default()
        };
        a.replay.duration = 900;
        let mut b = hero_game("b", 200, Mode::QuickMatch, "cursed_hollow", "Tyrande", true);
        b.replay_players[0].score = NewScore {
            siege_damage: Some(7000),
            hero_damage: Some(2000),
            healing: Some(4000),
            ..Default::default()
        };
        b.replay.duration = 600;
        // A shorter loss is no fastest win.
        let mut c = hero_game("c", 300, Mode::QuickMatch, "cursed_hollow", "Wizard", false);
        c.replay.duration = 300;

        for game in [a, b, c] {
            insert_bundle(&pool, game).await.unwrap();
        }
        let a = replay_id(&pool, "a").await;
        let b = replay_id(&pool, "b").await;

        let mut conn = pool.acquire().await.unwrap();
        let bests = profile_bests(&mut conn, ScoreScope::All).await.unwrap();
        let hero = |best: &Option<HeroBest>| best.as_ref().and_then(|best| best.hero.clone());

        assert_eq!(
            best(&bests.siege_damage),
            Some((b, 7000.0, "cursed_hollow"))
        );
        assert_eq!(hero(&bests.siege_damage).as_deref(), Some("Tyrande"));

        assert_eq!(
            best(&bests.hero_damage),
            Some((a, 5000.0, "braxis_holdout"))
        );
        assert_eq!(hero(&bests.hero_damage).as_deref(), Some("Li-Ming"));

        assert_eq!(best(&bests.healing), Some((b, 4000.0, "cursed_hollow")));
        assert_eq!(best(&bests.fastest_win), Some((b, 600.0, "cursed_hollow")));
        assert_eq!(bests.win_streak.map(|streak| streak.games), Some(2));
    }

    #[tokio::test]
    async fn keeps_the_bests_across_heroes_to_the_scopes_modes() {
        let pool = pool().await;
        let game = |name: &str, timestamp, mode, hero_damage, win| {
            let mut game = hero_game(name, timestamp, mode, "cursed_hollow", "Wizard", win);
            game.replay_players[0].score = NewScore {
                hero_damage: Some(hero_damage),
                ..Default::default()
            };
            game
        };

        for game in [
            game("draft", 100, Mode::StormLeague, 2000, true),
            game("quick", 200, Mode::QuickMatch, 5000, true),
            game("aram", 300, Mode::Aram, 9000, true),
            game("draft-again", 400, Mode::StormLeague, 1000, true),
        ] {
            insert_bundle(&pool, game).await.unwrap();
        }
        let draft = replay_id(&pool, "draft").await;
        let quick = replay_id(&pool, "quick").await;

        let mut conn = pool.acquire().await.unwrap();
        let all = profile_bests(&mut conn, ScoreScope::All).await.unwrap();
        let drafts = profile_bests(&mut conn, ScoreScope::Draft).await.unwrap();

        assert_eq!(
            best(&all.hero_damage),
            Some((quick, 5000.0, "cursed_hollow"))
        );
        assert_eq!(all.win_streak.map(|streak| streak.games), Some(3));

        assert_eq!(
            best(&drafts.hero_damage),
            Some((draft, 2000.0, "cursed_hollow"))
        );
        assert_eq!(drafts.win_streak.map(|streak| streak.games), Some(2));
    }

    #[tokio::test]
    async fn skips_the_deathless_win_on_cheap_death_heroes() {
        let pool = pool().await;

        let mut game = hero_game("a", 300, Mode::QuickMatch, "braxis_holdout", "Murky", true);
        game.replay_players[0].score = NewScore {
            deaths: Some(0),
            ..Default::default()
        };
        insert_bundle(&pool, game).await.unwrap();

        let murky = sqlx::query_scalar("SELECT id FROM heroes WHERE slug = 'Murky'")
            .fetch_one(&pool)
            .await
            .unwrap();

        let bests = hero_detail(&pool, murky, ScoreScope::All)
            .await
            .unwrap()
            .unwrap()
            .bests;
        assert!(bests.fewest_deaths_win.is_none());
    }

    #[tokio::test]
    async fn finds_the_best_game_line() {
        let pool = pool().await;
        let wizard = insert_games(&pool).await;
        let a = replay_id(&pool, "a").await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        let game = detail.best_game.unwrap();
        assert_eq!(game.replay_id, a);
        assert_eq!((game.map.as_str(), game.duration), ("braxis_holdout", 62));
        assert_eq!(game.owner_win, Some(true));
        assert_eq!(
            (game.kills, game.deaths, game.assists, game.hero_damage),
            (4, 2, 0, 1000)
        );
    }

    #[tokio::test]
    async fn finds_the_last_game_line() {
        let pool = pool().await;
        let wizard = insert_games(&pool).await;
        let mut e = hero_game("e", 500, Mode::QuickMatch, "cursed_hollow", "Wizard", false);
        e.replay_players[0].score = NewScore {
            kills: Some(1),
            deaths: Some(5),
            assists: Some(3),
            ..Default::default()
        };
        insert_bundle(&pool, e).await.unwrap();
        let e = replay_id(&pool, "e").await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        let game = detail.last_game.unwrap();
        assert_eq!(game.replay_id, e);
        assert_eq!(game.map, "cursed_hollow");
        assert_eq!(game.owner_win, Some(false));
        assert_eq!((game.kills, game.deaths, game.assists), (1, 5, 3));
        assert_ne!(detail.best_game.unwrap().replay_id, e);
    }

    async fn wizard_id(pool: &SqlitePool) -> i64 {
        sqlx::query_scalar("SELECT id FROM heroes WHERE slug = 'Wizard'")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn splits_games_by_length() {
        let pool = pool().await;
        let durations = [
            ("a", 899, true),
            ("b", 900, false),
            ("c", 1499, true),
            ("d", 1500, true),
        ];
        for (index, (name, duration, win)) in durations.into_iter().enumerate() {
            let mut game = hero_game(
                name,
                100 + index as i64,
                Mode::QuickMatch,
                "cursed_hollow",
                "Wizard",
                win,
            );
            game.replay.duration = duration;
            insert_bundle(&pool, game).await.unwrap();
        }
        let wizard = wizard_id(&pool).await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        let lengths: Vec<_> = detail
            .lengths
            .iter()
            .map(|l| (l.from, l.to, l.games, l.wins, l.losses))
            .collect();
        assert_eq!(
            lengths,
            [
                (0, Some(900), 1, 1, 0),
                (900, Some(1200), 1, 0, 1),
                (1200, Some(1500), 1, 1, 0),
                (1500, None, 1, 1, 0),
            ]
        );
    }

    fn with_player(game: &mut NewReplayBundle, toon: &str, team: i64, hero: &str) {
        game.players.push(Player {
            toon: toon.to_owned(),
            name: toon.to_owned(),
            account_level: None,
        });
        game.heroes.push(Hero {
            slug: hero.to_owned(),
            name: hero.to_owned(),
        });
        game.replay_players.push(NewReplayPlayer {
            toon: toon.to_owned(),
            slot: game.replay_players.len() as i64 + 1,
            team,
            hero_slug: hero.to_owned(),
            time_dead_secs: None,
            time_on_fire_secs: None,
            upvotes: 0,
            party: None,
            xp: None,
            score: NewScore::default(),
            talents: vec![],
            awards: vec![],
        });
    }

    #[test]
    fn finds_the_latest_longest_win_streak() {
        let at = |timestamp| DateTime::from_timestamp(timestamp, 0).unwrap();
        let results = [
            (Some(true), at(1)),
            (None, at(2)),
            (Some(true), at(3)),
            (Some(false), at(4)),
            (Some(true), at(5)),
            (Some(true), at(6)),
            (Some(false), at(7)),
        ];

        let streak = longest_streak(&results).unwrap();
        assert_eq!((streak.games, streak.ended), (2, at(6)));
        assert!(longest_streak(&results[..4]).is_some());
        assert!(longest_streak(&results[3..5]).is_none());
    }

    fn trend_rows(detail: &HeroDetail) -> Vec<(&str, i64, i64, i64, Option<f64>)> {
        detail
            .trend
            .iter()
            .map(|p| (p.day.as_str(), p.games, p.wins, p.losses, p.rate))
            .collect()
    }

    fn local_day(timestamp: i64) -> String {
        DateTime::from_timestamp(timestamp, 0)
            .unwrap()
            .with_timezone(&chrono::Local)
            .format("%Y-%m-%d")
            .to_string()
    }

    /// More than a day plus any DST shift, so games land on distinct local days.
    const DAY_APART: i64 = 100_000;

    #[tokio::test]
    async fn accumulates_the_rate_over_career_games() {
        let pool = pool().await;
        let start = 1_700_000_000;
        let loss = hero_game(
            "a",
            start,
            Mode::QuickMatch,
            "cursed_hollow",
            "Wizard",
            false,
        );
        insert_bundle(&pool, loss).await.unwrap();
        for n in 1..=10 {
            let win = hero_game(
                &format!("w{n}"),
                start + n * DAY_APART,
                Mode::QuickMatch,
                "cursed_hollow",
                "Wizard",
                true,
            );
            insert_bundle(&pool, win).await.unwrap();
        }
        let wizard = wizard_id(&pool).await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        let rows = trend_rows(&detail);
        assert_eq!(rows.len(), 11);
        assert_eq!(rows[0], (local_day(start).as_str(), 1, 0, 1, Some(0.0)));
        assert_eq!(rows[9].4, Some(9.0 / 10.0));
        assert_eq!(rows[10].4, Some(10.0 / 11.0));
    }

    #[tokio::test]
    async fn counts_undecided_games_without_rating_them() {
        let pool = pool().await;
        let start = 1_700_000_000;
        let win = hero_game(
            "a",
            start,
            Mode::QuickMatch,
            "cursed_hollow",
            "Wizard",
            true,
        );
        let mut undecided = hero_game(
            "b",
            start + 60,
            Mode::QuickMatch,
            "cursed_hollow",
            "Wizard",
            true,
        );
        undecided.replay.winner_team = None;
        let loss = hero_game(
            "c",
            start + 120,
            Mode::QuickMatch,
            "cursed_hollow",
            "Wizard",
            false,
        );
        let mut alone = hero_game(
            "d",
            start + DAY_APART,
            Mode::QuickMatch,
            "cursed_hollow",
            "Wizard",
            true,
        );
        alone.replay.winner_team = None;
        for game in [win, undecided, loss, alone] {
            insert_bundle(&pool, game).await.unwrap();
        }
        let wizard = wizard_id(&pool).await;

        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(
            trend_rows(&detail),
            [
                (local_day(start).as_str(), 3, 1, 1, Some(0.5)),
                (local_day(start + DAY_APART).as_str(), 1, 0, 0, None),
            ]
        );
    }

    #[tokio::test]
    async fn limits_the_trend_to_the_last_ninety_days() {
        let pool = pool().await;
        let start = 1_700_000_000;
        let late = start + 100 * 24 * 60 * 60;
        let loss = hero_game(
            "a",
            start,
            Mode::QuickMatch,
            "cursed_hollow",
            "Wizard",
            false,
        );
        let win = hero_game("b", late, Mode::QuickMatch, "cursed_hollow", "Wizard", true);
        insert_bundle(&pool, loss).await.unwrap();
        insert_bundle(&pool, win).await.unwrap();
        let wizard = wizard_id(&pool).await;

        // The old loss is before the cutoff, so it has no point, but it still
        // feeds the career rate.
        let detail = hero_detail(&pool, wizard, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(
            trend_rows(&detail),
            [(local_day(late).as_str(), 1, 1, 0, Some(0.5))]
        );
    }

    #[tokio::test]
    async fn returns_empty_stats_for_a_hero_without_games() {
        let pool = pool().await;
        let wizard = insert_games(&pool).await;
        let nova: i64 = sqlx::query_scalar(
            "INSERT INTO heroes (slug, name) VALUES ('Nova', 'Nova') RETURNING id",
        )
        .fetch_one(&pool)
        .await
        .unwrap();

        let detail = hero_detail(&pool, nova, ScoreScope::All)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(detail.totals.games, 0);
        assert_eq!(detail.totals.avg_kills, None);
        assert!(detail.maps.is_empty());
        assert!(detail.trend.is_empty());
        assert!(detail.bests.hero_damage.is_none() && detail.bests.fastest_win.is_none());
        assert!(detail.best_game.is_none() && detail.last_game.is_none());
        assert!(detail.lengths.iter().all(|length| length.games == 0));

        assert!(hero_detail(&pool, wizard + 100, ScoreScope::All)
            .await
            .unwrap()
            .is_none());
    }

    #[tokio::test]
    async fn keeps_a_hero_to_the_scopes_modes() {
        let pool = pool().await;
        let wizard = insert_games(&pool).await;
        let aram = hero_game("aram", 500, Mode::Aram, "braxis_holdout", "Wizard", true);
        insert_bundle(&pool, aram).await.unwrap();

        let pool = &pool;
        let games = |scope| async move {
            let detail = hero_detail(pool, wizard, scope).await.unwrap().unwrap();
            let maps: Vec<_> = detail
                .maps
                .iter()
                .map(|m| (m.id.clone(), m.games))
                .collect();
            (detail.totals.games, maps)
        };

        assert_eq!(
            games(ScoreScope::All).await,
            (
                3,
                vec![
                    ("cursed_hollow".to_owned(), 2),
                    ("braxis_holdout".to_owned(), 1)
                ]
            )
        );
        assert_eq!(
            games(ScoreScope::Draft).await,
            (1, vec![("braxis_holdout".to_owned(), 1)])
        );
        assert_eq!(
            games(ScoreScope::QuickMatch).await,
            (2, vec![("cursed_hollow".to_owned(), 2)])
        );
    }

    #[tokio::test]
    async fn kill_participation_matches_the_rating() {
        let pool = seeded_pool().await;
        let game = GameBuilder::new("a").build();
        let owner = game
            .replay_players
            .iter()
            .find(|p| p.toon == "owner")
            .unwrap();
        let takedowns = owner.score.takedowns.unwrap();
        let enemy_deaths: i64 = game
            .replay_players
            .iter()
            .filter(|p| p.team != owner.team)
            .filter_map(|p| p.score.deaths)
            .sum();
        insert_bundle(&pool, game).await.unwrap();

        let mut conn = pool.acquire().await.unwrap();
        let totals = totals(&mut conn, Scope::career()).await.unwrap();

        assert_eq!(
            totals.kill_participation,
            crate::rating::kill_participation(takedowns, enemy_deaths)
        );
    }
}
