/**
 * Weekly scoring (RULEBOOK §3–4). Pure functions: no database, no clock.
 *
 * A week's flow: countGames (3-game cap, Captain ×2) → teamLine (7 stat values)
 * → matchup (stat-by-stat winners and tiebreakers).
 */

import { type CategoryDef, type StatDef, type StatFormula, fieldsOf, isRateStat } from "./categories";

/** Each player's first 3 games of the week count (RULEBOOK §3.1). */
export const GAME_CAP = 3;
/** A team needs this many minutes for its rate stats to count (RULEBOOK §3.3). */
export const MIN_RATE_MINUTES = 150;

/** One player's stats for one game day, as stored in player_games. */
export type GameLine = {
  playerId: number;
  /** YYYY-MM-DD */
  gameDate: string;
  minutes: number;
  /** Raw counts keyed by field name; null means NBA.com hasn't published it yet. */
  stats: Record<string, number | null>;
};

export type Lineup = { playerIds: number[]; captainId?: number | null };

/** A game that counts this week, with weight 2 for the Captain's games. */
export type CountedGame = GameLine & { weight: number };

export type StatResult =
  | { status: "ok"; value: number }
  /** Waiting on NBA.com data for at least one counted game. */
  | { status: "pending"; value: null }
  /** The team automatically loses this stat. */
  | { status: "forfeit"; value: null; reason: "min_minutes" | "no_attempts" };

export type TeamLine = {
  games: CountedGame[];
  /** Minutes across counted games, Captain counted twice. */
  minutes: number;
  /** Points across counted games, Captain counted twice (the tiebreaker). */
  points: number;
  stats: Record<string, StatResult>;
};

/** Apply the 3-game cap and Captain doubling to a team's games for one week. */
export function countGames(weekGames: GameLine[], lineup: Lineup): CountedGame[] {
  const players = new Set(lineup.playerIds);
  const byPlayer = new Map<number, GameLine[]>();
  for (const game of weekGames) {
    if (!players.has(game.playerId)) continue;
    byPlayer.set(game.playerId, [...(byPlayer.get(game.playerId) ?? []), game]);
  }

  const counted: CountedGame[] = [];
  for (const [playerId, games] of byPlayer) {
    const weight = playerId === lineup.captainId ? 2 : 1;
    const firstThree = [...games].sort((a, b) => a.gameDate.localeCompare(b.gameDate)).slice(0, GAME_CAP);
    counted.push(...firstThree.map((game) => ({ ...game, weight })));
  }
  return counted;
}

/**
 * A team's 7 stat values for a category. `minRateMinutes` defaults to the
 * rulebook's 150; scouting a single player passes 0.
 */
export function teamLine(
  counted: CountedGame[],
  category: CategoryDef,
  { minRateMinutes = MIN_RATE_MINUTES }: { minRateMinutes?: number } = {},
): TeamLine {
  const minutes = sum(counted, (g) => g.minutes);
  const points = sum(counted, (g) => g.stats.pts ?? 0);
  const stats: Record<string, StatResult> = {};
  for (const stat of category.stats) {
    stats[stat.key] = statValue(counted, stat, minutes, minRateMinutes);
  }
  return { games: counted, minutes, points, stats };
}

function statValue(counted: CountedGame[], stat: StatDef, minutes: number, minRateMinutes: number): StatResult {
  const fields = fieldsOf(stat.formula);
  if (counted.some((g) => fields.some((f) => f !== "min" && g.stats[f] == null))) {
    return { status: "pending", value: null };
  }
  if (isRateStat(stat) && (minutes < minRateMinutes || minutes === 0)) {
    return { status: "forfeit", value: null, reason: "min_minutes" };
  }
  return compute(counted, stat.formula, minutes);
}

function compute(counted: CountedGame[], formula: StatFormula, minutes: number): StatResult {
  switch (formula.kind) {
    case "total":
      return ok(sum(counted, (g) => field(g, formula.field)));
    case "per36":
      return ok((sum(counted, (g) => field(g, formula.field)) / minutes) * 36);
    case "weighted":
      return ok(sum(counted, (g) => field(g, formula.field) * g.minutes) / minutes);
    case "ratio": {
      const numerator = sum(counted, (g) => terms(g, formula.numerator));
      const denominator = sum(counted, (g) => terms(g, formula.denominator));
      if (denominator === 0) {
        if (formula.zeroDenominator === "infinite") return ok(numerator > 0 ? Infinity : 0);
        return { status: "forfeit", value: null, reason: "no_attempts" };
      }
      return ok((numerator / denominator) * (formula.scale ?? 1));
    }
  }
}

/** "min" is the minutes column; everything else lives in stats. */
function field(game: GameLine, name: string): number {
  return name === "min" ? game.minutes : (game.stats[name] ?? 0);
}

function terms(game: GameLine, list: { field: string; weight?: number }[]): number {
  return list.reduce((total, t) => total + field(game, t.field) * (t.weight ?? 1), 0);
}

/** Σ value(game) × the game's weight (Captain games count twice). */
function sum(counted: CountedGame[], value: (g: CountedGame) => number): number {
  return counted.reduce((total, g) => total + value(g) * g.weight, 0);
}

function ok(value: number): StatResult {
  return { status: "ok", value };
}

// ── Matchups ─────────────────────────────────────────────────────────────

export type Side = "a" | "b";

export type StatOutcome = {
  stat: StatDef;
  a: StatResult;
  b: StatResult;
  /** null: tied, or pending */
  winner: Side | null;
  pending: boolean;
};

export type MatchupResult = {
  outcomes: StatOutcome[];
  wonA: number;
  wonB: number;
  /** null only when everything, including seeds, is level. */
  winner: Side | null;
  decidedBy: "stats" | "points" | "seed" | null;
  /** True while any stat waits on NBA.com data: the result can still change. */
  provisional: boolean;
};

/**
 * Head-to-head (RULEBOOK §4): more stats wins; then total points; then the
 * higher seed (seed 1 is highest). Ties on a stat go to nobody.
 */
export function matchup(
  a: TeamLine,
  b: TeamLine,
  category: CategoryDef,
  seeds: { a?: number; b?: number } = {},
): MatchupResult {
  const outcomes = category.stats.map((stat) => compareStat(stat, a.stats[stat.key], b.stats[stat.key]));
  const wonA = outcomes.filter((o) => o.winner === "a").length;
  const wonB = outcomes.filter((o) => o.winner === "b").length;
  const provisional = outcomes.some((o) => o.pending);

  let winner: Side | null = null;
  let decidedBy: MatchupResult["decidedBy"] = null;
  if (wonA !== wonB) {
    [winner, decidedBy] = [wonA > wonB ? "a" : "b", "stats"];
  } else if (!same(a.points, b.points)) {
    [winner, decidedBy] = [a.points > b.points ? "a" : "b", "points"];
  } else if (seeds.a != null && seeds.b != null && seeds.a !== seeds.b) {
    [winner, decidedBy] = [seeds.a < seeds.b ? "a" : "b", "seed"];
  }

  return { outcomes, wonA, wonB, winner, decidedBy, provisional };
}

function compareStat(stat: StatDef, a: StatResult, b: StatResult): StatOutcome {
  const base = { stat, a, b };
  if (a.status === "pending" || b.status === "pending") return { ...base, winner: null, pending: true };
  if (a.status === "forfeit" && b.status === "forfeit") return { ...base, winner: null, pending: false };
  if (a.status === "forfeit") return { ...base, winner: "b", pending: false };
  if (b.status === "forfeit") return { ...base, winner: "a", pending: false };
  if (same(a.value, b.value)) return { ...base, winner: null, pending: false };
  const aBetter = stat.lowerIsBetter ? a.value < b.value : a.value > b.value;
  return { ...base, winner: aBetter ? "a" : "b", pending: false };
}

/** Equal after rounding away floating-point noise (Infinity equals Infinity). */
function same(x: number, y: number) {
  return x === y || Math.abs(x - y) < 1e-9;
}
