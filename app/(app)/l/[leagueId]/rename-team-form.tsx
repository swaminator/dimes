"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { renameTeamAction, type RenameState } from "./actions";

export function RenameTeamForm({ leagueId, currentName }: { leagueId: string; currentName: string }) {
  const [state, action, pending] = useActionState<RenameState, FormData>(
    renameTeamAction.bind(null, leagueId),
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-2">
      <Label htmlFor="teamName">Team name</Label>
      <div className="flex gap-2">
        <Input id="teamName" name="teamName" defaultValue={currentName} required />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      <FormError message={state.error} />
      {state.saved && <p className="text-sm text-muted-foreground">Saved.</p>}
    </form>
  );
}
