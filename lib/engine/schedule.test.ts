import { describe, expect, it } from "vitest";
import { customSchedule, presetSchedule } from "./schedule";

const NOW = new Date("2026-10-27T18:00:00Z"); // Tuesday 2pm ET
const in_ = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

describe("presetSchedule", () => {
  it("official: all on Sunday: noon reveal, a 60-minute Ticker 1–2pm, a 6pm lock (Eastern)", () => {
    const s = presetSchedule("official", NOW, "America/New_York");
    expect(s.revealAt.toISOString()).toBe("2026-11-01T17:00:00.000Z"); // Sun 11/1 noon EST
    expect(s.tickerStartAt.toISOString()).toBe("2026-11-01T18:00:00.000Z"); // 1pm
    expect(s.tickerEndAt.toISOString()).toBe("2026-11-01T19:00:00.000Z"); // 2pm
    expect(s.lockAt.toISOString()).toBe("2026-11-01T23:00:00.000Z"); // 6pm
  });

  it("official: uses today when it's Sunday morning, next week once the noon reveal has passed", () => {
    const sundayMorning = new Date("2026-11-01T15:00:00Z"); // 10am EST
    expect(presetSchedule("official", sundayMorning, "America/New_York").tickerStartAt.toISOString()).toBe("2026-11-01T18:00:00.000Z");
    const sundayAfternoon = new Date("2026-11-01T18:30:00Z"); // 1:30pm EST
    expect(presetSchedule("official", sundayAfternoon, "America/New_York").tickerStartAt.toISOString()).toBe("2026-11-08T18:00:00.000Z");
  });

  it("demo: reveal now, 10-minute Ticker in 2 minutes, 3-minute scramble", () => {
    const s = presetSchedule("demo", NOW, "America/New_York");
    expect([s.revealAt, s.tickerStartAt, s.tickerEndAt, s.lockAt]).toEqual([NOW, in_(2), in_(12), in_(15)]);
  });
});

describe("customSchedule", () => {
  const base = { revealAt: NOW, tickerStartAt: in_(30), tickerMinutes: 60, scrambleMinutes: 15 };

  it("builds the end and lock times from the lengths", () => {
    expect(customSchedule(base, NOW)).toEqual({ revealAt: NOW, tickerStartAt: in_(30), tickerEndAt: in_(90), lockAt: in_(105) });
  });

  it("treats a reveal in the past as now", () => {
    expect(customSchedule({ ...base, revealAt: in_(-60) }, NOW)?.revealAt).toEqual(NOW);
  });

  it("rejects a start in the past, a reveal after the start, or lengths out of range", () => {
    expect(customSchedule({ ...base, tickerStartAt: in_(-1) }, NOW)).toBeNull();
    expect(customSchedule({ ...base, revealAt: in_(31) }, NOW)).toBeNull();
    expect(customSchedule({ ...base, tickerMinutes: 5 }, NOW)).toBeNull();
    expect(customSchedule({ ...base, tickerMinutes: 601 }, NOW)).toBeNull();
    expect(customSchedule({ ...base, scrambleMinutes: 0 }, NOW)).toBeNull();
    expect(customSchedule({ ...base, tickerMinutes: 30.5 }, NOW)).toBeNull();
  });
});
