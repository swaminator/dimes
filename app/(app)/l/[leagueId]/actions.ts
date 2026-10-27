"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { renameTeam } from "@/lib/leagues";
import { nameSchema } from "@/lib/validation";

export type RenameState = { error?: string; saved?: boolean };

export async function renameTeamAction(
  leagueId: string,
  _prev: RenameState,
  formData: FormData,
): Promise<RenameState> {
  const user = await requireUser(`/l/${leagueId}`);
  if (!z.uuid().safeParse(leagueId).success) return { error: "League not found." };

  const name = nameSchema.safeParse(formData.get("teamName"));
  if (!name.success) return { error: name.error.issues[0].message };

  // Only ever updates the caller's own team in this league.
  const result = await renameTeam({ userId: user.id, leagueId, name: name.data });
  if (result.error) return { error: "Another team in this league already has that name." };

  revalidatePath(`/l/${leagueId}`);
  return { saved: true };
}
