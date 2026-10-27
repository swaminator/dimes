/**
 * Scouting: how each player did last week in every category, as a 0–100 grade
 * (their percentile among everyone who played enough). Pure; no database.
 */

import { CATEGORIES, type CategoryKey } from "./categories";
import { countGames, type GameLine, teamLine } from "./scoring";

/** Players need this many (capped) minutes in the week to set the curve. */
export const SCOUTING_MIN_MINUTES = 30;

/** JSON can't store Infinity (e.g. assists with no turnovers), so scouting stores this instead. */
export const INFINITE_STAT = 999;

export type PlayerScouting = {
  grades: Record<CategoryKey, number>;
  /** Raw stat values per category (null: no attempts or no data). */
  stats: Record<CategoryKey, Record<string, number | null>>;
  games: number;
  minutes: number;
  points: number;
};

/** Grade every player with a game in `weekGames` (one Monday–Sunday week). */
export function scoutWeek(weekGames: GameLine[]): Map<number, PlayerScouting> {
  const byPlayer = new Map<number, GameLine[]>();
  for (const game of weekGames) {
    byPlayer.set(game.playerId, [...(byPlayer.get(game.playerId) ?? []), game]);
  }

  // Each player's own line in every category, with the same 3-game cap as real scoring.
  const lines = new Map(
    [...byPlayer].map(([playerId, games]) => {
      const counted = countGames(games, { playerIds: [playerId] });
      const perCategory = Object.fromEntries(
        CATEGORIES.map((c) => [c.key, teamLine(counted, c, { minRateMinutes: 0 })]),
      ) as Record<CategoryKey, ReturnType<typeof teamLine>>;
      return [playerId, { counted, perCategory }];
    }),
  );

  const eligible = [...lines].filter(([, l]) => l.perCategory.box_score.minutes >= SCOUTING_MIN_MINUTES);

  // Sorted values per stat among eligible players, oriented so higher is better.
  const curves = new Map<string, number[]>();
  for (const category of CATEGORIES) {
    for (const stat of category.stats) {
      const values = eligible
        .map(([, l]) => l.perCategory[category.key].stats[stat.key])
        .filter((r) => r.status === "ok")
        .map((r) => oriented(r.value!, stat.lowerIsBetter));
      curves.set(`${category.key}.${stat.key}`, values.sort((a, b) => a - b));
    }
  }

  const result = new Map<number, PlayerScouting>();
  for (const [playerId, { counted, perCategory }] of lines) {
    const grades = {} as Record<CategoryKey, number>;
    const stats = {} as Record<CategoryKey, Record<string, number | null>>;
    for (const category of CATEGORIES) {
      const line = perCategory[category.key];
      const percentiles = category.stats.map((stat) => {
        const r = line.stats[stat.key];
        if (r.status !== "ok") return 0; // no attempts or no data counts as the bottom
        return percentile(curves.get(`${category.key}.${stat.key}`)!, oriented(r.value, stat.lowerIsBetter));
      });
      grades[category.key] = Math.round((100 * percentiles.reduce((a, b) => a + b, 0)) / percentiles.length);
      stats[category.key] = Object.fromEntries(
        category.stats.map((stat) => {
          const r = line.stats[stat.key];
          return [stat.key, r.status !== "ok" ? null : Number.isFinite(r.value) ? r.value : INFINITE_STAT];
        }),
      );
    }
    const box = perCategory.box_score;
    result.set(playerId, { grades, stats, games: counted.length, minutes: box.minutes, points: box.points });
  }
  return result;
}

function oriented(value: number, lowerIsBetter?: boolean) {
  return lowerIsBetter ? -value : value;
}

/** Share of `sorted` below `value`, counting ties as half (0–1). */
function percentile(sorted: number[], value: number): number {
  if (sorted.length === 0) return 0;
  let below = 0;
  let equal = 0;
  for (const v of sorted) {
    if (v < value) below++;
    else if (v === value) equal++;
  }
  return (below + equal / 2) / sorted.length;
}
