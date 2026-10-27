import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { DraftTimeline } from "@/components/draft-timeline";
import { GradeBar } from "@/components/grade-bar";
import { LocalTime } from "@/components/local-time";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getMyTeam, type MyTeamView } from "@/lib/draft";
import { CATEGORY_BY_KEY } from "@/lib/engine/categories";
import { ROSTER_SIZE } from "@/lib/engine/ticker";
import { weekStart } from "@/lib/engine/weeks";
import { getLeagueForMember, LEAGUE_SIZE } from "@/lib/leagues";
import { addDays, zonedDay } from "@/lib/time";

export const metadata: Metadata = { title: "My team" };

const HOW_ACQUIRED: Record<string, string> = {
  order: "claim order",
  buy_now: "Buy now",
  scramble: "scramble",
  autofill: "auto-filled",
};

const TIER_LABEL: Record<string, string> = { star: "STAR", rotation: "ROTATION", bench: "BENCH" };

export default function MyTeamPage(props: PageProps<"/l/[leagueId]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <MyTeam params={props.params} />
    </Suspense>
  );
}

async function MyTeam({ params }: Pick<PageProps<"/l/[leagueId]">, "params">) {
  const { leagueId } = await params;
  const user = await requireUser(`/l/${leagueId}`);
  if (!z.uuid().safeParse(leagueId).success) notFound();
  const league = await getLeagueForMember(leagueId, user.id);
  if (!league) notFound();

  const myTeam = league.teams.find((t) => t.userId === user.id)!;
  const view = await getMyTeam(league.id, myTeam.id);
  const props = {
    leagueId: league.id,
    teamName: myTeam.name,
    view,
    isCommissioner: league.commissionerId === user.id,
    teamCount: league.teams.length,
    timeZone: league.timezone,
  };
  return view.roster.length > 0 ? <TeamView {...props} /> : <TickerInfo {...props} />;
}

type Props = {
  leagueId: string;
  teamName: string;
  view: MyTeamView;
  isCommissioner: boolean;
  teamCount: number;
  timeZone: string;
};

/** You have players: your roster for this month. */
function TeamView({ leagueId, teamName, view, timeZone }: Props) {
  const cycle = view.cycle!;
  const drafting = cycle.phase !== "locked";
  // Matchups start the Monday after rosters lock.
  const firstMonday = addDays(weekStart(zonedDay(new Date(cycle.schedule.lockAt), timeZone)), 7);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-fire-yellow">{teamName}</h2>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            Month {cycle.number} · {view.roster.length}/{ROSTER_SIZE} players · spent ${view.spent} of ${cycle.budget}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {cycle.categories.map((c) => (
            <span key={c} className="rounded-md bg-neon-pink/15 px-2 py-1 font-display text-sm text-neon-pink ring-1 ring-neon-pink/40">
              {CATEGORY_BY_KEY[c].name}
            </span>
          ))}
        </div>
      </div>

      {drafting && (
        <Link href={`/l/${leagueId}/draft`} className="arcade-panel flex items-center justify-between gap-4 border-fire-orange p-4">
          <p className="text-sm">
            <span className="font-display text-fire-yellow">The draft is still on.</span>{" "}
            <span className="text-muted-foreground">
              You have {view.roster.length} of {ROSTER_SIZE} players. Rosters lock <LocalTime iso={cycle.schedule.lockAt} />.
            </span>
          </p>
          <span className="shrink-0 font-pixel text-[0.625rem] text-neon-cyan">ENTER THE TICKER →</span>
        </Link>
      )}

      <ul role="list" className="flex flex-col gap-3">
        {view.roster.map((p) => (
          <li key={p.playerId} className="rounded-xl bg-card p-4 ring-1 ring-white/10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-lg text-white">{p.name}</span>
                <span className="text-sm text-muted-foreground">{p.nbaTeam}</span>
                <span className="rounded-sm bg-white/10 px-1.5 py-0.5 font-pixel text-[0.5rem] text-muted-foreground">
                  {TIER_LABEL[p.tier]}
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="text-led tabular-nums">${p.pricePaid}</span> · {HOW_ACQUIRED[p.claimMethod ?? ""] ?? "claimed"}
              </p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Last week: {p.scouting.lastWeek.games} G · {Math.round(p.scouting.lastWeek.minutes)} MIN ·{" "}
              {Math.round(p.scouting.lastWeek.points)} PTS
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {cycle.categories.map((c) => (
                <GradeBar key={c} label={CATEGORY_BY_KEY[c].name} value={p.scouting.grades[c]} />
              ))}
            </div>
          </li>
        ))}
        {Array.from({ length: drafting ? ROSTER_SIZE - view.roster.length : 0 }, (_, i) => (
          <li key={`empty-${i}`} className="rounded-xl border-2 border-dashed border-white/15 p-4 text-sm text-muted-foreground">
            Empty slot
          </li>
        ))}
      </ul>

      {!drafting && (
        <section className="rounded-xl bg-card p-4 ring-1 ring-white/10">
          <h3 className="font-display text-sm text-fire-yellow">Up next</h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Matchups start the week of {new Date(`${firstMonday}T12:00:00Z`).toLocaleDateString(undefined, { month: "long", day: "numeric", timeZone: "UTC" })}.
            Each week you&apos;ll face one team in one of this month&apos;s categories.
          </p>
        </section>
      )}
    </div>
  );
}

/** No players yet: what's happening with the draft and how to get in. */
function TickerInfo({ leagueId, teamName, view, isCommissioner, teamCount }: Props) {
  const cycle = view.cycle;
  const open = cycle && cycle.phase !== "locked";
  const headline = !cycle
    ? "No draft yet"
    : cycle.phase === "upcoming"
      ? null
      : cycle.phase === "scouting"
        ? "Scouting is open"
        : cycle.phase === "ticker"
          ? "The Ticker is live"
          : cycle.phase === "scramble"
            ? "Scramble: everyone left is $1"
            : "You missed this month's draft";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-2xl text-fire-yellow">{teamName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">No players yet. You get your five in the Ticker draft.</p>
      </div>

      <section aria-label="The Ticker" className="arcade-panel flex flex-col gap-5 p-5">
        <div>
          <p className="font-pixel text-[0.625rem] text-neon-cyan">THE TICKER</p>
          <h3 className="mt-2 font-display text-xl text-white">
            {headline ?? (
              <>
                The pool opens <LocalTime iso={cycle!.schedule.revealAt} />
              </>
            )}
          </h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            {!cycle
              ? isCommissioner
                ? "Set up this month's draft whenever your league is ready."
                : "The commissioner starts the draft. Check back soon."
              : cycle.phase === "locked"
                ? "Rosters are locked for this month. You'll be in the next draft."
                : cycle.phase === "upcoming"
                  ? "Here's how draft day will go:"
                  : "Get in there and claim your players."}
          </p>
        </div>

        {open && <DraftTimeline schedule={cycle.schedule} />}

        <div className="flex flex-wrap items-center gap-4">
          {(open || (!cycle && isCommissioner)) && (
            <Link href={`/l/${leagueId}/draft`} className={buttonVariants()}>
              {open ? "Enter the Ticker" : "Set up the draft"}
            </Link>
          )}
          <Link href="/rules#big-idea" className="text-sm text-neon-cyan hover:text-white">
            How the Ticker works
          </Link>
        </div>
      </section>

      {teamCount < LEAGUE_SIZE && (
        <p className="text-sm text-muted-foreground">
          {teamCount} of {LEAGUE_SIZE} teams have joined.{" "}
          <Link href={`/l/${leagueId}/settings`} className="text-neon-cyan hover:text-white">
            Share the invite link
          </Link>{" "}
          to fill the league.
        </p>
      )}
    </div>
  );
}
