import { describe, expect, it } from "vitest";
import { buildPool, seededRng } from "./pool";
import {
  autofill,
  canAfford,
  type Order,
  phaseAt,
  type PoolState,
  priceAt,
  settle,
  type TeamState,
  tickAt,
  TICKS,
} from "./ticker";

const schedule = {
  revealAt: new Date("2026-11-19T02:00:00Z"),
  tickerStartAt: new Date("2026-11-22T14:00:00Z"), // 9am ET
  tickerEndAt: new Date("2026-11-23T00:00:00Z"), // 7pm ET
  lockAt: new Date("2026-11-23T04:00:00Z"), // 11pm ET
};

function team(teamId: string, over: Partial<TeamState> = {}): TeamState {
  return { teamId, budget: 100, spent: 0, rosterCount: 0, ...over };
}

function order(id: string, teamId: string, playerId: number, maxPrice: number, minute = 0): Order {
  return { id, teamId, playerId, maxPrice, createdAt: new Date(Date.UTC(2026, 10, 20, 0, minute)) };
}

describe("prices", () => {
  it("falls from the opening price to $1 in whole dollars", () => {
    expect(priceAt(75, -1)).toBe(75);
    expect(priceAt(75, 0)).toBe(75);
    expect(priceAt(75, TICKS)).toBe(1);
    const curve = Array.from({ length: TICKS + 1 }, (_, k) => priceAt(75, k));
    expect(curve.every((p, k) => k === 0 || p <= curve[k - 1])).toBe(true);
    expect(curve.every(Number.isInteger)).toBe(true);
  });

  it("drops expensive players by more dollars than cheap ones", () => {
    expect(75 - priceAt(75, 10)).toBeGreaterThan(5 - priceAt(5, 10));
  });

  it("ticks every 10 minutes from 9am and reports the phase", () => {
    expect(tickAt(new Date("2026-11-22T13:59:00Z"), schedule)).toBe(-1);
    expect(tickAt(new Date("2026-11-22T14:00:00Z"), schedule)).toBe(0);
    expect(tickAt(new Date("2026-11-22T14:25:00Z"), schedule)).toBe(2);
    expect(tickAt(new Date("2026-11-23T01:00:00Z"), schedule)).toBe(TICKS);
    expect(phaseAt(new Date("2026-11-20T00:00:00Z"), schedule)).toBe("scouting");
    expect(phaseAt(new Date("2026-11-22T15:00:00Z"), schedule)).toBe("ticker");
    expect(phaseAt(new Date("2026-11-23T01:00:00Z"), schedule)).toBe("scramble");
    expect(phaseAt(new Date("2026-11-23T05:00:00Z"), schedule)).toBe("locked");
  });
});

describe("canAfford (keep $1 per empty slot)", () => {
  it("allows spending down to $1 per remaining slot", () => {
    expect(canAfford(team("t"), 96)).toBe(true); // $4 left for 4 slots
    expect(canAfford(team("t"), 97)).toBe(false);
    expect(canAfford(team("t", { rosterCount: 5 }), 1)).toBe(false);
  });
});

describe("settle", () => {
  const pool: PoolState[] = [
    { playerId: 1, openPrice: 75, claimedBy: null },
    { playerId: 2, openPrice: 40, claimedBy: null },
  ];

  it("fills at that tick's price, not the order price", () => {
    const { fills } = settle({ fromTick: -1, toTick: TICKS, pool, orders: [order("o1", "a", 1, 50)], teams: [team("a")], priority: ["a"] });
    expect(fills).toHaveLength(1);
    expect(fills[0].price).toBeLessThanOrEqual(50);
    expect(fills[0].price).toBe(priceAt(75, fills[0].tick));
    expect(priceAt(75, fills[0].tick - 1)).toBeGreaterThan(50); // the first tick at or under $50
  });

  it("gives the player to the higher order when both trigger", () => {
    const orders = [order("low", "a", 1, 40), order("high", "b", 1, 60)];
    const { fills } = settle({ fromTick: -1, toTick: TICKS, pool, orders, teams: [team("a"), team("b")], priority: ["a", "b"] });
    expect(fills.filter((f) => f.playerId === 1)).toEqual([expect.objectContaining({ teamId: "b" })]);
  });

  it("breaks equal orders by draft priority, then by who ordered first", () => {
    const orders = [order("first", "a", 1, 50, 0), order("second", "b", 1, 50, 5)];
    const byPriority = settle({ fromTick: -1, toTick: TICKS, pool, orders, teams: [team("a"), team("b")], priority: ["b", "a"] });
    expect(byPriority.fills[0].teamId).toBe("b");
    const byTime = settle({ fromTick: -1, toTick: TICKS, pool, orders, teams: [team("a"), team("b")], priority: [] });
    expect(byTime.fills[0].teamId).toBe("a");
  });

  it("keeps an unaffordable order open until the price drops enough", () => {
    // $10 left with 4 empty slots: can spend at most $6 now.
    const poor = team("a", { spent: 90 });
    const { fills } = settle({ fromTick: -1, toTick: TICKS, pool, orders: [order("o", "a", 2, 40)], teams: [poor], priority: [] });
    expect(fills[0].price).toBeLessThanOrEqual(6);
  });


  it("stops filling once the roster is full", () => {
    const full = team("a", { rosterCount: 5 });
    const { fills } = settle({ fromTick: -1, toTick: TICKS, pool, orders: [order("o", "a", 1, 75)], teams: [full], priority: [] });
    expect(fills).toEqual([]);
  });

  it("only processes ticks after the last settled one", () => {
    const orders = [order("o", "a", 1, 75)]; // fills at tick 0
    expect(settle({ fromTick: 0, toTick: 5, pool, orders, teams: [team("a")], priority: [] }).fills[0].tick).toBe(1);
    expect(settle({ fromTick: -1, toTick: -1, pool, orders, teams: [team("a")], priority: [] }).fills).toEqual([]);
  });

  it("never sells a claimed player", () => {
    const taken: PoolState[] = [{ playerId: 1, openPrice: 75, claimedBy: "z" }];
    expect(settle({ fromTick: -1, toTick: TICKS, pool: taken, orders: [order("o", "a", 1, 75)], teams: [team("a")], priority: [] }).fills).toEqual([]);
  });
});

describe("autofill", () => {
  it("fills every empty slot from unclaimed players", () => {
    const picks = autofill([team("a", { rosterCount: 3 }), team("b", { rosterCount: 5 })], [10, 11, 12, 13], seededRng(1));
    expect(picks.filter((p) => p.teamId === "a")).toHaveLength(2);
    expect(picks.filter((p) => p.teamId === "b")).toHaveLength(0);
    expect(new Set(picks.map((p) => p.playerId)).size).toBe(2);
  });
});

describe("buildPool", () => {
  const candidates = Array.from({ length: 300 }, (_, i) => ({ playerId: i, value: 300 - i }));

  it("draws 12 stars, 24 rotation and 28 bench players from their rank bands", () => {
    const pool = buildPool(candidates, 100, seededRng(7));
    expect(pool).toHaveLength(64);
    const ranks = (tier: string) => pool.filter((p) => p.tier === tier).map((p) => 300 - p.value);
    expect(ranks("star")).toHaveLength(12);
    expect(Math.max(...ranks("star"))).toBeLessThan(36);
    expect(ranks("rotation")).toHaveLength(24);
    expect(ranks("bench")).toHaveLength(28);
    expect(Math.min(...ranks("bench"))).toBeGreaterThanOrEqual(120);
  });

  it("prices the best player at 75% of the budget, scaled to the buy-in", () => {
    expect(Math.max(...buildPool(candidates, 100, seededRng(7)).map((p) => p.openPrice))).toBe(75);
    const small = buildPool(candidates, 20, seededRng(7));
    expect(Math.max(...small.map((p) => p.openPrice))).toBe(15);
    expect(Math.min(...small.map((p) => p.openPrice))).toBeGreaterThanOrEqual(2);
  });
});
