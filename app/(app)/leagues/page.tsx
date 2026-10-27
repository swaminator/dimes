import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { LEAGUE_SIZE, listMyLeagues } from "@/lib/leagues";

export const metadata: Metadata = { title: "Your leagues" };

export default function LeaguesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="arcade-italic text-ice text-3xl">Your leagues</h1>
        <Link href="/leagues/new" className={buttonVariants()}>
          Create a league
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <LeagueList />
      </Suspense>
    </div>
  );
}

async function LeagueList() {
  const user = await requireUser("/leagues");
  const leagues = await listMyLeagues(user.id);

  if (leagues.length === 0) {
    return (
      <p className="text-muted-foreground">
        You&apos;re not in a league yet. Create one, or ask a friend for their invite link.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {leagues.map((league) => (
        <li key={league.id}>
          <Link href={`/l/${league.id}`} className="block rounded-xl hover:ring-2 hover:ring-ring/40">
            <Card>
              <CardHeader>
                <CardTitle>{league.name}</CardTitle>
                <CardDescription>
                  {league.season} season · Your team: {league.teamName} · {league.teamCount}/
                  {LEAGUE_SIZE} teams
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
