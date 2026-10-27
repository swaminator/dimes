"use client";

import { useState, useTransition } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import type { Schedule } from "@/lib/engine/ticker";
import { rescheduleAction } from "./actions";
import { ScheduleFields, type ScheduleFieldsValue, toLocalInput, toScheduleInput } from "./schedule-fields";

const MINUTE = 60_000;

/** Commissioner only, until prices start falling: change the draft's times. */
export function ReschedulePanel({ leagueId, cycleId, schedule }: { leagueId: string; cycleId: string; schedule: Schedule }) {
  const [value, setValue] = useState<ScheduleFieldsValue | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!value) {
    return (
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setValue({
              reveal: toLocalInput(schedule.revealAt),
              start: toLocalInput(schedule.tickerStartAt),
              tickerMinutes: Math.round((schedule.tickerEndAt.getTime() - schedule.tickerStartAt.getTime()) / MINUTE),
              scrambleMinutes: Math.round((schedule.lockAt.getTime() - schedule.tickerEndAt.getTime()) / MINUTE),
            })
          }
        >
          Change schedule
        </Button>
      </div>
    );
  }

  return (
    <section aria-label="Change schedule" className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-white/10">
      <h2 className="font-display text-sm text-fire-yellow">Change schedule</h2>
      <ScheduleFields value={value} onChange={setValue} />
      <FormError message={error} />
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await rescheduleAction(leagueId, cycleId, toScheduleInput(value));
              setError(result.error);
              if (!result.error) setValue(null);
            })
          }
        >
          {pending ? "Saving…" : "Save schedule"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setValue(null)}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
