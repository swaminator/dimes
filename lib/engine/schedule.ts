/** Draft schedules (RULEBOOK §6). Pure: pass `now` in. */

import { addDays, zonedDay, zonedTime } from "../time";
import type { Schedule } from "./ticker";

export type ScheduleKind = "official" | "demo" | "custom";

/** A commissioner-chosen schedule. */
export type CustomSchedule = {
  revealAt: Date;
  tickerStartAt: Date;
  /** How long prices take to fall from opening to $1. */
  tickerMinutes: number;
  /** How long the $1 scramble runs before rosters lock. */
  scrambleMinutes: number;
};

export const TICKER_MINUTES = { min: 10, max: 600 };
export const SCRAMBLE_MINUTES = { min: 1, max: 480 };

/**
 * Official: Thursday 9pm reveal, a 60-minute Ticker Sunday 9–10am, a 4-hour scramble
 * and a 2pm lock, for the first Sunday whose reveal is still ahead. Demo: reveal now,
 * a 10-minute Ticker in 2 minutes, then a 3-minute scramble.
 */
export function presetSchedule(kind: "official" | "demo", now: Date, timeZone: string): Schedule {
  if (kind === "demo") {
    const start = new Date(now.getTime() + 2 * 60_000);
    const end = new Date(start.getTime() + 10 * 60_000);
    return { revealAt: now, tickerStartAt: start, tickerEndAt: end, lockAt: new Date(end.getTime() + 3 * 60_000) };
  }
  const today = zonedDay(now, timeZone);
  let sunday = addDays(today, (7 - new Date(`${today}T00:00:00Z`).getUTCDay()) % 7);
  if (zonedTime(addDays(sunday, -3), 21, 0, timeZone) <= now) sunday = addDays(sunday, 7);
  return {
    revealAt: zonedTime(addDays(sunday, -3), 21, 0, timeZone),
    tickerStartAt: zonedTime(sunday, 9, 0, timeZone),
    tickerEndAt: zonedTime(sunday, 10, 0, timeZone),
    lockAt: zonedTime(sunday, 14, 0, timeZone),
  };
}

/**
 * Draft times for a custom schedule, or null if it's invalid: prices must start in
 * the future, after the reveal, with lengths in range. A reveal in the past means now.
 */
export function customSchedule(input: CustomSchedule, now: Date): Schedule | null {
  const { tickerMinutes: t, scrambleMinutes: s } = input;
  const valid =
    Number.isInteger(t) && t >= TICKER_MINUTES.min && t <= TICKER_MINUTES.max &&
    Number.isInteger(s) && s >= SCRAMBLE_MINUTES.min && s <= SCRAMBLE_MINUTES.max &&
    input.tickerStartAt.getTime() > now.getTime() &&
    input.revealAt.getTime() <= input.tickerStartAt.getTime();
  if (!valid) return null;
  const tickerEndAt = new Date(input.tickerStartAt.getTime() + t * 60_000);
  return {
    revealAt: input.revealAt < now ? now : input.revealAt,
    tickerStartAt: input.tickerStartAt,
    tickerEndAt,
    lockAt: new Date(tickerEndAt.getTime() + s * 60_000),
  };
}
