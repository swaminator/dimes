import "server-only";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string | null;
};

/** The signed-in user, or null. Verifies the session JWT; deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.id, claims.sub),
    columns: { displayName: true },
  });
  return {
    id: claims.sub,
    email: claims.email ?? "",
    displayName: profile?.displayName ?? null,
  };
});

/**
 * The signed-in user with a display name. Redirects to sign in (then back to
 * `returnTo`), or to /welcome if they haven't picked a name yet.
 */
export async function requireUser(returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  if (!user.displayName) redirect(`/welcome?next=${encodeURIComponent(returnTo)}`);
  return { ...user, displayName: user.displayName };
}

/** Only allow same-site relative paths as post-sign-in destinations. */
export function safeNext(next: unknown, fallback = "/leagues") {
  return typeof next === "string" &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\")
    ? next
    : fallback;
}
