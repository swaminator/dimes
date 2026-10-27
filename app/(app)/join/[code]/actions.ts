"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { joinLeague } from "@/lib/leagues";
import { nameSchema } from "@/lib/validation";

export type JoinState = { error?: string };

const ERRORS = {
  full: "This league already has 8 teams.",
  team_name_taken: "Another team in this league already has that name.",
};

export async function joinLeagueAction(
  inviteCode: string,
  _prev: JoinState,
  formData: FormData,
): Promise<JoinState> {
  const user = await requireUser(`/join/${inviteCode}`);

  const teamName = nameSchema.safeParse(formData.get("teamName"));
  if (!teamName.success) return { error: teamName.error.issues[0].message };

  const result = await joinLeague({ userId: user.id, inviteCode, teamName: teamName.data });
  if (!result) return { error: "This invite link isn't valid." };
  if ("error" in result) return { error: ERRORS[result.error] };
  redirect(`/l/${result.leagueId}`);
}
