use hots_replay_parser::summary::LOOPS_PER_SECOND;
use sqlx::types::Json;
use sqlx::{FromRow, SqlitePool};

use crate::db::stats::{PLAYER_GAME_COLUMNS, PLAYER_GAME_JOINS};
use crate::match_shape;
use crate::rating::{kill_participation, PlayerGame};
use crate::role_performances;
use crate::timeline;
use crate::types::replay::{AwardInfo, ReplayDetail, ReplayPlayerDetail, TalentPick, TeamSummary};
use crate::types::timeline::{RawEvent, Timeline, XpBreakdown};

#[derive(FromRow)]
struct PlayerTalentRow {
    player_id: i64,
    #[sqlx(flatten)]
    talent: TalentPick,
}

#[derive(FromRow)]
struct PlayerAwardRow {
    player_id: i64,
    #[sqlx(flatten)]
    award: AwardInfo,
}

#[derive(FromRow)]
struct TeamXpRow {
    team: i64,
    xp: Json<XpBreakdown>,
}

/// Returns the full detail of a replay, or `None` if it doesn't exist.
///
/// Event times are in seconds relative to the gates opening. Everything is read
/// from the same snapshot, so a replay replaced meanwhile can't come back half-read.
///
/// A replay played before `events_cutoff` comes back flagged as expired, without its
/// timeline and levels, even if the purge hasn't deleted its events yet.
pub async fn get_detail(
    pool: &SqlitePool,
    id: i64,
    events_cutoff: i64,
) -> sqlx::Result<Option<ReplayDetail>> {
    let mut tx = pool.begin().await?;
    let Some(mut detail) = sqlx::query_as::<_, ReplayDetail>(
        "SELECT r.id, r.hash, r.path, r.ingest_date, r.timestamp, r.mode, r.map, r.owner_hero_id,
             COALESCE(m.name, r.map) AS map_name, m.loading_screen AS map_loading_screen,
             r.owner_player_id, r.owner_slot, r.owner_team, r.owner_win, r.duration, r.is_new,
             h.name AS hero_name, h.role AS hero_role, h.portrait AS hero_portrait
         FROM replays_view r
         JOIN heroes h ON h.id = r.owner_hero_id
         LEFT JOIN maps m ON m.id = r.map
         WHERE r.id = ?",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    else {
        return Ok(None);
    };

    detail.players = sqlx::query_as::<_, ReplayPlayerDetail>(
        "SELECT rp.player_id, p.name, rp.slot, rp.team, rp.hero_id, h.slug AS hero_slug,
             h.name AS hero_name, h.role AS hero_role, h.portrait AS hero_portrait,
             rp.kills AS kills,
             rp.assists AS assists,
             rp.deaths AS deaths,
             rp.takedowns AS takedowns,
             rp.hero_damage AS hero_damage,
             rp.siege_damage AS siege_damage,
             rp.healing AS healing,
             rp.self_healing AS self_healing,
             rp.damage_taken AS damage_taken,
             rp.teamfight_damage_taken AS teamfight_damage_taken,
             rp.xp_contribution AS xp,
             CASE WHEN rp.time_stunning IS NULL
                     AND rp.time_rooting IS NULL
                     AND rp.time_silencing IS NULL
                 THEN NULL
                 ELSE COALESCE(rp.time_stunning, 0)
                     + COALESCE(rp.time_rooting, 0)
                     + COALESCE(rp.time_silencing, 0)
             END AS hard_cc,
             rp.protection AS protection,
             rp.time_dead_secs AS time_dead,
             rp.time_on_fire_secs AS time_on_fire, rp.upvotes, rp.party
         FROM games_players rp
         JOIN players p ON p.id = rp.player_id
         JOIN heroes h ON h.id = rp.hero_id
         WHERE rp.game_id = (SELECT game_id FROM replays WHERE id = ?)
         ORDER BY rp.slot",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    let talents = sqlx::query_as::<_, PlayerTalentRow>(
        "SELECT rpt.player_id, rpt.tier, rpt.talent_id, t.slug, rpt.gameloop, t.sort,
             t.name, t.description, t.icon
         FROM games_players_talents rpt
         JOIN talents t ON t.id = rpt.talent_id
         WHERE rpt.game_id = (SELECT game_id FROM replays WHERE id = ?)
         ORDER BY rpt.tier",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    let awards = sqlx::query_as::<_, PlayerAwardRow>(
        "SELECT rpa.player_id, rpa.award, a.name, a.description, a.icon
         FROM games_players_awards rpa
         LEFT JOIN awards a ON a.id = rpa.award
         WHERE rpa.game_id = (SELECT game_id FROM replays WHERE id = ?)
         ORDER BY rpa.award = 'mvp' DESC, rpa.award",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    let team_xp = sqlx::query_as::<_, TeamXpRow>(
        "SELECT team, json(xp) AS xp
         FROM games_teams
         WHERE game_id = (SELECT game_id FROM replays WHERE id = ?)",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    let game_players = sqlx::QueryBuilder::new(format!(
        "SELECT {PLAYER_GAME_COLUMNS}, gp.player_id = r.owner_player_id AS is_owner
         {PLAYER_GAME_JOINS}
         JOIN replays r ON r.game_id = g.id
         WHERE r.id = "
    ))
    .push_bind(id)
    .push(" ORDER BY gp.slot")
    .build_query_as::<PlayerGame>()
    .fetch_all(&mut *tx)
    .await?;

    detail.events_expired = detail.replay.timestamp.timestamp() < events_cutoff;
    if !detail.events_expired {
        let events = fetch_event_rows(&mut tx, id).await?;
        detail.timeline = timeline::build(events, detail.replay.duration as f64);
        detail.flow = winner(&detail).and_then(|winner| {
            timeline::flow::read(&detail.timeline, winner, detail.replay.duration as f64)
        });
    }
    tx.commit().await?;

    for row in talents {
        if let Some(player) = detail
            .players
            .iter_mut()
            .find(|p| p.player_id == row.player_id)
        {
            player.talents.push(row.talent);
        }
    }
    for row in awards {
        if let Some(player) = detail
            .players
            .iter_mut()
            .find(|p| p.player_id == row.player_id)
        {
            player.awards.push(row.award);
        }
    }

    let mut xp: [Option<XpBreakdown>; 2] = Default::default();
    for row in team_xp {
        if let Some(slot) = usize::try_from(row.team)
            .ok()
            .and_then(|team| xp.get_mut(team))
        {
            *slot = Some(row.xp.0);
        }
    }

    detail.teams = team_summaries(&detail.players, &detail.timeline, xp);
    detail.kill_log =
        timeline::kill_log::build(&detail.timeline, &detail.players, detail.replay.owner_slot);
    detail.owner_kill_participation = owner_kill_participation(&detail);
    detail.role_performances =
        role_performances::compare(&detail.players, detail.replay.owner_team, detail.hero_role);
    detail.match_shape = match_shape::compute(&game_players);

    Ok(Some(detail))
}

/// Reads a replay's event rows, timed in seconds since the gates opened.
pub(crate) async fn fetch_event_rows(
    tx: &mut sqlx::SqliteConnection,
    id: i64,
) -> sqlx::Result<Vec<RawEvent>> {
    sqlx::query_as::<_, RawEvent>(
        "SELECT k.name AS kind, CAST(e.gameloop - r.gates_open_loop AS REAL) / ? AS time,
             e.team, json(e.data) AS data
         FROM replays_view r
         JOIN events e ON e.game_id = r.game_id
         JOIN event_kinds k ON k.id = e.kind_id
         WHERE r.id = ?
         ORDER BY e.gameloop, e.id",
    )
    .bind(LOOPS_PER_SECOND)
    .bind(id)
    .fetch_all(tx)
    .await
}

fn team_summaries(
    players: &[ReplayPlayerDetail],
    timeline: &Timeline,
    mut xp: [Option<XpBreakdown>; 2],
) -> [TeamSummary; 2] {
    let sum = |team: i64, pick: fn(&ReplayPlayerDetail) -> Option<i64>| -> i64 {
        players
            .iter()
            .filter(|p| p.team == team)
            .filter_map(pick)
            .sum()
    };
    [0, 1].map(|team| {
        let index = usize::try_from(team).unwrap_or_default();
        let kills = sum(team, |p| p.kills);
        TeamSummary {
            kills,
            assists: sum(team, |p| p.assists),
            deaths: sum(team, |p| p.deaths),
            ai_kills: (sum(1 - team, |p| p.deaths) - kills).max(0),
            level: timeline
                .levels
                .get(index)
                .and_then(|curve| curve.last())
                .map(|&(_, level)| level),
            xp: xp[index].take(),
        }
    })
}

fn winner(detail: &ReplayDetail) -> Option<u8> {
    let owner_team = u8::try_from(detail.replay.owner_team).ok()?;
    let owner_win = detail.replay.owner_win?;
    Some(if owner_win {
        owner_team
    } else {
        1 - owner_team
    })
}

fn owner_kill_participation(detail: &ReplayDetail) -> Option<f64> {
    let owner = detail
        .players
        .iter()
        .find(|p| p.slot == detail.replay.owner_slot)?;
    let enemy_deaths = detail.teams.get(usize::from(owner.team == 0))?.deaths;
    kill_participation(owner.takedowns?, enemy_deaths)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::replays::test_utils::*;
    use crate::db::replays::{get_list_row, InsertOutcome};
    use crate::db::test_utils::pool;
    use crate::types::player::Player;
    use crate::types::replay::{NewReplayPlayer, NewScore};

    #[tokio::test]
    async fn detail_joins_the_map_and_player_stats() {
        let pool = pool().await;
        sqlx::query("INSERT INTO maps (id, name, loading_screen) VALUES ('cursed_hollow', 'Cursed Hollow', 'ch.webp')")
            .execute(&pool)
            .await
            .unwrap();
        let mut known = bundle("a", 1000);
        known.replay_players[0].score = NewScore {
            kills: Some(7),
            hero_damage: Some(70100),
            damage_taken: Some(52300),
            self_healing: Some(8400),
            ..Default::default()
        };
        known.replay_players[0].upvotes = 3;
        known.replay_players[0].party = Some(2);
        known.replay_players[0].slot = 7;
        known.replay_players[0].team = 1;
        let InsertOutcome::Inserted(known) = insert_bundle(&pool, known).await.unwrap() else {
            panic!("the replay should be inserted");
        };
        let mut unknown = bundle("b", 1000);
        unknown.replay.game_key = hex("other");
        unknown.replay.map = "New Map".to_owned();
        let InsertOutcome::Inserted(unknown) = insert_bundle(&pool, unknown).await.unwrap() else {
            panic!("the replay should be inserted");
        };

        let detail = get_detail(&pool, known, 0).await.unwrap().unwrap();
        assert_eq!(detail.replay.map_name, "Cursed Hollow");
        assert_eq!(detail.replay.map_loading_screen.as_deref(), Some("ch.webp"));
        assert_eq!(detail.replay.owner_slot, 7);
        assert_eq!(detail.replay.owner_team, 1);
        assert_eq!(detail.players[0].kills, Some(7));
        assert_eq!(detail.players[0].hero_damage, Some(70100));
        assert_eq!(detail.players[0].healing, None);
        assert_eq!(detail.players[0].damage_taken, Some(52300));
        assert_eq!(detail.players[0].self_healing, Some(8400));
        assert_eq!(detail.players[0].upvotes, 3);
        assert_eq!(detail.players[0].party, Some(2));

        let row = get_list_row(&pool, unknown).await.unwrap().unwrap();
        assert_eq!(row.replay.map_name, "New Map");
        assert_eq!(row.replay.map_loading_screen, None);
        assert_eq!(row.replay.owner_slot, 1);
        assert_eq!(row.replay.owner_team, 0);
        assert_eq!(row.players[0].hero_name, "Li-Ming");
        assert_eq!(row.players[0].hero_portrait, None);
    }

    #[tokio::test]
    async fn detail_sums_teams_and_owner_kill_participation() {
        let pool = pool().await;
        let mut game = bundle("a", 1000);
        game.replay_players[0].score = NewScore {
            kills: Some(2),
            assists: Some(1),
            takedowns: Some(3),
            ..Default::default()
        };
        game.players.push(Player {
            toon: "enemy".to_owned(),
            name: "Enemy".to_owned(),
            account_level: None,
        });
        game.replay_players.push(NewReplayPlayer {
            toon: "enemy".to_owned(),
            slot: 6,
            team: 1,
            hero_slug: "Wizard".to_owned(),
            time_dead_secs: None,
            time_on_fire_secs: None,
            upvotes: 0,
            party: None,
            xp: None,
            score: NewScore {
                kills: Some(1),
                deaths: Some(4),
                ..Default::default()
            },
            talents: vec![],
            awards: vec![],
        });
        let InsertOutcome::Inserted(id) = insert_bundle(&pool, game).await.unwrap() else {
            panic!("the replay should be inserted");
        };

        let detail = get_detail(&pool, id, 0).await.unwrap().unwrap();
        let [ally, enemy] = &detail.teams;
        assert_eq!(
            (ally.kills, ally.assists, ally.deaths, ally.ai_kills),
            (2, 1, 0, 2)
        );
        assert_eq!((enemy.kills, enemy.deaths, enemy.ai_kills), (1, 4, 0));
        assert_eq!(ally.level, Some(1));
        assert_eq!(detail.owner_kill_participation, Some(0.75));
    }

    #[tokio::test]
    async fn detail_flags_expired_replays() {
        let pool = pool().await;
        let InsertOutcome::Inserted(id) = insert_bundle(&pool, game_with_events("old", 100))
            .await
            .unwrap()
        else {
            panic!("the replay should be inserted");
        };

        let kept = get_detail(&pool, id, 0).await.unwrap().unwrap();
        assert!(!kept.events_expired);
        assert_eq!(kept.timeline.deaths.len(), 1);

        let expired = get_detail(&pool, id, 200).await.unwrap().unwrap();
        assert!(expired.events_expired);
        assert!(expired.timeline.deaths.is_empty());
        assert_eq!(expired.teams[0].level, None);
    }

    #[tokio::test]
    async fn detail_reads_each_teams_xp_even_once_expired() {
        let pool = pool().await;
        let mut game = game_with_events("xp", 100);
        game.replay_players[0].xp =
            Some(serde_json::json!({ "hero": 38100.0, "trickle": 24000.0 }));
        game.players.push(Player {
            toon: "enemy".to_owned(),
            name: "Enemy".to_owned(),
            account_level: None,
        });
        game.replay_players.push(NewReplayPlayer {
            toon: "enemy".to_owned(),
            slot: 6,
            team: 1,
            hero_slug: "Wizard".to_owned(),
            time_dead_secs: None,
            time_on_fire_secs: None,
            upvotes: 0,
            party: None,
            xp: Some(serde_json::json!({ "hero": 41700.0, "minion": 7600.0 })),
            score: NewScore::default(),
            talents: vec![],
            awards: vec![],
        });
        let InsertOutcome::Inserted(id) = insert_bundle(&pool, game).await.unwrap() else {
            panic!("the replay should be inserted");
        };

        let detail = get_detail(&pool, id, 200).await.unwrap().unwrap();
        assert!(detail.events_expired);

        let [ally, enemy] = detail.teams.map(|team| team.xp.unwrap());
        assert_eq!(
            (ally.hero, ally.trickle, ally.minion),
            (38100.0, 24000.0, 0.0)
        );
        assert_eq!((enemy.hero, enemy.minion), (41700.0, 7600.0));
    }
}
