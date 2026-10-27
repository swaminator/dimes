import type { Metadata } from "next";
import { Suspense } from "react";
import { FormError } from "@/components/form-error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeNext } from "@/lib/auth";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <Card className="max-w-sm mx-auto">
      <CardHeader>
        <CardTitle>Sign in to Dimes</CardTitle>
        <CardDescription>No password needed. We&apos;ll email you a link.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Suspense>
          <LoginContent searchParams={props.searchParams} />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  return (
    <>
      {error === "link" && (
        <FormError message="That sign-in link is invalid or expired. Request a new one." />
      )}
      <SignInForm next={safeNext(next)} />
    </>
  );
}
