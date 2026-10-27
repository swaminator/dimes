import "server-only";

import { and, asc, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { claimOrders, cycles, draftEntries, leagues, nbaPlayers, poolPlayers, teams } from "@/lib/db/schema";
import { CATEGORIES, type CategoryKey } from "@/lib/engine/categories";
import { buildPool, shuffle } from "@/lib/engine/pool";
import { SCOUTING_MIN_MINUTES, scoutWeek } from "@/lib/engine/scouting";
import {
  autofill,
  canAfford,
  type Phase,
  phaseAt,
  priceAt,
  ROSTER_SIZE,
  type Schedule,
  settle,
  type TeamState,
  tickAt,
  tickTime,
} from "@/lib/engine/ticker";
import { weekStart } from "@/lib/engine/weeks";
import { type CustomSchedule, customSchedule, presetSchedule, type ScheduleKind } from "@/lib/engine/schedule";
import { weekGames, weeksWithGames } from "@/lib/games";
import { addDays, zonedDay } from "@/lib/time";

export type { CustomSchedule, ScheduleKind };

export type DraftError =
  | "not_commissioner"
  | "not_member"
  | "draft_exists"
  | "not_enough_players"
  | "no_draft"
  | "closed"
  | "taken"
  | "roster_full"
  | "too_expensive"
  | "bad_price"
  | "bad_schedule"
  | "already_started";

export class DraftActionError extends Error {
  constructor(public code: DraftError) {
    super(code);
  }
}

type CycleRow = typeof cycles.$inferSelect;

function scheduleOf(cycle: CycleRow): Schedule {
  return {
    revealAt: cycle.revealAt,
    tickerStartAt: cycle.tickerStartAt,
    tickerEndAt: cycle.tickerEndAt,
    lockAt: cycle.lockAt,
  };
}

/** The most recent complete Monday–Sunday week with games before `now`. */
async function scoutingWeek(now: Date, timeZone: string): Promise<string | null> {
  const lastWeek = addDays(weekStart(zonedDay(now, timeZone)), -7);
  const weeks = await weeksWithGames();
  return weeks.find((w) => w <= lastWeek) ?? weeks[0] ?? null;
}

// ── Creating a draft ─────────────────────────────────────────────────────

export async function createDraft(input: {
  leagueId: string;
  userId: string;
  kind: ScheduleKind;
  /** Required when kind is "custom". */
  custom?: CustomSchedule;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const league = await db.query.leagues.findFirst({ where: eq(leagues.id, input.leagueId) });
  if (!league || league.commissionerId !== input.userId) throw new DraftActionError("not_commissioner");
  const schedule =
    input.kind === "custom"
      ? (input.custom && customSchedule(input.custom, now))
      : presetSchedule(input.kind, now, league.timezone);
  if (!schedule) throw new DraftActionError("bad_schedule");

  const open = await db.query.cycles.findFirst({
    where: and(eq(cycles.leagueId, league.id), isNull(cycles.lockedAt)),
  });
  if (open) throw new DraftActionError("draft_exists");

  const leagueTeams = await db.select({ id: teams.id }).from(teams).where(eq(teams.leagueId, league.id));
  const week = await scoutingWeek(now, league.timezone);
  if (!week) throw new DraftActionError("not_enough_players");

  const categories = shuffle(CATEGORIES.map((c) => c.key)).slice(0, 4) as CategoryKey[];
  const scouting = scoutWeek(await weekGames(week));
  const candidates = [...scouting]
    .filter(([, s]) => s.minutes >= SCOUTING_MIN_MINUTES)
    .map(([playerId, s]) => ({ playerId, value: categories.reduce((sum, c) => sum + s.grades[c], 0) / categories.length }));
  const pool = buildPool(candidates, league.buyIn);
  if (pool.length < leagueTeams.length * ROSTER_SIZE) throw new DraftActionError("not_enough_players");

  const [{ last }] = await db
    .select({ last: sql<number>`coalesce(max(${cycles.number}), 0)::int` })
    .from(cycles)
    .where(eq(cycles.leagueId, league.id));
  return db.transaction(async (tx) => {
    const [cycle] = await tx
      .insert(cycles)
      .values({
        leagueId: league.id,
        number: last + 1,
        budget: league.buyIn,
        categories,
        scheduleKind: input.kind,
        ...schedule,
        // Cycle 1 ties go to a random priority order (RULEBOOK §6 fill rule 3).
        priority: shuffle(leagueTeams.map((t) => t.id)),
      })
      .returning({ id: cycles.id });

    await tx.insert(poolPlayers).values(
      pool.map((p) => {
        const s = scouting.get(p.playerId)!;
        return {
          cycleId: cycle.id,
          playerId: p.playerId,
          tier: p.tier,
          value: p.value,
          openPrice: p.openPrice,
          scouting: {
            grades: s.grades,
            stats: s.stats,
            lastWeek: { start: week, games: s.games, minutes: s.minutes, points: s.points },
          },
        };
      }),
    );
    return cycle.id;
  });
}

// ── Settlement ───────────────────────────────────────────────────────────

/** Run `fn` in a transaction holding this cycle's lock, so draft changes never race. */
async function withCycleLock<T>(cycleId: string, fn: (tx: Tx, cycle: CycleRow) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${cycleId}))`);
    const [cycle] = await tx.select().from(cycles).where(eq(cycles.id, cycleId));
    if (!cycle) throw new DraftActionError("no_draft");
    return fn(tx, cycle);
  });
}

async function teamStates(tx: Tx, cycle: CycleRow): Promise<TeamState[]> {
  const rows = await tx
    .select({
      teamId: teams.id,
      spent: sql<number>`coalesce(sum(${poolPlayers.pricePaid}), 0)::int`,
      rosterCount: sql<number>`count(${poolPlayers.playerId})::int`,
    })
    .from(teams)
    .leftJoin(poolPlayers, and(eq(poolPlayers.claimedByTeam, teams.id), eq(poolPlayers.cycleId, cycle.id)))
    .where(eq(teams.leagueId, cycle.leagueId))
    .groupBy(teams.id);
  return rows.map((r) => ({
    teamId: r.teamId,
    budget: cycle.budget,
    spent: r.spent,
    rosterCount: r.rosterCount,
  }));
}

async function claim(
  tx: Tx,
  cycle: CycleRow,
  fill: { teamId: string; playerId: number; price: number; at: Date; method: string; orderId?: string | null },
) {
  await tx
    .update(poolPlayers)
    .set({ claimedByTeam: fill.teamId, pricePaid: fill.price, claimedAt: fill.at, claimMethod: fill.method })
    .where(and(eq(poolPlayers.cycleId, cycle.id), eq(poolPlayers.playerId, fill.playerId), isNull(poolPlayers.claimedByTeam)));
  await tx
    .update(claimOrders)
    .set({ status: "filled", filledPrice: fill.price, updatedAt: fill.at })
    .where(
      and(
        eq(claimOrders.cycleId, cycle.id),
        eq(claimOrders.teamId, fill.teamId),
        eq(claimOrders.playerId, fill.playerId),
        eq(claimOrders.status, "open"),
      ),
    );
}

/** Close orders that can no longer fill: player taken by someone else, or the team's roster is full. */
async function closeDeadOrders(tx: Tx, cycle: CycleRow) {
  await tx.execute(sql`
    update claim_orders o set status = 'lost', updated_at = now()
    from pool_players p
    where o.cycle_id = ${cycle.id} and o.status = 'open'
      and p.cycle_id = o.cycle_id and p.player_id = o.player_id
      and p.claimed_by_team is not null and p.claimed_by_team <> o.team_id`);
  await tx.execute(sql`
    update claim_orders o set status = 'cancelled', updated_at = now()
    where o.cycle_id = ${cycle.id} and o.status = 'open'
      and (select count(*) from pool_players p where p.cycle_id = o.cycle_id and p.claimed_by_team = o.team_id) >= ${ROSTER_SIZE}`);
}

/** Process every tick since the last settlement, and lock rosters once it's time. */
async function settleLocked(tx: Tx, cycle: CycleRow, now: Date): Promise<CycleRow> {
  const schedule = scheduleOf(cycle);
  const tick = tickAt(now, schedule);

  if (tick > cycle.settledThrough) {
    const [pool, orders, states] = await Promise.all([
      tx.select().from(poolPlayers).where(eq(poolPlayers.cycleId, cycle.id)),
      tx.select().from(claimOrders).where(and(eq(claimOrders.cycleId, cycle.id), eq(claimOrders.status, "open"))),
      teamStates(tx, cycle),
    ]);
    const { fills } = settle({
      fromTick: cycle.settledThrough,
      toTick: tick,
      pool: pool.map((p) => ({ playerId: p.playerId, openPrice: p.openPrice, claimedBy: p.claimedByTeam })),
      orders: orders.map((o) => ({ id: o.id, teamId: o.teamId, playerId: o.playerId, maxPrice: o.maxPrice, createdAt: o.createdAt })),
      teams: states,
      priority: cycle.priority,
    });
    for (const fill of fills) {
      await claim(tx, cycle, { ...fill, at: tickTime(fill.tick, schedule), method: "order" });
    }
    await tx.update(cycles).set({ settledThrough: tick }).where(eq(cycles.id, cycle.id));
    cycle = { ...cycle, settledThrough: tick };
  }
  await closeDeadOrders(tx, cycle);

  if (phaseAt(now, schedule) === "locked" && !cycle.lockedAt) {
    const states = await teamStates(tx, cycle);
    const unclaimed = await tx
      .select({ playerId: poolPlayers.playerId })
      .from(poolPlayers)
      .where(and(eq(poolPlayers.cycleId, cycle.id), isNull(poolPlayers.claimedByTeam)));
    for (const pick of autofill(states, unclaimed.map((u) => u.playerId))) {
      await claim(tx, cycle, { ...pick, price: 1, at: schedule.lockAt, method: "autofill" });
    }
    await tx
      .update(claimOrders)
      .set({ status: "cancelled", updatedAt: now })
      .where(and(eq(claimOrders.cycleId, cycle.id), eq(claimOrders.status, "open")));
    await tx.update(cycles).set({ lockedAt: now }).where(eq(cycles.id, cycle.id));
    cycle = { ...cycle, lockedAt: now };
  }
  return cycle;
}

export async function settleCycle(cycleId: string, now = new Date()) {
  return withCycleLock(cycleId, (tx, cycle) => settleLocked(tx, cycle, now));
}

// ── Player actions ───────────────────────────────────────────────────────

async function myTeamId(tx: Tx, cycle: CycleRow, userId: string): Promise<string> {
  const [team] = await tx
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.leagueId, cycle.leagueId), eq(teams.userId, userId)));
  if (!team) throw new DraftActionError("not_member");
  return team.id;
}

/** Take a player at the current price (or $1 in the scramble). Caller holds the lock and has settled. */
async function buyLocked(tx: Tx, cycle: CycleRow, teamId: string, playerId: number, now: Date) {
  const schedule = scheduleOf(cycle);
  const phase = phaseAt(now, schedule);
  if (phase !== "ticker" && phase !== "scramble") throw new DraftActionError("closed");

  const [player] = await tx
    .select()
    .from(poolPlayers)
    .where(and(eq(poolPlayers.cycleId, cycle.id), eq(poolPlayers.playerId, playerId)));
  if (!player || player.claimedByTeam) throw new DraftActionError("taken");

  const team = (await teamStates(tx, cycle)).find((t) => t.teamId === teamId)!;
  if (team.rosterCount >= ROSTER_SIZE) throw new DraftActionError("roster_full");
  const price = phase === "scramble" ? 1 : priceAt(player.openPrice, tickAt(now, schedule));
  if (!canAfford(team, price)) throw new DraftActionError("too_expensive");

  await claim(tx, cycle, { teamId, playerId, price, at: now, method: phase === "scramble" ? "scramble" : "buy_now" });
  await closeDeadOrders(tx, cycle);
  return price;
}

export async function buyNow(input: { userId: string; cycleId: string; playerId: number; now?: Date }) {
  const now = input.now ?? new Date();
  return withCycleLock(input.cycleId, async (tx, cycle) => {
    const teamId = await myTeamId(tx, cycle, input.userId);
    cycle = await settleLocked(tx, cycle, now);
    return buyLocked(tx, cycle, teamId, input.playerId, now);
  });
}

/**
 * Place or change a claim order. If the price has already fallen to the order's
 * max, it fills right away at the current price (it would have filled anyway).
 */
export async function placeOrder(input: {
  userId: string;
  cycleId: string;
  playerId: number;
  maxPrice: number;
  now?: Date;
}): Promise<{ filledAt: number | null }> {
  const now = input.now ?? new Date();
  return withCycleLock(input.cycleId, async (tx, cycle) => {
    const teamId = await myTeamId(tx, cycle, input.userId);
    cycle = await settleLocked(tx, cycle, now);
    const schedule = scheduleOf(cycle);
    const phase = phaseAt(now, schedule);
    if (phase !== "scouting" && phase !== "ticker") throw new DraftActionError("closed");
    if (!Number.isInteger(input.maxPrice) || input.maxPrice < 1 || input.maxPrice > cycle.budget) {
      throw new DraftActionError("bad_price");
    }

    const [player] = await tx
      .select()
      .from(poolPlayers)
      .where(and(eq(poolPlayers.cycleId, cycle.id), eq(poolPlayers.playerId, input.playerId)));
    if (!player || player.claimedByTeam) throw new DraftActionError("taken");
    const team = (await teamStates(tx, cycle)).find((t) => t.teamId === teamId)!;
    if (team.rosterCount >= ROSTER_SIZE) throw new DraftActionError("roster_full");

    await tx
      .insert(claimOrders)
      .values({ cycleId: cycle.id, teamId, playerId: input.playerId, maxPrice: input.maxPrice, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: [claimOrders.cycleId, claimOrders.teamId, claimOrders.playerId],
        set: { maxPrice: input.maxPrice, status: "open", filledPrice: null, updatedAt: now },
      });

    if (phase === "ticker" && priceAt(player.openPrice, tickAt(now, schedule)) <= input.maxPrice) {
      const price = priceAt(player.openPrice, tickAt(now, schedule));
      if (canAfford(team, price)) return { filledAt: await buyLocked(tx, cycle, teamId, input.playerId, now) };
    }
    return { filledAt: null };
  });
}

export async function cancelOrder(input: { userId: string; cycleId: string; playerId: number }) {
  return withCycleLock(input.cycleId, async (tx, cycle) => {
    const teamId = await myTeamId(tx, cycle, input.userId);
    await tx
      .update(claimOrders)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(
        and(
          eq(claimOrders.cycleId, cycle.id),
          eq(claimOrders.teamId, teamId),
          eq(claimOrders.playerId, input.playerId),
          eq(claimOrders.status, "open"),
        ),
      );
  });
}

/**
 * Commissioner only: change the draft's schedule. Allowed until prices start
 * falling; after that, settlement has already used the old times.
 */
export async function rescheduleDraft(input: { userId: string; cycleId: string; custom: CustomSchedule; now?: Date }) {
  const now = input.now ?? new Date();
  return withCycleLock(input.cycleId, async (tx, cycle) => {
    const [league] = await tx.select().from(leagues).where(eq(leagues.id, cycle.leagueId));
    if (league.commissionerId !== input.userId) throw new DraftActionError("not_commissioner");
    if (now >= cycle.tickerStartAt || cycle.settledThrough >= 0) throw new DraftActionError("already_started");
    const schedule = customSchedule(input.custom, now);
    if (!schedule) throw new DraftActionError("bad_schedule");
    await tx
      .update(cycles)
      .set({ ...schedule, scheduleKind: "custom" })
      .where(eq(cycles.id, cycle.id));
  });
}

// ── Reading the draft ────────────────────────────────────────────────────

export type DraftView = Awaited<ReturnType<typeof getDraftView>>;

/** A manager counts as live on the draft page if seen this recently (pages refresh every few seconds). */
const LIVE_WINDOW_MS = 30_000;

/** Everything the draft page needs, after settling up to now. Null if the league has no draft yet. */
export async function getDraftView(leagueId: string, userId: string, now = new Date()) {
  const latest = await db.query.cycles.findFirst({
    where: eq(cycles.leagueId, leagueId),
    orderBy: desc(cycles.number),
  });
  if (!latest) return null;
  const cycle = await settleCycle(latest.id, now);
  const schedule = scheduleOf(cycle);
  const phase: Phase = phaseAt(now, schedule);

  const [leagueTeams, pool] = await Promise.all([
    db.select({ id: teams.id, name: teams.name, userId: teams.userId }).from(teams).where(eq(teams.leagueId, leagueId)).orderBy(asc(teams.createdAt)),
    db
      .select({
        playerId: poolPlayers.playerId,
        name: nbaPlayers.name,
        nbaTeam: nbaPlayers.teamAbbr,
        tier: poolPlayers.tier,
        value: poolPlayers.value,
        openPrice: poolPlayers.openPrice,
        scouting: poolPlayers.scouting,
        claimedByTeam: poolPlayers.claimedByTeam,
        pricePaid: poolPlayers.pricePaid,
        claimedAt: poolPlayers.claimedAt,
        claimMethod: poolPlayers.claimMethod,
      })
      .from(poolPlayers)
      .innerJoin(nbaPlayers, eq(nbaPlayers.id, poolPlayers.playerId))
      .where(eq(poolPlayers.cycleId, cycle.id))
      .orderBy(desc(poolPlayers.openPrice), desc(poolPlayers.value)),
  ]);

  const myTeam = leagueTeams.find((t) => t.userId === userId) ?? null;

  // Opening the draft "enters the Ticker"; every refresh marks the team as still here.
  if (myTeam && phase !== "locked") {
    await db
      .insert(draftEntries)
      .values({ cycleId: cycle.id, teamId: myTeam.id, enteredAt: now, lastSeenAt: now })
      .onConflictDoUpdate({ target: [draftEntries.cycleId, draftEntries.teamId], set: { lastSeenAt: now } });
  }
  const entries = new Map(
    (await db.select().from(draftEntries).where(eq(draftEntries.cycleId, cycle.id))).map((e) => [e.teamId, e]),
  );

  const myOrders = myTeam
    ? await db
        .select({ playerId: claimOrders.playerId, maxPrice: claimOrders.maxPrice, status: claimOrders.status, filledPrice: claimOrders.filledPrice })
        .from(claimOrders)
        .where(and(eq(claimOrders.cycleId, cycle.id), eq(claimOrders.teamId, myTeam.id), ne(claimOrders.status, "cancelled")))
    : [];

  const teamSummaries = leagueTeams.map((t) => {
    const roster = pool.filter((p) => p.claimedByTeam === t.id);
    return {
      id: t.id,
      name: t.name,
      spent: roster.reduce((sum, p) => sum + (p.pricePaid ?? 0), 0),
      roster: roster.map((p) => ({ playerId: p.playerId, name: p.name, price: p.pricePaid ?? 0 })),
      enteredAt: entries.get(t.id)?.enteredAt.toISOString() ?? null,
      /** On the draft page within the last LIVE_WINDOW_MS. */
      live: (entries.get(t.id)?.lastSeenAt.getTime() ?? 0) > now.getTime() - LIVE_WINDOW_MS,
    };
  });

  // Hide the pool before the reveal (RULEBOOK §6: Sunday noon by default).
  const visiblePool = phase === "upcoming" ? [] : pool;

  return {
    cycle: {
      id: cycle.id,
      number: cycle.number,
      budget: cycle.budget,
      // Revealed with the pool (RULEBOOK §3), so not sent to browsers before then.
      categories: (phase === "upcoming" ? [] : cycle.categories) as CategoryKey[],
      scheduleKind: cycle.scheduleKind as ScheduleKind,
      schedule: {
        revealAt: schedule.revealAt.toISOString(),
        tickerStartAt: schedule.tickerStartAt.toISOString(),
        tickerEndAt: schedule.tickerEndAt.toISOString(),
        lockAt: schedule.lockAt.toISOString(),
      },
    },
    phase,
    now: now.toISOString(),
    pool: visiblePool.map((p) => ({ ...p, claimedAt: p.claimedAt?.toISOString() ?? null })),
    teams: teamSummaries,
    myTeamId: myTeam?.id ?? null,
    myOrders,
    feed: pool
      .filter((p) => p.claimedAt)
      .sort((a, b) => b.claimedAt!.getTime() - a.claimedAt!.getTime())
      .slice(0, 12)
      .map((p) => ({
        playerId: p.playerId,
        name: p.name,
        team: leagueTeams.find((t) => t.id === p.claimedByTeam)?.name ?? "—",
        price: p.pricePaid,
        method: p.claimMethod,
        at: p.claimedAt!.toISOString(),
      })),
  };
}

/** Whether the league has a draft that hasn't locked yet (for the league page). */
export async function openDraft(leagueId: string) {
  return db.query.cycles.findFirst({
    where: and(eq(cycles.leagueId, leagueId), isNull(cycles.lockedAt)),
    columns: { id: true, number: true, revealAt: true, tickerStartAt: true, lockAt: true },
  });
}

export type MyTeamView = Awaited<ReturnType<typeof getMyTeam>>;

/**
 * The user's roster from the league's latest draft (settled up to now), plus that
 * draft's schedule. `cycle` is null if the league hasn't had a draft yet.
 */
export async function getMyTeam(leagueId: string, teamId: string, now = new Date()) {
  const latest = await db.query.cycles.findFirst({
    where: eq(cycles.leagueId, leagueId),
    orderBy: desc(cycles.number),
  });
  if (!latest) return { cycle: null, roster: [], spent: 0 };
  const cycle = await settleCycle(latest.id, now);
  const schedule = scheduleOf(cycle);
  const phase = phaseAt(now, schedule);

  const roster = await db
    .select({
      playerId: poolPlayers.playerId,
      name: nbaPlayers.name,
      nbaTeam: nbaPlayers.teamAbbr,
      tier: poolPlayers.tier,
      pricePaid: poolPlayers.pricePaid,
      claimMethod: poolPlayers.claimMethod,
      scouting: poolPlayers.scouting,
    })
    .from(poolPlayers)
    .innerJoin(nbaPlayers, eq(nbaPlayers.id, poolPlayers.playerId))
    .where(and(eq(poolPlayers.cycleId, cycle.id), eq(poolPlayers.claimedByTeam, teamId)))
    .orderBy(desc(poolPlayers.pricePaid), asc(nbaPlayers.name));

  return {
    cycle: {
      number: cycle.number,
      budget: cycle.budget,
      // Revealed with the pool (RULEBOOK §3).
      categories: (phase === "upcoming" ? [] : cycle.categories) as CategoryKey[],
      phase,
      schedule: {
        revealAt: schedule.revealAt.toISOString(),
        tickerStartAt: schedule.tickerStartAt.toISOString(),
        tickerEndAt: schedule.tickerEndAt.toISOString(),
        lockAt: schedule.lockAt.toISOString(),
      },
    },
    roster,
    spent: roster.reduce((sum, p) => sum + (p.pricePaid ?? 0), 0),
  };
}
