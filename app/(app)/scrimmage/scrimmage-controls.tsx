"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CategoryKey } from "@/lib/engine/categories";

const ROSTER_SIZE = 5;

type Player = { id: number; name: string; team: string; games: number; points: number };
type Lineup = { ids: number[]; captain: number | null };

export type ScrimmageParams = {
  week: string;
  cat: CategoryKey;
  a: Lineup;
  b: Lineup;
};

export function scrimmageHref({ week, cat, a, b }: ScrimmageParams) {
  const params = new URLSearchParams({ week, cat, a: a.ids.join(","), b: b.ids.join(",") });
  if (a.captain) params.set("ac", String(a.captain));
  if (b.captain) params.set("bc", String(b.captain));
  return `/scrimmage?${params}`;
}

export function ScrimmageControls({
  weeks,
  categories,
  players,
  initial,
}: {
  weeks: string[];
  categories: { key: CategoryKey; name: string }[];
  players: Player[];
  initial: ScrimmageParams;
}) {
  const router = useRouter();
  const [cat, setCat] = useState(initial.cat);
  const [a, setA] = useState(initial.a);
  const [b, setB] = useState(initial.b);
  const taken = new Set([...a.ids, ...b.ids]);

  function play(next: Partial<ScrimmageParams> = {}) {
    router.push(scrimmageHref({ week: initial.week, cat, a, b, ...next }));
  }

  function randomLineups() {
    // Pick from the top 60 scorers so demos look like real fantasy teams.
    const pool = [...players.slice(0, 60)].sort(() => Math.random() - 0.5);
    const nextA = { ids: pool.slice(0, ROSTER_SIZE).map((p) => p.id), captain: pool[0]?.id ?? null };
    const nextB = { ids: pool.slice(ROSTER_SIZE, ROSTER_SIZE * 2).map((p) => p.id), captain: pool[ROSTER_SIZE]?.id ?? null };
    setA(nextA);
    setB(nextB);
    play({ a: nextA, b: nextB });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="week">Week</Label>
          <select
            id="week"
            value={initial.week}
            onChange={(e) => router.push(scrimmageHref({ week: e.target.value, cat, a, b }))}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            {weeks.map((w) => (
              <option key={w} value={w}>
                Week of {w}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            value={cat}
            onChange={(e) => {
              const next = e.target.value as CategoryKey;
              setCat(next);
              play({ cat: next });
            }}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <LineupPicker label="Team A" lineup={a} onChange={setA} players={players} taken={taken} />
        <LineupPicker label="Team B" lineup={b} onChange={setB} players={players} taken={taken} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => play()} disabled={!a.ids.length || !b.ids.length}>
          Play matchup
        </Button>
        <Button variant="outline" onClick={randomLineups}>
          Random lineups
        </Button>
      </div>
    </div>
  );
}

function LineupPicker({
  label,
  lineup,
  onChange,
  players,
  taken,
}: {
  label: string;
  lineup: Lineup;
  onChange: (lineup: Lineup) => void;
  players: Player[];
  taken: Set<number>;
}) {
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const full = lineup.ids.length >= ROSTER_SIZE;
  const matches = query.trim()
    ? players
        .filter((p) => !taken.has(p.id) && p.name.toLowerCase().includes(query.trim().toLowerCase()))
        .slice(0, 6)
    : [];

  function add(id: number) {
    onChange({ ...lineup, ids: [...lineup.ids, id] });
    setQuery("");
  }

  function remove(id: number) {
    onChange({ ids: lineup.ids.filter((x) => x !== id), captain: lineup.captain === id ? null : lineup.captain });
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-white/10 bg-card p-4">
      <p className="font-display text-fire-yellow">
        {label} <span className="text-sm text-muted-foreground tabular-nums">({lineup.ids.length}/{ROSTER_SIZE})</span>
      </p>
      <ul role="list" className="flex flex-col gap-1">
        {lineup.ids.map((id) => {
          const player = byId.get(id);
          const isCaptain = lineup.captain === id;
          return (
            <li key={id} className="flex items-center gap-2 text-sm">
              <button
                type="button"
                onClick={() => onChange({ ...lineup, captain: isCaptain ? null : id })}
                aria-label={isCaptain ? "Remove captain" : "Make captain"}
                aria-pressed={isCaptain}
                className={isCaptain ? "text-fire-yellow" : "text-muted-foreground hover:text-white"}
              >
                ★
              </button>
              <span className="min-w-0 flex-1 truncate">
                {player?.name ?? `#${id}`} <span className="text-muted-foreground">{player?.team}</span>
              </span>
              <button type="button" onClick={() => remove(id)} aria-label="Remove" className="text-muted-foreground hover:text-destructive">
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      {!full && (
        <div className="relative">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Add a player…"
            aria-label={`Add a player to ${label}`}
          />
          {matches.length > 0 && (
            <ul role="list" className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-white/10 bg-popover shadow-lg">
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => add(p.id)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                  >
                    <span className="truncate">
                      {p.name} <span className="text-muted-foreground">{p.team}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {p.games} G · {p.points} PTS
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">★ marks the Captain, whose games count twice.</p>
    </div>
  );
}
