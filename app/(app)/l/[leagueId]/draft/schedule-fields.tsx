"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ScheduleInput } from "./actions";

const TICKER_OPTIONS = [10, 15, 30, 60, 120, 240, 600];
const SCRAMBLE_OPTIONS = [1, 3, 5, 15, 30, 60, 240];

/** Form state: datetime-local strings in the browser's time zone. */
export type ScheduleFieldsValue = {
  reveal: string;
  start: string;
  tickerMinutes: number;
  scrambleMinutes: number;
};

/** "YYYY-MM-DDTHH:MM" in the browser's time zone, for <input type="datetime-local">. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toScheduleInput(v: ScheduleFieldsValue): ScheduleInput {
  return {
    revealAt: new Date(v.reveal).toISOString(),
    tickerStartAt: new Date(v.start).toISOString(),
    tickerMinutes: v.tickerMinutes,
    scrambleMinutes: v.scrambleMinutes,
  };
}

function minutesLabel(m: number) {
  return m < 60 ? `${m} min` : `${m / 60} hr`;
}

export function ScheduleFields({
  value,
  onChange,
}: {
  value: ScheduleFieldsValue;
  onChange: (value: ScheduleFieldsValue) => void;
}) {
  const start = new Date(value.start);
  const end = new Date(start.getTime() + value.tickerMinutes * 60_000);
  const lock = new Date(end.getTime() + value.scrambleMinutes * 60_000);
  const at = (d: Date) =>
    Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor="reveal">Reveal the pool</Label>
        <Input
          id="reveal"
          type="datetime-local"
          value={value.reveal}
          onChange={(e) => onChange({ ...value, reveal: e.target.value })}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="start">Prices start falling</Label>
        <Input
          id="start"
          type="datetime-local"
          value={value.start}
          onChange={(e) => onChange({ ...value, start: e.target.value })}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="tickerMinutes">Prices reach $1 after</Label>
        <select
          id="tickerMinutes"
          value={value.tickerMinutes}
          onChange={(e) => onChange({ ...value, tickerMinutes: Number(e.target.value) })}
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
        >
          {TICKER_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {minutesLabel(m)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="scrambleMinutes">Then the $1 scramble lasts</Label>
        <select
          id="scrambleMinutes"
          value={value.scrambleMinutes}
          onChange={(e) => onChange({ ...value, scrambleMinutes: Number(e.target.value) })}
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
        >
          {SCRAMBLE_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {minutesLabel(m)}
            </option>
          ))}
        </select>
      </div>
      <p className="text-sm text-muted-foreground sm:col-span-2">
        Prices hit $1 at {at(end)}. Rosters lock at {at(lock)}. Prices drop 60 times along the way.
      </p>
    </div>
  );
}
