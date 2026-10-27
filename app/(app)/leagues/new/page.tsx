import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { LEAGUE_SIZE } from "@/lib/leagues";
import { CreateLeagueForm } from "./create-league-form";

export const metadata: Metadata = { title: "Create a league" };

export default function NewLeaguePage() {
  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Create a league</CardTitle>
        <CardDescription>
          You&apos;ll be the commissioner. Invite {LEAGUE_SIZE - 1} friends to fill the league.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense>
          <SignedInForm />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function SignedInForm() {
  await requireUser("/leagues/new");
  return <CreateLeagueForm />;
}
