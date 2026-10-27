import "server-only";

import { and, asc, between, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { nbaPlayers, playerGames } from "@/lib/db/schema";
import type { GameLine } from "@/lib/engine/scoring";
import { weekEnd, weekStart } from "@/lib/engine/weeks";

/** Mondays of weeks that have any ingested games, newest first. */
export async function weeksWithGames(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ day: playerGames.gameDate })
    .from(playerGames)
    .orderBy(desc(playerGames.gameDate));
  return [...new Set(rows.map((r) => weekStart(r.day)))];
}

/** Every player game in the Monday–Sunday week starting `monday`. */
export async function weekGames(monday: string): Promise<GameLine[]> {
  const rows = await db
    .select({
      playerId: playerGames.playerId,
      gameDate: playerGames.gameDate,
      minutes: playerGames.minutes,
      stats: playerGames.stats,
    })
    .from(playerGames)
    .where(between(playerGames.gameDate, monday, weekEnd(monday)));
  return rows;
}

export type WeekPlayer = { id: number; name: string; team: string; games: number; points: number };

/** Players with at least one game in the week, best scorers first. */
export async function weekPlayers(monday: string): Promise<WeekPlayer[]> {
  return db
    .select({
      id: nbaPlayers.id,
      name: nbaPlayers.name,
      team: sql<string>`max(${playerGames.teamAbbr})`,
      games: sql<number>`count(*)::int`,
      points: sql<number>`sum((${playerGames.stats}->>'pts')::numeric)::int`,
    })
    .from(playerGames)
    .innerJoin(nbaPlayers, eq(nbaPlayers.id, playerGames.playerId))
    .where(and(between(playerGames.gameDate, monday, weekEnd(monday))))
    .groupBy(nbaPlayers.id, nbaPlayers.name)
    .orderBy(desc(sql`sum((${playerGames.stats}->>'pts')::numeric)`), asc(nbaPlayers.name));
}
