"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { nameSchema } from "@/lib/validation";

export type WelcomeState = { error?: string };

export async function saveDisplayName(
  _prev: WelcomeState,
  formData: FormData,
): Promise<WelcomeState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const name = nameSchema.safeParse(formData.get("displayName"));
  if (!name.success) return { error: name.error.issues[0].message };

  await db
    .insert(profiles)
    .values({ id: user.id, displayName: name.data })
    .onConflictDoUpdate({ target: profiles.id, set: { displayName: name.data } });

  revalidatePath("/", "layout"); // the header shows the name
  redirect(safeNext(formData.get("next")));
}
