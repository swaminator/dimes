/** Draft pool generation and opening prices (RULEBOOK §6). Pure; pass an rng for tests. */

export type Tier = "star" | "rotation" | "bench";

/** How many of each tier go in the pool, and which value ranks each tier draws from. */
export const TIERS: { tier: Tier; count: number; fromRank: number; toRank: number }[] = [
  { tier: "star", count: 12, fromRank: 0, toRank: 36 },
  { tier: "rotation", count: 24, fromRank: 36, toRank: 120 },
  { tier: "bench", count: 28, fromRank: 120, toRank: Infinity },
];

export type Candidate = { playerId: number; value: number };
export type PoolEntry = Candidate & { tier: Tier; openPrice: number };

/** Top stars open at about 75% of the budget (RULEBOOK §6). */
export const TOP_OPEN_SHARE = 0.75;
/** The cheapest players open at about 5% of the budget, never below $2. */
export const BOTTOM_OPEN_SHARE = 0.05;

/**
 * Draw each tier at random from its band of value ranks, then price everyone:
 * the best value opens at 75% of the budget, the worst near 5%, on a convex curve
 * so only true stars are expensive.
 */
export function buildPool(candidates: Candidate[], budget: number, rng: () => number = Math.random): PoolEntry[] {
  const ranked = [...candidates].sort((a, b) => b.value - a.value);
  const picked: (Candidate & { tier: Tier })[] = [];
  for (const { tier, count, fromRank, toRank } of TIERS) {
    const band = ranked.slice(fromRank, Math.min(toRank, ranked.length));
    picked.push(...shuffle(band, rng).slice(0, count).map((c) => ({ ...c, tier })));
  }
  return priceEntries(picked, budget);
}

export function priceEntries(entries: (Candidate & { tier: Tier })[], budget: number): PoolEntry[] {
  if (entries.length === 0) return [];
  const values = entries.map((e) => e.value);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const top = Math.round(budget * TOP_OPEN_SHARE);
  const bottom = Math.max(2, Math.round(budget * BOTTOM_OPEN_SHARE));
  return entries
    .map((e) => {
      const s = max === min ? 1 : (e.value - min) / (max - min);
      return { ...e, openPrice: Math.round(bottom + (top - bottom) * s * s) };
    })
    .sort((a, b) => b.openPrice - a.openPrice || b.value - a.value);
}

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deterministic rng for tests and reproducible pools (mulberry32). */
export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
