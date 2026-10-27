import { describe, expect, it } from "vitest";
import { addDays, zonedDay, zonedTime } from "./time";

describe("zonedTime", () => {
  it("handles daylight and standard time in New York", () => {
    expect(zonedTime("2026-10-25", 9, 0, "America/New_York").toISOString()).toBe("2026-10-25T13:00:00.000Z"); // EDT
    expect(zonedTime("2026-11-22", 9, 0, "America/New_York").toISOString()).toBe("2026-11-22T14:00:00.000Z"); // EST
    expect(zonedTime("2026-11-22", 23, 0, "America/Los_Angeles").toISOString()).toBe("2026-11-23T07:00:00.000Z");
  });

  it("round-trips the zoned day", () => {
    expect(zonedDay(new Date("2026-11-23T03:00:00Z"), "America/New_York")).toBe("2026-11-22");
    expect(addDays("2026-10-29", 3)).toBe("2026-11-01");
  });
});
