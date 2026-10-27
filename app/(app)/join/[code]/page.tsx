import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getInvite, LEAGUE_SIZE } from "@/lib/leagues";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join a league" };

export default function JoinPage(props: PageProps<"/join/[code]">) {
  return (
    <Card className="max-w-md mx-auto">
      <Suspense
        fallback={
          <CardHeader>
            <CardTitle>Join a league</CardTitle>
          </CardHeader>
        }
      >
        <Invite params={props.params} />
      </Suspense>
    </Card>
  );
}

async function Invite({ params }: Pick<PageProps<"/join/[code]">, "params">) {
  const { code } = await params;
  const user = await requireUser(`/join/${code}`);
  const invite = await getInvite(code, user.id);

  if (!invite) {
    return (
      <CardHeader>
        <CardTitle>Invite not found</CardTitle>
        <CardDescription>Check the link with whoever sent it.</CardDescription>
      </CardHeader>
    );
  }
  if (invite.isMember) redirect(`/l/${invite.id}`);

  const full = invite.teamCount >= LEAGUE_SIZE;
  return (
    <>
      <CardHeader>
        <CardTitle>Join {invite.name}</CardTitle>
        <CardDescription>
          {invite.season} season · {invite.teamCount}/{LEAGUE_SIZE} teams · ${invite.buyIn}/month
          buy-in
        </CardDescription>
      </CardHeader>
      <CardContent>
        {full ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">This league already has 8 teams.</p>
            <Link href="/leagues" className={buttonVariants({ variant: "outline" })}>
              Back to your leagues
            </Link>
          </div>
        ) : (
          <JoinForm inviteCode={code} />
        )}
      </CardContent>
    </>
  );
}
