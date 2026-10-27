import "server-only";

import { randomInt } from "node:crypto";
import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leagues, profiles, teams } from "@/lib/db/schema";

/** Rulebook §1: 8 teams per league. */
export const LEAGUE_SIZE = 8;

/** NBA season label for a date, e.g. 2026-10-27 → "2026-27". */
export function seasonFor(date: Date) {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

// No 0/O or 1/I/L, so codes are easy to read aloud.
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function newInviteCode() {
  return Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

export type LeagueError = "full" | "team_name_taken";

/** Postgres unique-violation on the given constraint, unwrapping Drizzle's error. */
function isUniqueViolation(err: unknown, constraint: string) {
  const pg = (err as { cause?: unknown })?.cause ?? err;
  const { code, constraint_name } = pg as { code?: string; constraint_name?: string };
  return code === "23505" && constraint_name === constraint;
}

export async function listMyLeagues(userId: string) {
  const memberCounts = db
    .select({ leagueId: teams.leagueId, teamCount: count().as("team_count") })
    .from(teams)
    .groupBy(teams.leagueId)
    .as("member_counts");

  return db
    .select({
      id: leagues.id,
      name: leagues.name,
      season: leagues.season,
      teamName: teams.name,
      teamCount: memberCounts.teamCount,
    })
    .from(teams)
    .innerJoin(leagues, eq(leagues.id, teams.leagueId))
    .innerJoin(memberCounts, eq(memberCounts.leagueId, leagues.id))
    .where(eq(teams.userId, userId))
    .orderBy(asc(leagues.createdAt));
}

/** The league and its teams, or null if it doesn't exist or the user isn't in it. */
export async function getLeagueForMember(leagueId: string, userId: string) {
  const league = await db.query.leagues.findFirst({ where: eq(leagues.id, leagueId) });
  if (!league) return null;

  const members = await db
    .select({
      id: teams.id,
      name: teams.name,
      userId: teams.userId,
      managerName: profiles.displayName,
    })
    .from(teams)
    .innerJoin(profiles, eq(profiles.id, teams.userId))
    .where(eq(teams.leagueId, leagueId))
    .orderBy(asc(teams.createdAt));

  if (!members.some((t) => t.userId === userId)) return null;
  return { ...league, teams: members };
}

/** What an invitee sees before joining. */
export async function getInvite(inviteCode: string, userId: string) {
  const league = await db.query.leagues.findFirst({
    where: eq(leagues.inviteCode, inviteCode.toUpperCase()),
    columns: { id: true, name: true, season: true, buyIn: true },
  });
  if (!league) return null;

  const members = await db
    .select({ userId: teams.userId })
    .from(teams)
    .where(eq(teams.leagueId, league.id));
  return {
    ...league,
    teamCount: members.length,
    isMember: members.some((m) => m.userId === userId),
  };
}

export async function createLeague(input: {
  userId: string;
  leagueName: string;
  teamName: string;
  buyIn: number;
  paymentInfo: string | null;
}) {
  // Retry on the (very unlikely) invite-code collision.
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.transaction(async (tx) => {
        const [league] = await tx
          .insert(leagues)
          .values({
            name: input.leagueName,
            season: seasonFor(new Date()),
            commissionerId: input.userId,
            inviteCode: newInviteCode(),
            buyIn: input.buyIn,
            paymentInfo: input.paymentInfo,
          })
          .returning({ id: leagues.id });
        await tx
          .insert(teams)
          .values({ leagueId: league.id, userId: input.userId, name: input.teamName });
        return league.id;
      });
    } catch (err) {
      if (attempt < 3 && isUniqueViolation(err, "leagues_inviteCode_unique")) continue;
      throw err;
    }
  }
}

export async function joinLeague(input: {
  userId: string;
  inviteCode: string;
  teamName: string;
}): Promise<{ leagueId: string } | { error: LeagueError } | null> {
  try {
    return await db.transaction(async (tx) => {
      // Lock the league row so two people can't both take the last spot.
      const [league] = await tx
        .select({ id: leagues.id })
        .from(leagues)
        .where(eq(leagues.inviteCode, input.inviteCode.toUpperCase()))
        .for("update");
      if (!league) return null;

      const existing = await tx
        .select({ userId: teams.userId })
        .from(teams)
        .where(eq(teams.leagueId, league.id));
      if (existing.some((t) => t.userId === input.userId)) return { leagueId: league.id };
      if (existing.length >= LEAGUE_SIZE) return { error: "full" as const };

      await tx
        .insert(teams)
        .values({ leagueId: league.id, userId: input.userId, name: input.teamName });
      return { leagueId: league.id };
    });
  } catch (err) {
    if (isUniqueViolation(err, "teams_league_name_unique")) return { error: "team_name_taken" };
    throw err;
  }
}

/**
 * Delete a league and everything in it (teams cascade). Only the commissioner can,
 * and only by confirming the league's exact name. Returns false if nothing was deleted.
 */
export async function deleteLeague(input: { userId: string; leagueId: string; confirmName: string }) {
  const deleted = await db
    .delete(leagues)
    .where(
      and(
        eq(leagues.id, input.leagueId),
        eq(leagues.commissionerId, input.userId),
        eq(leagues.name, input.confirmName),
      ),
    )
    .returning({ id: leagues.id });
  return deleted.length > 0;
}

export async function renameTeam(input: { userId: string; leagueId: string; name: string }) {
  try {
    await db
      .update(teams)
      .set({ name: input.name })
      .where(and(eq(teams.leagueId, input.leagueId), eq(teams.userId, input.userId)));
    return {};
  } catch (err) {
    if (isUniqueViolation(err, "teams_league_name_unique")) {
      return { error: "team_name_taken" as const };
    }
    throw err;
  }
}
