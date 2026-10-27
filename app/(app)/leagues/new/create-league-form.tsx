"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/components/form-error";
import { TeamNameField } from "@/components/team-name-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createLeagueAction, type CreateLeagueState } from "./actions";

const LEAGUE_SIZE = 8;

export function CreateLeagueForm() {
  const [state, action, pending] = useActionState<CreateLeagueState, FormData>(
    createLeagueAction,
    {},
  );
  const [buyIn, setBuyIn] = useState("20");
  const pot = Number.isInteger(Number(buyIn)) && Number(buyIn) > 0 ? Number(buyIn) * LEAGUE_SIZE : null;

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="leagueName">League name</Label>
        <Input id="leagueName" name="leagueName" required autoFocus />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="buyIn">Monthly buy-in</Label>
        <div className="flex items-center gap-3">
          <div className="relative w-32">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground">
              $
            </span>
            <Input
              id="buyIn"
              name="buyIn"
              type="number"
              inputMode="numeric"
              min={20}
              max={500}
              step={1}
              value={buyIn}
              onChange={(e) => setBuyIn(e.target.value)}
              className="pl-6 tabular-nums"
              required
            />
          </div>
          {pot !== null && (
            <p className="font-pixel text-[0.625rem] text-led tabular-nums">POT ${pot}/MONTH</p>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          $20–$500. It&apos;s also everyone&apos;s draft budget.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="paymentInfo">How should people pay you?</Label>
        <Input
          id="paymentInfo"
          name="paymentInfo"
          placeholder="e.g. venmo.com/u/yourname or @yourname"
          maxLength={100}
          autoComplete="off"
        />
        <p className="text-sm text-muted-foreground">
          Players pay you directly. Dimes only tracks who has paid.
        </p>
      </div>

      <TeamNameField />
      <FormError message={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create league"}
      </Button>
    </form>
  );
}
