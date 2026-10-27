import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { LeagueNav } from "@/components/league-nav";
import { requireUser } from "@/lib/auth";
import { getLeagueForMember } from "@/lib/leagues";

/** Every league page: the league's name, then My team / The Ticker / Settings tabs. */
export default function LeagueLayout({ children, params }: LayoutProps<"/l/[leagueId]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<div className="h-24" />}>
        <LeagueHeader params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function LeagueHeader({ params }: Pick<LayoutProps<"/l/[leagueId]">, "params">) {
  const { leagueId } = await params;
  const user = await requireUser(`/l/${leagueId}`);
  if (!z.uuid().safeParse(leagueId).success) notFound();
  const league = await getLeagueForMember(leagueId, user.id);
  if (!league) notFound();
  const commissioner = league.teams.find((t) => t.userId === league.commissionerId);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1>
          <span className="arcade-italic text-chrome text-3xl sm:text-4xl">{league.name}</span>
        </h1>
        <p className="mt-1 text-muted-foreground">
          {league.season} season · Commissioner: {commissioner?.managerName ?? "—"} ·{" "}
          <Link href="/rules" className="text-neon-cyan hover:text-white">
            Rules
          </Link>
        </p>
      </div>
      <LeagueNav leagueId={league.id} />
    </div>
  );
}
