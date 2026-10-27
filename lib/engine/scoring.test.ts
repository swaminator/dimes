import { describe, expect, it } from "vitest";
import { CATEGORIES, CATEGORY_BY_KEY, fieldsOf } from "./categories";
import { countGames, type GameLine, matchup, MIN_RATE_MINUTES, teamLine } from "./scoring";

const BOX = CATEGORY_BY_KEY.box_score;
const PER36 = CATEGORY_BY_KEY.per36;
const ADVANCED = CATEGORY_BY_KEY.advanced;
const SHOOTING = CATEGORY_BY_KEY.shooting;
const PAINT = CATEGORY_BY_KEY.paint;

// Every raw field any stat reads, like a real player_games row.
const ALL_FIELDS = [...new Set(CATEGORIES.flatMap((c) => c.stats.flatMap((s) => fieldsOf(s.formula))))];

/** A game with every raw field at 0 unless overridden. */
function game(playerId: number, gameDate: string, minutes: number, stats: Record<string, number | null> = {}): GameLine {
  const zeros = Object.fromEntries(ALL_FIELDS.map((f) => [f, 0]));
  return { playerId, gameDate, minutes, stats: { ...zeros, pts: 0, ...stats } };
}

/** Five players, each with one 36-minute game (180 team minutes). */
function team(firstId: number, stats: Record<string, number | null> = {}) {
  return [0, 1, 2, 3, 4].map((i) => game(firstId + i, "2026-10-27", 36, stats));
}

function line(games: GameLine[], category = BOX, captainId: number | null = null) {
  const playerIds = [...new Set(games.map((g) => g.playerId))];
  return teamLine(countGames(games, { playerIds, captainId }), category);
}

describe("categories", () => {
  it("has 8 categories of 7 stats with unique keys", () => {
    expect(CATEGORIES).toHaveLength(8);
    for (const category of CATEGORIES) {
      expect(category.stats).toHaveLength(7);
      expect(new Set(category.stats.map((s) => s.key)).size).toBe(7);
    }
  });
});

describe("countGames", () => {
  it("counts only each player's first 3 games of the week, by date", () => {
    const games = [
      game(1, "2026-10-30", 30, { pts: 40 }),
      game(1, "2026-10-26", 30, { pts: 10 }),
      game(1, "2026-10-28", 30, { pts: 10 }),
      game(1, "2026-10-29", 30, { pts: 10 }),
    ];
    const counted = countGames(games, { playerIds: [1] });
    expect(counted.map((g) => g.gameDate).sort()).toEqual(["2026-10-26", "2026-10-28", "2026-10-29"]);
  });

  it("ignores players who aren't in the lineup", () => {
    const counted = countGames([game(1, "2026-10-27", 30), game(99, "2026-10-27", 30)], { playerIds: [1] });
    expect(counted.map((g) => g.playerId)).toEqual([1]);
  });

  it("counts the Captain's games twice", () => {
    const games = [game(1, "2026-10-27", 30, { pts: 20 }), game(2, "2026-10-27", 30, { pts: 10 })];
    const result = line(games, BOX, 1);
    expect(result.stats.pts).toEqual({ status: "ok", value: 50 });
    expect(result.minutes).toBe(90);
    expect(result.points).toBe(50);
  });
});

describe("teamLine", () => {
  it("sums totals", () => {
    const result = line(team(1, { reb: 8, tov: 2 }));
    expect(result.stats.reb).toEqual({ status: "ok", value: 40 });
    expect(result.stats.tov).toEqual({ status: "ok", value: 10 });
  });

  it("computes per 36 from team totals and team minutes", () => {
    // 5 × 36 = 180 minutes, 5 × 18 = 90 points → 90 / 180 × 36 = 18
    const result = line(team(1, { pts: 18 }), PER36);
    expect(result.stats.pts36).toEqual({ status: "ok", value: 18 });
  });

  it("computes percentages from team makes and attempts", () => {
    const games = [
      game(1, "2026-10-27", 36, { ftm: 9, fta: 10 }),
      game(2, "2026-10-27", 36, { ftm: 0, fta: 2 }),
      ...team(3).slice(0, 3),
    ];
    expect(line(games, SHOOTING).stats.ft_pct).toEqual({ status: "ok", value: 0.75 });
  });

  it("weights per-game rates by minutes, so a 3-minute cameo barely moves them", () => {
    const games = [
      ...team(1, { net_rating: 0 }).slice(0, 4).map((g) => ({ ...g, minutes: 40 })),
      game(9, "2026-10-27", 3, { net_rating: 100 }),
    ];
    const value = line(games, ADVANCED).stats.net_rating;
    expect(value.status).toBe("ok");
    expect(value.value).toBeCloseTo((100 * 3) / 163);
  });

  it("forfeits rate stats under the minutes minimum, but not totals", () => {
    const games = [game(1, "2026-10-27", MIN_RATE_MINUTES - 1, { pts: 30, fta: 4, ftm: 4 })];
    expect(line(games, PER36).stats.pts36).toMatchObject({ status: "forfeit", reason: "min_minutes" });
    expect(line(games, SHOOTING).stats.fta).toEqual({ status: "ok", value: 4 });
  });

  it("forfeits a percentage with no attempts", () => {
    expect(line(team(1), SHOOTING).stats.pu_efg).toMatchObject({ status: "forfeit", reason: "no_attempts" });
  });

  it("treats assists with no turnovers as an infinite ratio, not a forfeit", () => {
    expect(line(team(1, { ast: 5, tov: 0 }), ADVANCED).stats.ast_to).toEqual({ status: "ok", value: Infinity });
  });

  it("is pending while any counted game is missing a field NBA.com hasn't published", () => {
    const games = [...team(1, { touches: 50 }).slice(0, 4), game(9, "2026-10-27", 36, { touches: null })];
    expect(line(games, CATEGORY_BY_KEY.playmaking).stats.touches).toEqual({ status: "pending", value: null });
    expect(line(games, BOX).stats.pts.status).toBe("ok");
  });
});

describe("matchup", () => {
  it("wins on more stats won, with lower-is-better stats reversed", () => {
    const a = line(team(1, { pts: 20, reb: 5, ast: 5, stl: 1, blk: 1, fg3m: 2, tov: 1 }));
    const b = line(team(11, { pts: 10, reb: 5, ast: 5, stl: 1, blk: 1, fg3m: 2, tov: 3 }));
    const result = matchup(a, b, BOX);
    expect(result.outcomes.find((o) => o.stat.key === "tov")?.winner).toBe("a");
    expect([result.wonA, result.wonB]).toEqual([2, 0]);
    expect(result).toMatchObject({ winner: "a", decidedBy: "stats", provisional: false });
  });

  it("gives a tied stat to nobody", () => {
    const result = matchup(line(team(1, { reb: 5 })), line(team(11, { reb: 5 })), BOX);
    expect(result.outcomes.find((o) => o.stat.key === "reb")?.winner).toBeNull();
  });

  it("gives the stat to the other team when one side forfeits, and to nobody when both do", () => {
    const shooters = line(team(1, { pu_fgm: 2, pu_fga: 5, pu_fg3m: 1 }), SHOOTING);
    const noPullUps = line(team(11), SHOOTING);
    expect(matchup(shooters, noPullUps, SHOOTING).outcomes.find((o) => o.stat.key === "pu_efg")?.winner).toBe("a");
    expect(matchup(noPullUps, noPullUps, SHOOTING).outcomes.find((o) => o.stat.key === "pu_efg")?.winner).toBeNull();
  });

  it("breaks a tie on stats won with total points, then seed", () => {
    // Same stats except points and turnovers: A wins points, B wins turnovers → 1–1.
    const a = line(team(1, { pts: 20, tov: 3 }));
    const b = line(team(11, { pts: 10, tov: 1 }));
    expect(matchup(a, b, BOX)).toMatchObject({ wonA: 1, wonB: 1, winner: "a", decidedBy: "points" });

    // Identical teams: only the seed separates them (seed 1 is highest).
    const twin = line(team(21, { pts: 10 }));
    expect(matchup(twin, twin, BOX, { a: 4, b: 1 })).toMatchObject({ winner: "b", decidedBy: "seed" });
    expect(matchup(twin, twin, BOX)).toMatchObject({ winner: null, decidedBy: null });
  });

  it("decides tiebreaks on Captain-doubled points", () => {
    const games = [game(1, "2026-10-27", 36, { pts: 10 }), game(2, "2026-10-27", 36, { pts: 15 })];
    const withCaptain = line(games, PAINT, 1); // 10×2 + 15 = 35
    const without = line(team(11, { pts: 6 }), PAINT); // 30
    expect(withCaptain.points).toBe(35);
    expect(without.points).toBe(30);
  });

  it("is provisional while a stat is pending", () => {
    const pending = line([...team(1).slice(0, 4), game(9, "2026-10-27", 36, { drives: null })], CATEGORY_BY_KEY.playmaking);
    const result = matchup(pending, line(team(11), CATEGORY_BY_KEY.playmaking), CATEGORY_BY_KEY.playmaking);
    expect(result.provisional).toBe(true);
    expect(result.outcomes.find((o) => o.stat.key === "drives")).toMatchObject({ pending: true, winner: null });
  });
});
