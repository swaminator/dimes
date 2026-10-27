import type { CSSProperties } from "react";

// The 8 categories from RULEBOOK.md §3, with a taste of their stats.
const CATEGORIES = [
  { name: "Box Score", stats: "PTS · REB · AST" },
  { name: "Per 36", stats: "Bench guys rise" },
  { name: "Advanced", stats: "TS% · PIE · NET" },
  { name: "Hustle", stats: "Charges · Deflections" },
  { name: "Playmaking", stats: "Touches · Drives" },
  { name: "Shooting", stats: "Pull-ups · Catch & shoot" },
  { name: "Paint", stats: "Post-ups · Rim D" },
  { name: "Motor", stats: "Miles run · Speed" },
];

/** The 8 weekly categories, lighting up one at a time like a slot machine. */
export function CategoryBoard() {
  return (
    <ul role="list" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {CATEGORIES.map((category, i) => (
        <li
          key={category.name}
          className="animate-lit rounded-lg border-2 border-white/10 bg-card p-4 [animation-delay:var(--lit-delay)]"
          style={{ "--lit-delay": `${i * 0.6}s` } as CSSProperties}
        >
          <p className="font-display text-base text-white">{category.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{category.stats}</p>
        </li>
      ))}
    </ul>
  );
}
