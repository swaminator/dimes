"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/components/form-error";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteLeagueAction, type DeleteLeagueState } from "./actions";

/** "Delete league…" button that opens a loud warning modal with a type-the-name confirmation. */
export function DeleteLeagueForm({
  leagueId,
  leagueName,
  teamCount,
}: {
  leagueId: string;
  leagueName: string;
  teamCount: number;
}) {
  const [state, action, pending] = useActionState<DeleteLeagueState, FormData>(
    deleteLeagueAction.bind(null, leagueId),
    {},
  );
  const [typed, setTyped] = useState("");

  return (
    <AlertDialog onOpenChange={(open) => !open && setTyped("")}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>Delete league…</AlertDialogTrigger>

      <AlertDialogContent className="max-w-[calc(100%-2rem)] gap-0 overflow-hidden bg-ink p-0 ring-4 ring-destructive shadow-[8px_8px_0_black,0_0_60px_-10px_var(--color-destructive)] data-[size=default]:max-w-md data-[size=default]:sm:max-w-md">
        {/* Hazard stripes */}
        <div aria-hidden="true" className="h-4 bg-[repeating-linear-gradient(45deg,var(--color-fire-yellow)_0_14px,var(--color-ink)_14px_28px)]" />

        <div className="flex flex-col items-center gap-4 p-6 text-center">
          <WarningSign />
          <AlertDialogTitle className="font-display text-2xl text-destructive sm:text-3xl">
            Danger zone
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base text-pretty text-foreground">
            You&apos;re about to delete <span className="font-semibold text-fire-yellow">{leagueName}</span>.
          </AlertDialogDescription>

          <ul role="list" className="w-full rounded-lg bg-destructive/10 p-4 text-left text-sm text-foreground ring-1 ring-destructive/40">
            <li>
              ✖ {teamCount === 1 ? "Its only team is wiped" : `All ${teamCount} teams and their names are wiped`}
            </li>
            <li className="mt-1">✖ Every manager loses the league, for good</li>
            <li className="mt-1">✖ There is no undo</li>
          </ul>

          <form action={action} className="flex w-full flex-col gap-2 text-left">
            <Label htmlFor="confirmName">
              Type <span className="font-semibold text-foreground">{leagueName}</span> to confirm
            </Label>
            <Input
              id="confirmName"
              name="confirmName"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoFocus
            />
            <FormError message={state.error} />
            <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialogCancel>Keep my league</AlertDialogCancel>
              <Button
                type="submit"
                disabled={pending || typed !== leagueName}
                className="bg-destructive from-destructive via-destructive to-destructive font-display text-white"
              >
                {pending ? "Deleting…" : "Delete forever"}
              </Button>
            </div>
          </form>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function WarningSign() {
  return (
    <svg viewBox="0 0 64 56" aria-hidden="true" className="size-20 animate-blink drop-shadow-[0_0_18px_var(--color-destructive)]">
      <path d="M32 3 61 53H3Z" fill="var(--color-fire-yellow)" stroke="var(--color-ink)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 20v16" stroke="var(--color-ink)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="32" cy="45" r="3.5" fill="var(--color-ink)" />
    </svg>
  );
}
