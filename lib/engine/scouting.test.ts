import { describe, expect, it } from "vitest";
import { CATEGORIES, fieldsOf } from "./categories";
import type { GameLine } from "./scoring";
import { scoutWeek } from "./scouting";

const ALL_FIELDS = [...new Set(CATEGORIES.flatMap((c) => c.stats.flatMap((s) => fieldsOf(s.formula))))];

function game(playerId: number, stats: Record<string, number>, minutes = 30, gameDate = "2026-10-21"): GameLine {
  return { playerId, gameDate, minutes, stats: { ...Object.fromEntries(ALL_FIELDS.map((f) => [f, 0])), ...stats } };
}

describe("scoutWeek", () => {
  it("grades the best player in a category near 100 and the worst near 0", () => {
    const games = [1, 2, 3, 4, 5].map((id) =>
      game(id, { deflections: id, charges_drawn: id, loose_balls: id, screen_assists: id, contested_shots: id, box_outs: id, stl: id }),
    );
    const scouting = scoutWeek(games);
    expect(scouting.get(5)!.grades.hustle).toBe(90);
    expect(scouting.get(1)!.grades.hustle).toBe(10);
  });

  it("flips lower-is-better stats", () => {
    const games = [game(1, { tov: 0 }), game(2, { tov: 6 })];
    const scouting = scoutWeek(games);
    expect(scouting.get(1)!.grades.box_score).toBeGreaterThan(scouting.get(2)!.grades.box_score);
  });

  it("applies the 3-game cap and reports the week line", () => {
    const games = ["2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23"].map((d) => game(1, { pts: 10 }, 30, d));
    const p = scoutWeek(games).get(1)!;
    expect(p).toMatchObject({ games: 3, minutes: 90, points: 30 });
    expect(p.stats.box_score.pts).toBe(30);
  });

  it("stores assists with no turnovers as a large finite number (JSON has no Infinity)", () => {
    const p = scoutWeek([game(1, { ast: 6, tov: 0 })]).get(1)!;
    expect(Number.isFinite(p.stats.advanced.ast_to)).toBe(true);
  });

  it("grades players with too few minutes against the regulars, not each other", () => {
    const games = [game(1, { pts: 30 }, 36), game(2, { pts: 10 }, 36), game(3, { pts: 20 }, 4)];
    const cameo = scoutWeek(games).get(3)!;
    expect(cameo.grades.box_score).toBeGreaterThan(0);
  });
});
