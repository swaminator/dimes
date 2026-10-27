import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getDraftView } from "@/lib/draft";
import { getLeagueForMember } from "@/lib/leagues";
import { DraftBoard } from "./draft-board";
import { StartDraft } from "./start-draft";

export const metadata: Metadata = { title: "Draft" };

export default function DraftPage(props: PageProps<"/l/[leagueId]/draft">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading the draft…</p>}>
      <Draft params={props.params} />
    </Suspense>
  );
}

async function Draft({ params }: Pick<PageProps<"/l/[leagueId]/draft">, "params">) {
  const { leagueId } = await params;
  const user = await requireUser(`/l/${leagueId}/draft`);
  if (!z.uuid().safeParse(leagueId).success) notFound();
  const league = await getLeagueForMember(leagueId, user.id);
  if (!league) notFound();
  const isCommissioner = league.commissionerId === user.id;
  const view = await getDraftView(leagueId, user.id);

  return (
    <div data-wide className="flex flex-col gap-6">
      <div className="flex flex-col items-start gap-2">
        <Link href={`/l/${leagueId}`} className="text-sm text-neon-cyan hover:text-white">
          ← {league.name}
        </Link>
        <h1>
          <span className="arcade-italic text-chrome text-3xl sm:text-4xl">The Ticker</span>
        </h1>
      </div>
      {isCommissioner && (!view || view.phase === "locked") && (
        <StartDraft leagueId={leagueId} teamCount={league.teams.length} buyIn={league.buyIn} next={view != null} />
      )}
      {view ? (
        <DraftBoard leagueId={leagueId} view={view} isCommissioner={isCommissioner} />
      ) : (
        !isCommissioner && <p className="text-muted-foreground">No draft yet. The commissioner starts it.</p>
      )}
    </div>
  );
}
