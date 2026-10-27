import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome" };

export default function WelcomePage(props: PageProps<"/welcome">) {
  return (
    <Card className="max-w-sm mx-auto">
      <CardHeader>
        <CardTitle>Welcome to Dimes</CardTitle>
        <CardDescription>What should your league-mates call you?</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense>
          <WelcomeContent searchParams={props.searchParams} />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function WelcomeContent({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/welcome")}`);
  return <WelcomeForm next={safeNext(next)} defaultName={user.displayName ?? ""} />;
}
