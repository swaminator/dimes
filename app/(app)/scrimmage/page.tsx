import type { Metadata } from "next";
import { Suspense } from "react";
import { MatchupBoard } from "@/components/matchup-board";
import { requireUser } from "@/lib/auth";
import { CATEGORIES, CATEGORY_BY_KEY, type CategoryKey } from "@/lib/engine/categories";
import { countGames, matchup, teamLine } from "@/lib/engine/scoring";
import { weeksWithGames, weekGames, weekPlayers, type WeekPlayer } from "@/lib/games";
import { ScrimmageControls } from "./scrimmage-controls";

export const metadata: Metadata = { title: "Scrimmage" };

export default function ScrimmagePage(props: PageProps<"/scrimmage">) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="arcade-italic text-ice text-3xl">Scrimmage</h1>
        <p className="mt-2 text-pretty text-muted-foreground">
          Pit any two lineups against each other on real stats, scored exactly like a league
          week.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Scrimmage searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Scrimmage({ searchParams }: Pick<PageProps<"/scrimmage">, "searchParams">) {
  await requireUser("/scrimmage");
  const params = await searchParams;
  const weeks = await weeksWithGames();
  if (weeks.length === 0) {
    return <p className="text-muted-foreground">No NBA games ingested yet. Run the stats ingest first.</p>;
  }

  const week = typeof params.week === "string" && weeks.includes(params.week) ? params.week : weeks[0];
  const cat = typeof params.cat === "string" && params.cat in CATEGORY_BY_KEY ? (params.cat as CategoryKey) : "box_score";
  const players = await weekPlayers(week);
  const byId = new Map(players.map((p) => [p.id, p]));
  const a = parseLineup(params.a, params.ac, byId);
  const b = parseLineup(params.b, params.bc, byId);

  const initial = { week, cat, a, b };
  const categories = CATEGORIES.map(({ key, name }) => ({ key, name }));
  const controls = <ScrimmageControls weeks={weeks} categories={categories} players={players} initial={initial} />;
  if (!a.ids.length || !b.ids.length) return controls;

  const category = CATEGORY_BY_KEY[cat];
  const games = await weekGames(week);
  const lineA = teamLine(countGames(games, { playerIds: a.ids, captainId: a.captain }), category);
  const lineB = teamLine(countGames(games, { playerIds: b.ids, captainId: b.captain }), category);
  const result = matchup(lineA, lineB, category);
  const roster = (ids: number[]) => ids.map((id) => byId.get(id)!);

  return (
    <div className="flex flex-col gap-8">
      {/* key: reset the pickers when the URL changes (e.g. Random lineups). */}
      <div key={JSON.stringify(initial)}>{controls}</div>
      <MatchupBoard
        category={category}
        result={result}
        a={{ name: "Team A", line: lineA, captainId: a.captain, players: roster(a.ids) }}
        b={{ name: "Team B", line: lineB, captainId: b.captain, players: roster(b.ids) }}
      />
    </div>
  );
}

/** Player ids from "1,2,3" that played this week (max 5, no duplicates), plus a captain among them. */
function parseLineup(ids: unknown, captain: unknown, players: Map<number, WeekPlayer>) {
  const list = typeof ids === "string" ? ids.split(",").map(Number) : [];
  const valid = [...new Set(list.filter((id) => players.has(id)))].slice(0, 5);
  const captainId = Number(captain);
  return { ids: valid, captain: valid.includes(captainId) ? captainId : null };
}
