"use client";

import { useState, useTransition } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ScheduleKind } from "@/lib/draft";
import { startDraftAction } from "./actions";
import { ScheduleFields, type ScheduleFieldsValue, toLocalInput, toScheduleInput } from "./schedule-fields";

const OPTIONS: { kind: ScheduleKind; title: string; body: string }[] = [
  {
    kind: "official",
    title: "Official",
    body: "Pool revealed Thursday 9pm. Prices fall Sunday 9–10am, a $1 scramble until 2pm, then rosters lock.",
  },
  {
    kind: "demo",
    title: "Quick demo",
    body: "Pool revealed now. Prices start falling in 2 minutes and hit $1 ten minutes later, then a 3-minute scramble.",
  },
  {
    kind: "custom",
    title: "Custom",
    body: "Pick your own times. You can change them until prices start falling.",
  },
];

/** Defaults for a custom schedule: reveal now, prices start in 15 minutes, 1-hour Ticker, 15-minute scramble. */
function customDefaults(): ScheduleFieldsValue {
  const now = new Date();
  return {
    reveal: toLocalInput(now),
    start: toLocalInput(new Date(now.getTime() + 15 * 60_000)),
    tickerMinutes: 60,
    scrambleMinutes: 15,
  };
}

export function StartDraft({
  leagueId,
  teamCount,
  buyIn,
  next = false,
}: {
  leagueId: string;
  teamCount: number;
  buyIn: number;
  /** A previous draft has finished; this starts the next month's. */
  next?: boolean;
}) {
  const [kind, setKind] = useState<ScheduleKind>("official");
  const [custom, setCustom] = useState<ScheduleFieldsValue | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function choose(next: ScheduleKind) {
    setKind(next);
    // Defaults depend on the current time, so set them when Custom is picked, not during render.
    if (next === "custom" && !custom) setCustom(customDefaults());
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{next ? "Start the next draft" : "Start the draft"}</CardTitle>
        <CardDescription>
          Builds a 64-player pool from last week&apos;s stats and picks this month&apos;s 4 categories.
          Every team gets a ${buyIn} budget. {teamCount < 8 && `Only ${teamCount} of 8 teams have joined so far.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="sr-only">Schedule</legend>
          {OPTIONS.map((o) => (
            <label
              key={o.kind}
              className="flex cursor-pointer flex-col gap-1 rounded-lg border-2 border-white/10 p-4 has-checked:border-fire-orange"
            >
              <span className="flex items-center gap-2 font-display text-white">
                <input
                  type="radio"
                  name="schedule"
                  value={o.kind}
                  checked={kind === o.kind}
                  onChange={() => choose(o.kind)}
                  className="accent-fire-orange"
                />
                {o.title}
              </span>
              <span className="text-sm text-muted-foreground">{o.body}</span>
            </label>
          ))}
        </fieldset>

        {kind === "custom" && custom && <ScheduleFields value={custom} onChange={setCustom} />}

        <FormError message={error} />
        <div>
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await startDraftAction(
                  leagueId,
                  kind,
                  kind === "custom" && custom ? toScheduleInput(custom) : undefined,
                );
                setError(result.error);
              })
            }
          >
            {pending ? "Building the pool…" : "Start draft"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
