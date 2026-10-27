import type { CategoryDef } from "@/lib/engine/categories";
import { formatStat } from "@/lib/engine/format";
import { GAME_CAP, type MatchupResult, type Side, type TeamLine } from "@/lib/engine/scoring";
import { cn } from "@/lib/utils";

type TeamInfo = {
  name: string;
  line: TeamLine;
  captainId: number | null;
  /** Lineup in display order, including players with no games this week. */
  players: { id: number; name: string; team: string }[];
};

/** A head-to-head result: score, the 7 stats side by side, and each lineup's counted games. */
export function MatchupBoard({
  category,
  result,
  a,
  b,
}: {
  category: CategoryDef;
  result: MatchupResult;
  a: TeamInfo;
  b: TeamInfo;
}) {
  const winnerName = result.winner === "a" ? a.name : result.winner === "b" ? b.name : null;

  return (
    <section aria-label="Matchup result" className="arcade-panel flex flex-col gap-6 p-5 sm:p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="font-pixel text-[0.625rem] tracking-wide text-neon-cyan">
          {category.name.toUpperCase()} · WIN MORE OF 7 STATS
        </p>
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4">
          <TeamName name={a.name} highlight={result.winner === "a"} />
          <p className="text-led text-3xl tabular-nums sm:text-4xl">
            {result.wonA}–{result.wonB}
          </p>
          <TeamName name={b.name} highlight={result.winner === "b"} />
        </div>
        <p className="text-sm text-muted-foreground">
          {winnerName
            ? `${winnerName} ${result.provisional ? "leads" : "wins"}${
                result.decidedBy === "points" ? " on total points" : result.decidedBy === "seed" ? " on seed" : ""
              }.`
            : "Dead even."}
          {result.provisional && " Some stats are waiting on NBA.com tracking data, so this can still change."}
        </p>
      </div>

      <table className="w-full text-sm">
        <thead className="sr-only">
          <tr>
            <th>{a.name}</th>
            <th>Stat</th>
            <th>{b.name}</th>
          </tr>
        </thead>
        <tbody>
          {result.outcomes.map((o) => (
            <tr key={o.stat.key} className="border-t border-white/10">
              <StatCell side="a" winner={o.winner} value={formatStat(o.stat, o.a)} />
              <td className="py-2 text-center">
                <p className="font-pixel text-[0.5625rem] text-muted-foreground">
                  {o.stat.short}
                  {o.stat.lowerIsBetter && " ↓"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground max-sm:hidden">{o.stat.label}</p>
              </td>
              <StatCell side="b" winner={o.winner} value={formatStat(o.stat, o.b)} />
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid gap-4 sm:grid-cols-2">
        <CountedGames team={a} />
        <CountedGames team={b} />
      </div>
    </section>
  );
}

function TeamName({ name, highlight }: { name: string; highlight: boolean }) {
  return (
    <p className={cn("font-display text-base text-balance sm:text-lg", highlight ? "text-fire-yellow" : "text-white")}>
      {name}
    </p>
  );
}

function StatCell({ side, winner, value }: { side: Side; winner: Side | null; value: string }) {
  const won = winner === side;
  return (
    <td className={cn("w-1/3 py-2 tabular-nums", side === "a" ? "text-left" : "text-right")}>
      <span
        className={cn(
          "inline-block rounded-md px-2 py-1 font-display",
          won ? "bg-fire-orange text-ink shadow-[2px_2px_0_var(--color-ink)]" : "text-muted-foreground",
        )}
      >
        {value}
      </span>
    </td>
  );
}

function CountedGames({ team }: { team: TeamInfo }) {
  const gamesBy = new Map<number, number>();
  for (const g of team.line.games) gamesBy.set(g.playerId, (gamesBy.get(g.playerId) ?? 0) + 1);

  return (
    <div className="rounded-lg bg-ink/60 p-3 ring-1 ring-white/10">
      <p className="font-pixel text-[0.5625rem] text-muted-foreground">
        {team.name.toUpperCase()} · {Math.round(team.line.minutes)} MIN · {Math.round(team.line.points)} PTS
      </p>
      <ul role="list" className="mt-2 flex flex-col gap-1 text-sm">
        {team.players.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2">
            <span className="truncate">
              {p.id === team.captainId && <span className="text-fire-yellow">★ </span>}
              {p.name} <span className="text-muted-foreground">{p.team}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {gamesBy.get(p.id) ?? 0}/{GAME_CAP} games
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
