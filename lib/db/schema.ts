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
