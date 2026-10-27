"use client";

import { useMemo, useState, useTransition } from "react";
import { DownArrow } from "@/components/arcade/down-arrow";
import { DraftTimeline, type ScheduleIso } from "@/components/draft-timeline";
import { GradeBar } from "@/components/grade-bar";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DraftView, ScheduleKind } from "@/lib/draft";
import { CATEGORIES, CATEGORY_BY_KEY, type CategoryKey, type StatDef } from "@/lib/engine/categories";
import { INFINITE_STAT } from "@/lib/engine/scouting";
import { canAfford, type Phase, priceAt, ROSTER_SIZE } from "@/lib/engine/ticker";
import { cn } from "@/lib/utils";
import { buyNowAction, cancelOrderAction, placeOrderAction } from "./actions";
import { ReschedulePanel } from "./reschedule-panel";
import { countdown, useDraftClock } from "./use-clock";

type View = NonNullable<DraftView>;
type PoolPlayer = View["pool"][number];
type Notice = { error?: string; message?: string } | null;

const TIER_LABEL: Record<string, string> = { star: "STAR", rotation: "ROTATION", bench: "BENCH" };

export function DraftBoard({ leagueId, view, isCommissioner }: { leagueId: string; view: View; isCommissioner: boolean }) {
  const schedule = useMemo(
    () => ({
      revealAt: new Date(view.cycle.schedule.revealAt),
      tickerStartAt: new Date(view.cycle.schedule.tickerStartAt),
      tickerEndAt: new Date(view.cycle.schedule.tickerEndAt),
      lockAt: new Date(view.cycle.schedule.lockAt),
    }),
    [view.cycle.schedule],
  );
  const { now, phase, tick } = useDraftClock(view.now, schedule, view.phase);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();

  const me = view.teams.find((t) => t.id === view.myTeamId) ?? null;
  const myState = me
    ? { teamId: me.id, budget: view.cycle.budget, spent: me.spent, rosterCount: me.roster.length }
    : null;
  const empty = me ? ROSTER_SIZE - me.roster.length : 0;
  const maxBid = me && empty > 0 ? view.cycle.budget - me.spent - (empty - 1) : 0;
  const teamName = new Map(view.teams.map((t) => [t.id, t.name]));
  const orders = new Map(view.myOrders.map((o) => [o.playerId, o]));

  function act(fn: () => Promise<{ error?: string; message?: string }>) {
    startTransition(async () => setNotice(await fn()));
  }

  return (
    <div className="flex flex-col gap-6">
      <PhaseBanner phase={phase} schedule={schedule} now={now} cycleNumber={view.cycle.number} kind={view.cycle.scheduleKind} />
      {isCommissioner && (phase === "upcoming" || phase === "scouting") && (
        <ReschedulePanel leagueId={leagueId} cycleId={view.cycle.id} schedule={schedule} />
      )}
      {phase !== "locked" && <EnteredTeams teams={view.teams} myTeamId={view.myTeamId} />}

      <div className={cn("flex flex-wrap items-center gap-2", view.cycle.categories.length === 0 && "hidden")}>
        <span className="font-pixel text-[0.5625rem] text-muted-foreground">THIS MONTH&apos;S CATEGORIES</span>
        {view.cycle.categories.map((c) => (
          <span key={c} className="rounded-md bg-neon-pink/15 px-2 py-1 font-display text-sm text-neon-pink ring-1 ring-neon-pink/40">
            {CATEGORY_BY_KEY[c].name}
          </span>
        ))}
      </div>

      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={cn("rounded-lg p-3 text-sm ring-1", notice.error ? "bg-destructive/15 ring-destructive/50" : "bg-fire-orange/15 ring-fire-orange/50")}
        >
          {notice.error ?? notice.message}
        </p>
      )}

      {phase === "upcoming" && <ComingSoon schedule={view.cycle.schedule} isCommissioner={isCommissioner} />}

      <div className={cn("grid items-start gap-6 lg:grid-cols-[1fr_20rem]", phase === "upcoming" && "hidden")}>
        <Board
          view={view}
          phase={phase}
          tick={tick}
          myState={myState}
          orders={orders}
          teamName={teamName}
          pending={pending}
          onOrder={(playerId, max) => act(() => placeOrderAction(leagueId, view.cycle.id, playerId, max))}
          onCancel={(playerId) => act(() => cancelOrderAction(leagueId, view.cycle.id, playerId))}
          onBuy={(playerId) => act(() => buyNowAction(leagueId, view.cycle.id, playerId))}
        />

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
          {me && (
            <Panel title="Your team">
              <dl className="grid grid-cols-3 gap-2">
                <Stat label="LEFT" value={`$${view.cycle.budget - me.spent}`} />
                <Stat label="SLOTS" value={`${me.roster.length}/${ROSTER_SIZE}`} />
                <Stat label="MAX BID" value={empty > 0 ? `$${maxBid}` : "—"} />
              </dl>
              <ul role="list" className="mt-3 flex flex-col gap-1 text-sm">
                {me.roster.map((p) => (
                  <li key={p.playerId} className="flex justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    <span className="text-led text-xs tabular-nums">${p.price}</span>
                  </li>
                ))}
                {Array.from({ length: empty }, (_, i) => (
                  <li key={`empty-${i}`} className="text-muted-foreground">Empty slot</li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Claims">
            {view.feed.length === 0 ? (
              <p className="text-sm text-muted-foreground">No one has claimed a player yet.</p>
            ) : (
              <ul role="list" className="flex flex-col gap-1.5 text-sm">
                {view.feed.map((c) => (
                  <li key={c.playerId}>
                    <span className="font-medium text-white">{c.name}</span>{" "}
                    <span className="text-muted-foreground">→ {c.team}</span>{" "}
                    <span className="text-led text-xs tabular-nums">${c.price}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Teams">
            <ul role="list" className="flex flex-col gap-1.5 text-sm">
              {view.teams.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  {phase !== "locked" && <PresenceDot team={t} />}
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {t.roster.length}/{ROSTER_SIZE} · ${t.spent}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

/** Before the pool opens: what happens when, and what to do in the meantime. */
function ComingSoon({ schedule, isCommissioner }: { schedule: ScheduleIso; isCommissioner: boolean }) {
  return (
    <section aria-label="Draft schedule" className="arcade-panel flex flex-col gap-5 p-5">
      <div>
        <h2 className="font-display text-xl text-fire-yellow">
          The pool opens <LocalTime iso={schedule.revealAt} />
        </h2>
        <p className="mt-1 text-pretty text-muted-foreground">
          Nothing to do yet. Here&apos;s how draft day will go:
        </p>
      </div>
      <DraftTimeline schedule={schedule} />
      {isCommissioner && (
        <p className="text-sm text-pretty text-muted-foreground">
          Want to draft sooner? Use <span className="text-white">Change schedule</span> above to open the pool now.
        </p>
      )}
    </section>
  );
}

/** Who has entered the Ticker (opened the draft), and who's on the page right now. */
function EnteredTeams({ teams, myTeamId }: { teams: View["teams"]; myTeamId: string | null }) {
  const entered = teams.filter((t) => t.enteredAt).length;
  const live = teams.filter((t) => t.live).length;
  return (
    <section aria-label="Teams in the Ticker" className="flex flex-col gap-3">
      <p className="font-pixel text-[0.625rem] text-muted-foreground">
        <span className="text-white">{entered} OF {teams.length} TEAMS ENTERED</span>
        {live > 0 && <span className="text-neon-cyan"> · {live} LIVE NOW</span>}
      </p>
      <ul role="list" className="flex flex-wrap gap-2">
        {teams.map((t) => (
          <li
            key={t.id}
            className={cn(
              "flex items-center gap-2 rounded-full px-3 py-1 text-sm",
              t.enteredAt ? "bg-card text-white ring-1 ring-white/15" : "border border-dashed border-white/25 text-muted-foreground",
              t.id === myTeamId && "ring-fire-orange/60",
            )}
          >
            <PresenceDot team={t} />
            {t.name}
            {t.id === myTeamId && <span className="text-xs text-muted-foreground">(you)</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PresenceDot({ team }: { team: View["teams"][number] }) {
  const label = team.live ? "Live now" : team.enteredAt ? "Entered" : "Not entered yet";
  return (
    <span
      title={label}
      aria-label={label}
      role="img"
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        team.live ? "bg-emerald-400 shadow-[0_0_8px_var(--color-emerald-400)]" : team.enteredAt ? "bg-white/50" : "border border-white/30",
      )}
    />
  );
}

function PhaseBanner({ phase, schedule, now, cycleNumber, kind }: {
  phase: Phase;
  schedule: { revealAt: Date; tickerStartAt: Date; tickerEndAt: Date; lockAt: Date };
  now: Date;
  cycleNumber: number;
  kind: ScheduleKind;
}) {
  const at = (d: Date) => d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  const content: Record<Phase, { label: string; detail: string; to: Date | null }> = {
    upcoming: { label: "COMING SOON", detail: `The pool opens ${at(schedule.revealAt)}`, to: schedule.revealAt },
    scouting: { label: "SCOUTING", detail: `Set claim orders now. Prices start falling ${at(schedule.tickerStartAt)}`, to: schedule.tickerStartAt },
    ticker: { label: "TICKER LIVE", detail: "Prices are falling. Orders fill automatically.", to: schedule.tickerEndAt },
    scramble: { label: "SCRAMBLE", detail: "Everyone left is $1. First come, first served.", to: schedule.lockAt },
    locked: { label: "ROSTERS LOCKED", detail: "The draft is over. Empty slots were filled at random.", to: null },
  };
  const c = content[phase];
  return (
    <div className={cn("arcade-panel flex flex-wrap items-center justify-between gap-4 p-4", phase === "ticker" && "border-fire-orange")}>
      <div>
        <p className={cn("font-pixel text-xs", phase === "ticker" || phase === "scramble" ? "text-fire-red" : "text-neon-cyan")}>
          {(phase === "ticker" || phase === "scramble") && <span className="mr-2 inline-block size-2 animate-blink rounded-full bg-fire-red" />}
          {c.label} · CYCLE {cycleNumber}
          {kind !== "official" && ` · ${kind.toUpperCase()}`}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{c.detail}</p>
      </div>
      {c.to && <p className="text-led text-2xl tabular-nums">{countdown(c.to, now)}</p>}
    </div>
  );
}

function Board({
  view,
  phase,
  tick,
  myState,
  orders,
  teamName,
  pending,
  onOrder,
  onCancel,
  onBuy,
}: {
  view: View;
  phase: Phase;
  tick: number;
  myState: { teamId: string; budget: number; spent: number; rosterCount: number } | null;
  orders: Map<number, View["myOrders"][number]>;
  teamName: Map<string, string>;
  pending: boolean;
  onOrder: (playerId: number, max: number) => void;
  onCancel: (playerId: number) => void;
  onBuy: (playerId: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<"all" | "star" | "rotation" | "bench">("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState<"price" | CategoryKey>("price");
  const [open, setOpen] = useState<number | null>(null);

  if (phase === "upcoming") {
    return <p className="text-muted-foreground">The pool is revealed when scouting opens.</p>;
  }

  const priceNow = (p: PoolPlayer) => (phase === "scramble" ? 1 : priceAt(p.openPrice, tick));
  // Match name or NBA team, ignoring accents ("jokic" finds Jokić).
  const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const q = fold(query.trim());
  const players = view.pool
    .filter((p) => !q || fold(p.name).includes(q) || fold(p.nbaTeam ?? "").includes(q))
    .filter((p) => tier === "all" || p.tier === tier)
    .filter((p) => !availableOnly || !p.claimedByTeam)
    .sort(
      (a, b) =>
        // Available players first; claimed ones sink to the bottom.
        Number(a.claimedByTeam != null) - Number(b.claimedByTeam != null) ||
        (sort === "price"
          ? priceNow(b) - priceNow(a) || b.value - a.value
          : b.scouting.grades[sort] - a.scouting.grades[sort]),
    );

  return (
    <section aria-label="Player pool" className="flex flex-col gap-3">
      <Input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search players or NBA teams…"
        aria-label="Search players"
        autoComplete="off"
      />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <div className="flex overflow-hidden rounded-lg ring-1 ring-white/15">
          {(["all", "star", "rotation", "bench"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTier(t)}
              aria-pressed={tier === t}
              className={cn("px-3 py-1.5 font-pixel text-[0.5625rem]", tier === t ? "bg-fire-orange text-ink" : "text-muted-foreground hover:text-white")}
            >
              {t === "all" ? "ALL" : TIER_LABEL[t]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-muted-foreground">
          <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="accent-fire-orange" />
          Available only
        </label>
        <label className="ml-auto flex items-center gap-2 text-muted-foreground">
          Sort
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground"
          >
            <option value="price">Price</option>
            {view.cycle.categories.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_BY_KEY[c].name} grade
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-xs text-muted-foreground">
        Grades are last week&apos;s percentile among everyone who played (100 = best in the league). Tap a player for their stats.
      </p>

      <ul role="list" className="flex flex-col gap-2">
        {players.map((p) => (
          <PlayerRow
            key={p.playerId}
            player={p}
            categories={view.cycle.categories}
            phase={phase}
            price={priceNow(p)}
            budget={view.cycle.budget}
            myState={myState}
            order={orders.get(p.playerId)}
            owner={p.claimedByTeam ? (teamName.get(p.claimedByTeam) ?? "—") : null}
            isMine={p.claimedByTeam != null && p.claimedByTeam === myState?.teamId}
            expanded={open === p.playerId}
            onToggle={() => setOpen(open === p.playerId ? null : p.playerId)}
            pending={pending}
            onOrder={onOrder}
            onCancel={onCancel}
            onBuy={onBuy}
          />
        ))}
      </ul>
    </section>
  );
}

function PlayerRow({
  player,
  categories,
  phase,
  price,
  budget,
  myState,
  order,
  owner,
  isMine,
  expanded,
  onToggle,
  pending,
  onOrder,
  onCancel,
  onBuy,
}: {
  player: PoolPlayer;
  categories: CategoryKey[];
  phase: Phase;
  price: number;
  budget: number;
  myState: { teamId: string; budget: number; spent: number; rosterCount: number } | null;
  order: View["myOrders"][number] | undefined;
  owner: string | null;
  isMine: boolean;
  expanded: boolean;
  onToggle: () => void;
  pending: boolean;
  onOrder: (playerId: number, max: number) => void;
  onCancel: (playerId: number) => void;
  onBuy: (playerId: number) => void;
}) {
  const [max, setMax] = useState(order?.status === "open" ? String(order.maxPrice) : "");
  const { lastWeek, grades } = player.scouting;
  const claimed = owner != null;
  const live = phase === "ticker" || phase === "scramble";
  const canOrder = !claimed && myState && (phase === "scouting" || phase === "ticker") && myState.rosterCount < ROSTER_SIZE;
  const canBuy = !claimed && myState && live && canAfford(myState, price);

  return (
    <li className={cn("rounded-xl bg-card ring-1 ring-white/10", isMine && "ring-2 ring-fire-orange", claimed && !isMine && "opacity-60")}>
      <div className="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex min-w-0 flex-col gap-2 text-left">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-white">{player.name}</span>
            <span className="text-sm text-muted-foreground">{player.nbaTeam}</span>
            <span className="rounded-sm bg-white/10 px-1.5 py-0.5 font-pixel text-[0.5rem] text-muted-foreground">{TIER_LABEL[player.tier]}</span>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Last week: {lastWeek.games} G · {Math.round(lastWeek.minutes)} MIN · {Math.round(lastWeek.points)} PTS
          </p>
          <div className="grid grid-cols-4 gap-2">
            {categories.map((c) => (
              <GradeBar key={c} label={CATEGORY_BY_KEY[c].name} value={grades[c]} />
            ))}
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          {claimed ? (
            <p className="text-sm">
              <span className={isMine ? "text-fire-yellow" : "text-muted-foreground"}>{isMine ? "Yours" : owner}</span>{" "}
              <span className="text-led text-xs tabular-nums">${player.pricePaid}</span>
            </p>
          ) : (
            <>
              <div className="text-right">
                <p className="text-led text-xl tabular-nums">
                  {live && price < player.openPrice && <DownArrow className="mr-1 text-fire-red" />}${price}
                </p>
                {live && price < player.openPrice && (
                  <p className="text-xs text-muted-foreground line-through tabular-nums">${player.openPrice}</p>
                )}
              </div>
              {canBuy && (
                <Button size="sm" disabled={pending} onClick={() => onBuy(player.playerId)}>
                  Buy ${price}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {(canOrder || (order?.status === "open" && !claimed)) && (
        <form
          className="flex flex-wrap items-center gap-2 border-t border-white/10 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            onOrder(player.playerId, Number(max));
          }}
        >
          <label htmlFor={`max-${player.playerId}`} className="text-sm text-muted-foreground">
            Claim at
          </label>
          <div className="relative w-24">
            <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <Input
              id={`max-${player.playerId}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={budget}
              value={max}
              onChange={(e) => setMax(e.target.value)}
              className="h-7 pl-5 tabular-nums"
              required
            />
          </div>
          <span className="text-sm text-muted-foreground">or less</span>
          <Button type="submit" size="sm" variant="outline" disabled={pending || !max}>
            {order?.status === "open" ? "Update" : "Set order"}
          </Button>
          {order?.status === "open" && (
            <>
              <span className="font-pixel text-[0.5625rem] text-neon-cyan">ORDER @ ${order.maxPrice}</span>
              <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => onCancel(player.playerId)}>
                Cancel
              </Button>
            </>
          )}
        </form>
      )}

      {expanded && <ScoutingDetails player={player} categories={categories} />}
    </li>
  );
}

/** Last week through every category: grade plus the 7 raw stats, this month's 4 first. */
function ScoutingDetails({ player, categories }: { player: PoolPlayer; categories: CategoryKey[] }) {
  const ordered = [...categories, ...CATEGORIES.map((c) => c.key).filter((k) => !categories.includes(k))];
  return (
    <div className="grid gap-3 border-t border-white/10 p-3 sm:grid-cols-2">
      {ordered.map((key) => {
        const category = CATEGORY_BY_KEY[key];
        const inPlay = categories.includes(key);
        return (
          <div key={key} className={cn("rounded-lg p-3 ring-1", inPlay ? "bg-neon-pink/5 ring-neon-pink/30" : "ring-white/10")}>
            <p className="flex justify-between font-display text-sm">
              <span className={inPlay ? "text-neon-pink" : "text-muted-foreground"}>{category.name}</span>
              <span className="text-white tabular-nums">{player.scouting.grades[key]}</span>
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              {category.stats.map((stat) => (
                <div key={stat.key} className="flex justify-between gap-2">
                  <dt className="truncate text-muted-foreground">{stat.short}</dt>
                  <dd className="tabular-nums">{formatScouted(stat, player.scouting.stats[key]?.[stat.key] ?? null)}</dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

function formatScouted(stat: StatDef, v: number | null): string {
  if (v == null) return "—";
  if (v >= INFINITE_STAT && stat.format === "ratio") return "∞";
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

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-white/10">
      <h2 className="font-display text-sm text-fire-yellow">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-pixel text-[0.5rem] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-led text-sm tabular-nums">{value}</dd>
    </div>
  );
}
