import { sql } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// RLS is enabled with no policies on every table: the app reads and writes
// through Drizzle on the server, and Supabase's public API gets no access.

export const profiles = pgTable("profiles", {
  id: uuid()
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  displayName: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const leagues = pgTable("leagues", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  season: text().notNull(),
  commissionerId: uuid()
    .notNull()
    .references(() => profiles.id),
  inviteCode: text().notNull().unique(),
  timezone: text().notNull().default("America/New_York"),
  /** Monthly buy-in in whole dollars; also each team's draft budget (RULEBOOK §8). */
  buyIn: integer().notNull().default(20),
  /** How to pay the commissioner: a Venmo/PayPal link or handle. The app never handles money. */
  paymentInfo: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("leagues_buy_in_range", sql`${t.buyIn} between 20 and 500`),
]).enableRLS();

export const teams = pgTable(
  "teams",
  {
    id: uuid().primaryKey().defaultRandom(),
    leagueId: uuid()
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    userId: uuid()
      .notNull()
      .references(() => profiles.id),
    name: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.leagueId, t.userId),
    // Team names are unique within a league, ignoring case.
    uniqueIndex("teams_league_name_unique").on(t.leagueId, sql`lower(${t.name})`),
    index().on(t.userId),
  ],
).enableRLS();

// ── NBA data ─────────────────────────────────────────────────────────────
// Written by the Python ingest (ingest/), read by the app. See PLAN.md §4.

export const nbaPlayers = pgTable("nba_players", {
  /** NBA.com person id. */
  id: integer().primaryKey(),
  name: text().notNull(),
  teamId: integer(),
  teamAbbr: text(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

/**
 * One row per player per game day (a player plays at most once a day).
 * `stats` holds raw counts and makes/attempts keyed by our field names
 * (ingest/src/dimes_ingest/sources.py); rate stats are computed at scoring time.
 */
export const playerGames = pgTable(
  "player_games",
  {
    playerId: integer()
      .notNull()
      .references(() => nbaPlayers.id),
    gameDate: date().notNull(),
    teamAbbr: text().notNull(),
    minutes: real().notNull(),
    stats: jsonb().$type<Record<string, number | null>>().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.gameDate] }), index().on(t.gameDate)],
).enableRLS();

/** The latest raw NBA.com response per game day and source, for re-normalizing without refetching. */
export const nbaRawResponses = pgTable(
  "nba_raw_responses",
  {
    gameDate: date().notNull(),
    source: text().notNull(),
    payload: jsonb().notNull(),
    rowCount: integer().notNull(),
    fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.gameDate, t.source] })],
).enableRLS();

/** Which game days have been ingested, so missed days can be caught up. */
export const ingestDays = pgTable("ingest_days", {
  gameDate: date().primaryKey(),
  /** ok | partial (some tracking sources not published yet) | no_games | error */
  status: text().notNull(),
  playerCount: integer().notNull().default(0),
  /** For partial days: sources still waiting to be published. */
  missingSources: text().array().notNull().default(sql`'{}'::text[]`),
  error: text(),
  fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

// ── Cycles and the draft (RULEBOOK §2, §6, §8) ───────────────────────────

/** One month of competition. The draft schedule and settlement progress live here. */
export const cycles = pgTable(
  "cycles",
  {
    id: uuid().primaryKey().defaultRandom(),
    leagueId: uuid()
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    number: integer().notNull(),
    /** Draft budget for every team = the league buy-in when the cycle was created. */
    budget: integer().notNull(),
    /** The cycle's 4 category keys (lib/engine/categories.ts). */
    categories: text().array().notNull(),
    /** official | demo (a compressed schedule for testing and demos) */
    scheduleKind: text().notNull(),
    /** Pool revealed, scouting and claim orders open. */
    revealAt: timestamp({ withTimezone: true }).notNull(),
    tickerStartAt: timestamp({ withTimezone: true }).notNull(),
    /** Prices reach $1; the scramble runs from here until lockAt. */
    tickerEndAt: timestamp({ withTimezone: true }).notNull(),
    lockAt: timestamp({ withTimezone: true }).notNull(),
    /** Team ids, best tie-break priority first (RULEBOOK §6 fill rule 3). */
    priority: uuid().array().notNull(),
    /** Last price tick whose claim orders have been processed (-1 = none). */
    settledThrough: integer().notNull().default(-1),
    /** Set once empty slots have been auto-filled and rosters locked. */
    lockedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.leagueId, t.number)],
).enableRLS();

export type Scouting = {
  /** 0–100 per category: last week's percentile among players who played. */
  grades: Record<string, number>;
  /** Last week's raw stat values per category, keyed by stat key. */
  stats: Record<string, Record<string, number | null>>;
  lastWeek: { start: string; games: number; minutes: number; points: number };
};

/** The cycle's player pool, and who claimed each player at what price. */
export const poolPlayers = pgTable(
  "pool_players",
  {
    cycleId: uuid()
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    playerId: integer()
      .notNull()
      .references(() => nbaPlayers.id),
    /** star | rotation | bench */
    tier: text().notNull(),
    /** Projected value across the cycle's categories (higher is better). */
    value: real().notNull(),
    openPrice: integer().notNull(),
    scouting: jsonb().$type<Scouting>().notNull(),
    claimedByTeam: uuid().references(() => teams.id, { onDelete: "set null" }),
    pricePaid: integer(),
    claimedAt: timestamp({ withTimezone: true }),
    /** order | buy_now | scramble | autofill */
    claimMethod: text(),
  },
  (t) => [primaryKey({ columns: [t.cycleId, t.playerId] }), index().on(t.claimedByTeam)],
).enableRLS();

/** "I'll take this player at $X or less." One per team per player; editing replaces it. */
export const claimOrders = pgTable(
  "claim_orders",
  {
    id: uuid().primaryKey().defaultRandom(),
    cycleId: uuid()
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    playerId: integer().notNull(),
    maxPrice: integer().notNull(),
    /** open | filled | lost (someone else got the player) | cancelled */
    status: text().notNull().default("open"),
    filledPrice: integer(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.cycleId, t.teamId, t.playerId), index().on(t.cycleId, t.status)],
).enableRLS();

/** Which teams have opened the draft ("entered the Ticker"), and when each was last on the page. */
export const draftEntries = pgTable(
  "draft_entries",
  {
    cycleId: uuid()
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    enteredAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.cycleId, t.teamId] })],
).enableRLS();
