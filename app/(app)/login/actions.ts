"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SignInState =
  | { step: "email"; error?: string }
  | { step: "code"; email: string; error?: string }
  | { step: "done"; next: string };

const emailSchema = z.email();
const codeSchema = z.string().regex(/^\d{6}$/);

/** Step 1 sends the sign-in email; step 2 checks the 6-digit code from it. */
export async function signIn(prev: SignInState, formData: FormData): Promise<SignInState> {
  if (formData.get("intent") === "restart") return { step: "email" };
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();

  if (prev.step === "email") {
    const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
    if (!email.success) return { step: "email", error: "Enter a valid email address." };

    const origin = (await headers()).get("origin");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.data,
      options: {
        shouldCreateUser: true,
        // The email template appends &token_hash=…&type=email to this URL.
        emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) return { step: "email", error: error.message };
    return { step: "code", email: email.data };
  }

  if (prev.step === "done") return prev;

  const code = codeSchema.safeParse(String(formData.get("code") ?? "").trim());
  if (!code.success) return { ...prev, error: "Enter the 6-digit code from the email." };

  const { error } = await supabase.auth.verifyOtp({
    email: prev.email,
    token: code.data,
    type: "email",
  });
  if (error) return { ...prev, error: "That code didn't work. Check it or request a new email." };

  // The client does a full page load to `next`: the router's cache holds pages
  // rendered while signed out, which a client-side redirect would reuse.
  return { step: "done", next };
}
