import { cn } from "@/lib/utils";

/**
 * How Swiss pairing plays out for 8 teams over weeks 1–3, then the final.
 * Each box is a group of teams with the same record playing each other.
 */
const ROUNDS = [
  {
    week: "WK 1",
    title: "Random draw",
    groups: [{ record: "0–0", games: 4, note: "All 8 teams" }],
  },
  {
    week: "WK 2",
    title: "Same record",
    groups: [
      { record: "1–0", games: 2, note: "Winners" },
      { record: "0–1", games: 2, note: "Losers" },
    ],
  },
  {
    week: "WK 3",
    title: "Same record again",
    groups: [
      { record: "2–0", games: 1, note: "The semifinal", hot: true },
      { record: "1–1", games: 2, note: "Still alive" },
      { record: "0–2", games: 1, note: "Pride" },
    ],
  },
  {
    week: "WK 4",
    title: "Final",
    groups: [
      { record: "3–0 vs best 2–1", games: 1, note: "For the monthly title", hot: true },
      { record: "Everyone else", games: 0, note: "Bounty Week: all-play for bonus cash" },
    ],
  },
];

export function SwissBracket() {
  return (
    <ol role="list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {ROUNDS.map((round) => (
        <li key={round.week} className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-white/10">
          <div>
            <p className="text-led text-xs">{round.week}</p>
            <p className="mt-1 font-display text-white">{round.title}</p>
          </div>
          <ul role="list" className="flex flex-col gap-2">
            {round.groups.map((g) => (
              <li
                key={g.record}
                className={cn(
                  "rounded-lg p-3 ring-1",
                  g.hot ? "bg-fire-orange/10 ring-fire-orange/60" : "bg-ink/60 ring-white/10",
                )}
              >
                <p className="font-display text-sm text-white tabular-nums">{g.record}</p>
                <p className="text-sm text-muted-foreground">
                  {g.games > 0 && `${g.games} ${g.games === 1 ? "game" : "games"} · `}
                  {g.note}
                </p>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
