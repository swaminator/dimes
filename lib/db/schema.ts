import { sql } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";
import {
  check,
  index,
  integer,
  pgTable,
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
