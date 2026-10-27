import type { StatDef } from "./categories";
import type { StatResult } from "./scoring";

/** Display a stat value: "42", "18.3", "56.2%", "2.40", "∞", or a status word. */
export function formatStat(stat: StatDef, result: StatResult): string {
  if (result.status === "pending") return "…";
  if (result.status === "forfeit") return result.reason === "min_minutes" ? "<150 MIN" : "NO ATT";
  const v = result.value;
  if (v === Infinity) return "∞";
  switch (stat.format) {
    case "int":
      return Math.round(v).toString();
    case "decimal":
      return v.toFixed(1);
    case "pct":
      return `${(v * 100).toFixed(1)}%`;
    case "ratio":
      return v.toFixed(2);
  }
}
