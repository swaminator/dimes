import { describe, expect, it } from "vitest";
import { weekEnd, weekStart } from "./weeks";

describe("weeks", () => {
  it("starts on Monday", () => {
    expect(weekStart("2026-10-26")).toBe("2026-10-26"); // Monday
    expect(weekStart("2026-10-28")).toBe("2026-10-26"); // Wednesday
    expect(weekStart("2026-11-01")).toBe("2026-10-26"); // Sunday
    expect(weekStart("2026-11-02")).toBe("2026-11-02"); // next Monday
  });

  it("ends on Sunday, across a month boundary", () => {
    expect(weekEnd("2026-10-26")).toBe("2026-11-01");
  });
});
