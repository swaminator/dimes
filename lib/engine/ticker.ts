/**
 * The Ticker (RULEBOOK §6). Prices are a pure function of time, so nothing
 * updates them in the database: we only record fills. Settlement replays every
 * price tick since the last one processed, in order.
 */

import { shuffle } from "./pool";

/** Price ticks from opening price (tick 0) to $1 (tick 60): every minute on the default 60-minute Ticker. */
export const TICKS = 60;
export const ROSTER_SIZE = 5;

export type Schedule = { revealAt: Date; tickerStartAt: Date; tickerEndAt: Date; lockAt: Date };
export type Phase = "upcoming" | "scouting" | "ticker" | "scramble" | "locked";

export function phaseAt(now: Date, s: Schedule): Phase {
  if (now < s.revealAt) return "upcoming";
  if (now < s.tickerStartAt) return "scouting";
  if (now < s.tickerEndAt) return "ticker";
  if (now < s.lockAt) return "scramble";
  return "locked";
}

/** The current tick: -1 before the Ticker starts, TICKS once prices hit $1. */
export function tickAt(now: Date, s: Schedule): number {
  const start = s.tickerStartAt.getTime();
  if (now.getTime() < start) return -1;
  const length = (s.tickerEndAt.getTime() - start) / TICKS;
  return Math.min(TICKS, Math.floor((now.getTime() - start) / length));
}

/** When tick `k` begins. */
export function tickTime(k: number, s: Schedule): Date {
  const start = s.tickerStartAt.getTime();
  return new Date(start + ((s.tickerEndAt.getTime() - start) / TICKS) * k);
}

/** Exponential fall from the opening price to $1 in whole dollars: expensive players drop fastest. */
export function priceAt(openPrice: number, tick: number): number {
  if (tick < 0) return openPrice;
  if (tick >= TICKS) return 1;
  return Math.max(1, Math.round(openPrice * Math.pow(1 / openPrice, tick / TICKS)));
}

// ── Settlement ───────────────────────────────────────────────────────────

export type TeamState = {
  teamId: string;
  budget: number;
  spent: number;
  rosterCount: number;
};

export type PoolState = { playerId: number; openPrice: number; claimedBy: string | null };

export type Order = { id: string; teamId: string; playerId: number; maxPrice: number; createdAt: Date };

export type Fill = { orderId: string | null; teamId: string; playerId: number; price: number; tick: number };

/** Can this team afford `price` and still keep $1 for every other empty slot (fill rule 1)? */
export function canAfford(team: TeamState, price: number): boolean {
  const emptyAfter = ROSTER_SIZE - team.rosterCount - 1;
  return team.rosterCount < ROSTER_SIZE && team.budget - team.spent - price >= emptyAfter;
}

/**
 * Process ticks fromTick+1 … toTick. Within a tick, orders go highest max price
 * first, then by draft priority, then oldest first (fill rules 2–4). An order the
 * team can't afford yet stays open for a cheaper tick. Mutates nothing; returns fills.
 */
export function settle({
  fromTick,
  toTick,
  pool,
  orders,
  teams,
  priority,
}: {
  fromTick: number;
  toTick: number;
  pool: PoolState[];
  orders: Order[];
  teams: TeamState[];
  priority: string[];
}): { fills: Fill[]; teams: TeamState[] } {
  const claimed = new Map(pool.map((p) => [p.playerId, p.claimedBy]));
  const openPrice = new Map(pool.map((p) => [p.playerId, p.openPrice]));
  const teamById = new Map(teams.map((t) => [t.teamId, { ...t }]));
  const rank = new Map(priority.map((id, i) => [id, i]));
  const filledOrders = new Set<string>();
  const fills: Fill[] = [];

  const sorted = [...orders].sort(
    (a, b) =>
      b.maxPrice - a.maxPrice ||
      (rank.get(a.teamId) ?? Infinity) - (rank.get(b.teamId) ?? Infinity) ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );

  for (let tick = Math.max(0, fromTick + 1); tick <= toTick; tick++) {
    for (const order of sorted) {
      if (filledOrders.has(order.id) || claimed.get(order.playerId)) continue;
      const open = openPrice.get(order.playerId);
      const team = teamById.get(order.teamId);
      if (open == null || !team) continue;
      const price = priceAt(open, tick);
      if (price > order.maxPrice || !canAfford(team, price)) continue;

      claimed.set(order.playerId, team.teamId);
      team.spent += price;
      team.rosterCount += 1;
      filledOrders.add(order.id);
      fills.push({ orderId: order.id, teamId: team.teamId, playerId: order.playerId, price, tick });
    }
  }
  return { fills, teams: [...teamById.values()] };
}

/** Empty slots filled at random from unclaimed players at $1 when rosters lock. */
export function autofill(
  teams: TeamState[],
  unclaimed: number[],
  rng: () => number = Math.random,
): { teamId: string; playerId: number }[] {
  const available = shuffle(unclaimed, rng);
  const picks: { teamId: string; playerId: number }[] = [];
  for (const team of teams) {
    for (let slot = team.rosterCount; slot < ROSTER_SIZE && available.length > 0; slot++) {
      picks.push({ teamId: team.teamId, playerId: available.pop()! });
    }
  }
  return picks;
}
