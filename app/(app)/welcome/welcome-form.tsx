"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveDisplayName, type WelcomeState } from "./actions";

export function WelcomeForm({ next, defaultName }: { next: string; defaultName: string }) {
  const [state, action, pending] = useActionState<WelcomeState, FormData>(saveDisplayName, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">Your name</Label>
        <Input
          id="displayName"
          name="displayName"
          defaultValue={defaultName}
          autoComplete="nickname"
          required
          autoFocus
        />
      </div>
      <FormError message={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
