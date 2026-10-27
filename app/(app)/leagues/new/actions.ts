"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createLeague } from "@/lib/leagues";
import { buyInSchema, nameSchema, paymentInfoSchema } from "@/lib/validation";

export type CreateLeagueState = { error?: string };

export async function createLeagueAction(
  _prev: CreateLeagueState,
  formData: FormData,
): Promise<CreateLeagueState> {
  const user = await requireUser("/leagues/new");

  const leagueName = nameSchema.safeParse(formData.get("leagueName"));
  if (!leagueName.success) return { error: `League name: ${leagueName.error.issues[0].message}` };
  const teamName = nameSchema.safeParse(formData.get("teamName"));
  if (!teamName.success) return { error: `Team name: ${teamName.error.issues[0].message}` };
  const buyIn = buyInSchema.safeParse(formData.get("buyIn"));
  if (!buyIn.success) return { error: `Buy-in: ${buyIn.error.issues[0].message}` };
  const paymentInfo = paymentInfoSchema.safeParse(formData.get("paymentInfo") ?? "");
  if (!paymentInfo.success) return { error: `How to pay: ${paymentInfo.error.issues[0].message}` };

  const leagueId = await createLeague({
    userId: user.id,
    leagueName: leagueName.data,
    teamName: teamName.data,
    buyIn: buyIn.data,
    paymentInfo: paymentInfo.data,
  });
  redirect(`/l/${leagueId}`);
}
