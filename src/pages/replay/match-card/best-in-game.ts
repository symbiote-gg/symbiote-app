import type { ReplayPlayerDetail } from "@/api/replays";
import type { FormAxis, ShapeAxisRow } from "@/api/stats";

// A share of the lobby's total only reads for numbers that add up across players.
const SUMMABLE: FormAxis[] = ["heroDamage", "siegeDamage", "healing", "xp"];

const MAX_LINES = 2;

export type BestLine = {
    axis: FormAxis;
    /** From 0 to 1, the owner's part of the lobby's total. */
    share: number;
};

/** The summable stats the owner topped the lobby on, biggest share first. */
export function bestInGame(
    shape: ShapeAxisRow[],
    players: ReplayPlayerDetail[],
    ownerId: number,
): BestLine[] {
    const teams = new Map(players.map((p) => [p.playerId, p.team]));
    const ownerTeam = teams.get(ownerId);

    return shape
        .flatMap(({ axis, figure }) => {
            if (!SUMMABLE.includes(axis) || !figure || figure.place !== 1) {
                return [];
            }

            const total = figure.lobby.reduce((sum, e) => sum + e.value, 0);
            if (total <= 0) return [];

            // A number the whole team shares, like XP on some replays, is no one's best.
            const allies = figure.lobby.filter(
                (e) => teams.get(e.playerId) === ownerTeam,
            );
            if (
                allies.length > 1 &&
                allies.every((e) => e.value === figure.value)
            ) {
                return [];
            }

            return [{ axis, share: figure.value / total }];
        })
        .sort((a, b) => b.share - a.share)
        .slice(0, MAX_LINES);
}
