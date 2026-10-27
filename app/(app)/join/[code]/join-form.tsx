"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { TeamNameField } from "@/components/team-name-field";
import { Button } from "@/components/ui/button";
import { joinLeagueAction, type JoinState } from "./actions";

export function JoinForm({ inviteCode }: { inviteCode: string }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(
    joinLeagueAction.bind(null, inviteCode),
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <TeamNameField autoFocus />
      <FormError message={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join league"}
      </Button>
    </form>
  );
}
