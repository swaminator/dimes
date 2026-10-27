/**
 * The 8 weekly categories and their 7 stats (RULEBOOK §3). Raw field names match
 * player_games.stats, written by the ingest (ingest/src/dimes_ingest/sources.py).
 */

/** How a stat turns a team's counted games into one number. */
export type StatFormula =
  /** Sum of a field. */
  | { kind: "total"; field: string }
  /** Team total ÷ team minutes × 36. */
  | { kind: "per36"; field: string }
  /**
   * Σ(numerator terms) ÷ Σ(denominator terms), each term a field × weight.
   * With a zero denominator the team loses the stat ("no attempts means a loss"),
   * unless zeroDenominator is "infinite" (e.g. assists with no turnovers).
   */
  | {
      kind: "ratio";
      numerator: Term[];
      denominator: Term[];
      scale?: number;
      zeroDenominator?: "loss" | "infinite";
    }
  /** Average of a per-game rate, weighted by minutes. */
  | { kind: "weighted"; field: string };

export type Term = { field: string; weight?: number };

export type StatDef = {
  key: string;
  label: string;
  /** Short label for tight layouts. */
  short: string;
  formula: StatFormula;
  lowerIsBetter?: boolean;
  /** How to display the value. */
  format: "int" | "decimal" | "pct" | "ratio";
};

export type CategoryKey =
  | "box_score"
  | "per36"
  | "advanced"
  | "hustle"
  | "playmaking"
  | "shooting"
  | "paint"
  | "motor";

export type CategoryDef = { key: CategoryKey; name: string; stats: StatDef[] };

const total = (key: string, label: string, short: string, field = key): StatDef => ({
  key,
  label,
  short,
  formula: { kind: "total", field },
  format: "int",
});

const per36 = (key: string, label: string, short: string, field: string): StatDef => ({
  key,
  label,
  short,
  formula: { kind: "per36", field },
  format: "decimal",
});

const pct = (key: string, label: string, short: string, made: Term[], attempts: Term[]): StatDef => ({
  key,
  label,
  short,
  formula: { kind: "ratio", numerator: made, denominator: attempts },
  format: "pct",
});

const weighted = (key: string, label: string, short: string, field = key): StatDef => ({
  key,
  label,
  short,
  formula: { kind: "weighted", field },
  format: "decimal",
});

/** eFG% = (FGM + 0.5 × 3PM) ÷ FGA */
const efg = (key: string, label: string, short: string, prefix: string): StatDef =>
  pct(key, label, short, [{ field: `${prefix}_fgm` }, { field: `${prefix}_fg3m`, weight: 0.5 }], [{ field: `${prefix}_fga` }]);

export const CATEGORIES: CategoryDef[] = [
  {
    key: "box_score",
    name: "Box Score",
    stats: [
      total("pts", "Points", "PTS"),
      total("reb", "Rebounds", "REB"),
      total("ast", "Assists", "AST"),
      total("stl", "Steals", "STL"),
      total("blk", "Blocks", "BLK"),
      total("fg3m", "3-pointers made", "3PM"),
      { ...total("tov", "Turnovers", "TOV"), lowerIsBetter: true },
    ],
  },
  {
    key: "per36",
    name: "Per 36",
    stats: [
      per36("pts36", "Points per 36", "PTS/36", "pts"),
      per36("reb36", "Rebounds per 36", "REB/36", "reb"),
      per36("ast36", "Assists per 36", "AST/36", "ast"),
      per36("stl36", "Steals per 36", "STL/36", "stl"),
      per36("blk36", "Blocks per 36", "BLK/36", "blk"),
      per36("fg3m36", "3-pointers per 36", "3PM/36", "fg3m"),
      { ...per36("tov36", "Turnovers per 36", "TOV/36", "tov"), lowerIsBetter: true },
    ],
  },
  {
    key: "advanced",
    name: "Advanced",
    stats: [
      // TS% = PTS ÷ (2 × (FGA + 0.44 × FTA))
      pct("ts_pct", "True shooting %", "TS%", [{ field: "pts" }], [{ field: "fga", weight: 2 }, { field: "fta", weight: 0.88 }]),
      {
        key: "ast_to",
        label: "Assist-to-turnover ratio",
        short: "AST/TO",
        formula: { kind: "ratio", numerator: [{ field: "ast" }], denominator: [{ field: "tov" }], zeroDenominator: "infinite" },
        format: "ratio",
      },
      { ...weighted("reb_pct", "Rebound %", "REB%"), format: "pct" },
      { ...weighted("oreb_pct", "Offensive rebound %", "OREB%"), format: "pct" },
      weighted("net_rating", "Net rating", "NET"),
      { ...weighted("pie", "PIE", "PIE"), format: "pct" },
      // NBA turnover ratio = TOV × 100 ÷ (FGA + 0.44 × FTA + AST + TOV)
      {
        key: "tov_ratio",
        label: "Turnover ratio",
        short: "TOV RATIO",
        formula: {
          kind: "ratio",
          numerator: [{ field: "tov" }],
          denominator: [{ field: "fga" }, { field: "fta", weight: 0.44 }, { field: "ast" }, { field: "tov" }],
          scale: 100,
        },
        format: "decimal",
        lowerIsBetter: true,
      },
    ],
  },
  {
    key: "hustle",
    name: "Hustle",
    stats: [
      total("deflections", "Deflections", "DEFL"),
      total("charges_drawn", "Charges drawn", "CHG"),
      total("loose_balls", "Loose balls recovered", "LOOSE"),
      total("screen_assists", "Screen assists", "SCR AST"),
      total("contested_shots", "Contested shots", "CONT"),
      total("box_outs", "Box outs", "BOX"),
      total("stl", "Steals", "STL"),
    ],
  },
  {
    key: "playmaking",
    name: "Playmaking",
    stats: [
      total("potential_ast", "Potential assists", "POT AST"),
      total("ast_pts_created", "Assist points created", "AST PTS"),
      total("secondary_ast", "Secondary assists", "2ND AST"),
      total("touches", "Touches", "TOUCH"),
      total("drives", "Drives", "DRV"),
      total("paint_touches", "Paint touches", "PAINT T"),
      total("ast", "Assists", "AST"),
    ],
  },
  {
    key: "shooting",
    name: "Shooting",
    stats: [
      total("cs_fg3m", "Catch-and-shoot 3PM", "C&S 3PM"),
      total("pu_fg3m", "Pull-up 3PM", "PU 3PM"),
      efg("cs_efg", "Catch-and-shoot eFG%", "C&S eFG", "cs"),
      efg("pu_efg", "Pull-up eFG%", "PU eFG", "pu"),
      pct("ft_pct", "Free throw %", "FT%", [{ field: "ftm" }], [{ field: "fta" }]),
      pct("ra_pct", "Restricted-area FG%", "RIM FG%", [{ field: "ra_fgm" }], [{ field: "ra_fga" }]),
      total("fta", "Free throws attempted", "FTA"),
    ],
  },
  {
    key: "paint",
    name: "Paint",
    stats: [
      total("pts_paint", "Points in the paint", "PITP"),
      total("pts_2nd_chance", "Second-chance points", "2ND PTS"),
      total("post_touches", "Post-ups", "POST"),
      total("oreb", "Offensive rebounds", "OREB"),
      total("reb_contest", "Contested rebounds", "CONT REB"),
      total("blk", "Blocks", "BLK"),
      {
        ...pct("rim_dfg_pct", "Opponent FG% at the rim", "OPP RIM%", [{ field: "rim_dfgm" }], [{ field: "rim_dfga" }]),
        lowerIsBetter: true,
      },
    ],
  },
  {
    key: "motor",
    name: "Motor",
    stats: [
      { ...total("dist_miles", "Miles run", "MILES"), format: "decimal" },
      weighted("avg_speed", "Average speed", "MPH"),
      { ...total("dist_miles_def", "Defensive miles run", "DEF MI"), format: "decimal" },
      { ...total("min", "Minutes played", "MIN"), format: "decimal" },
      total("pts_fb", "Fast-break points", "FB PTS"),
      total("pts_off_tov", "Points off turnovers", "PTS OFF TO"),
      total("reb_chances", "Rebound chances", "REB CH"),
    ],
  },
];

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<
  CategoryKey,
  CategoryDef
>;

/** Raw fields a stat reads (used to tell "not published yet" apart from a real value). */
export function fieldsOf(formula: StatFormula): string[] {
  switch (formula.kind) {
    case "total":
    case "per36":
    case "weighted":
      return [formula.field];
    case "ratio":
      return [...formula.numerator, ...formula.denominator].map((t) => t.field);
  }
}

export function isRateStat(stat: StatDef) {
  return stat.formula.kind !== "total";
}
