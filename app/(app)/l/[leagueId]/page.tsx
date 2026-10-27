import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { openDraft } from "@/lib/draft";
import { getLeagueForMember, LEAGUE_SIZE } from "@/lib/leagues";
import { BuyInCard } from "./buy-in-card";
import { CopyInvite } from "./copy-invite";
import { DeleteLeagueForm } from "./delete-league-form";
import { RenameTeamForm } from "./rename-team-form";

export const metadata: Metadata = { title: "League" };

export default function LeaguePage(props: PageProps<"/l/[leagueId]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <League params={props.params} />
    </Suspense>
  );
}

async function League({ params }: Pick<PageProps<"/l/[leagueId]">, "params">) {
  const { leagueId } = await params;
  const user = await requireUser(`/l/${leagueId}`);
  if (!z.uuid().safeParse(leagueId).success) notFound();
  const league = await getLeagueForMember(leagueId, user.id);
  if (!league) notFound();

  const draft = await openDraft(league.id);
  const myTeam = league.teams.find((t) => t.userId === user.id)!;
  const commissioner = league.teams.find((t) => t.userId === league.commissionerId);
  const openSpots = LEAGUE_SIZE - league.teams.length;

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const inviteUrl = `${origin}/join/${league.inviteCode}`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="arcade-italic text-chrome text-3xl sm:text-4xl">{league.name}</h1>
        <p className="text-muted-foreground">
          {league.season} season · Commissioner: {commissioner?.managerName ?? "—"} ·{" "}
          <Link href="/rules" className="text-neon-cyan hover:text-white">
            Rules
          </Link>
        </p>
      </div>

      <Link
        href={`/l/${league.id}/draft`}
        className="arcade-panel flex items-center justify-between gap-4 p-5 hover:border-fire-orange"
      >
        <div>
          <p className="font-display text-xl text-fire-yellow">The Ticker</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {draft
              ? "This month's draft is open. Scout the pool and set your orders."
              : league.commissionerId === user.id
                ? "Start this month's draft when your league is ready."
                : "The draft opens once the commissioner starts it."}
          </p>
        </div>
        <span className="font-pixel text-[0.625rem] text-neon-cyan">{draft ? "ENTER →" : "OPEN →"}</span>
      </Link>

      <BuyInCard
        buyIn={league.buyIn}
        leagueSize={LEAGUE_SIZE}
        paymentInfo={league.paymentInfo}
        commissionerName={commissioner?.managerName ?? "the commissioner"}
      />

      {openSpots > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {openSpots} {openSpots === 1 ? "spot" : "spots"} open
            </CardTitle>
            <CardDescription>
              Send this link to friends. Anyone with it can join until the league has{" "}
              {LEAGUE_SIZE} teams.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CopyInvite url={inviteUrl} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            Teams ({league.teams.length}/{LEAGUE_SIZE})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col divide-y">
            {league.teams.map((team, i) => (
              <li key={team.id} className="flex items-center gap-3 py-2">
                <span className="w-5 text-sm text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="font-medium">{team.name}</span>
                <span className="text-sm text-muted-foreground">
                  {team.managerName}
                  {team.userId === user.id && " (you)"}
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your team</CardTitle>
        </CardHeader>
        <CardContent>
          <RenameTeamForm leagueId={league.id} currentName={myTeam.name} />
        </CardContent>
      </Card>

      {league.commissionerId === user.id && (
        <Card className="ring-destructive/50 shadow-[6px_6px_0_var(--color-ink)]">
          <CardHeader>
            <CardTitle className="text-destructive">Delete league</CardTitle>
            <CardDescription>
              Removes the league and all {league.teams.length}{" "}
              {league.teams.length === 1 ? "team" : "teams"} for everyone. This can&apos;t be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteLeagueForm
              leagueId={league.id}
              leagueName={league.name}
              teamCount={league.teams.length}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
