import Link from "next/link";
import { Suspense } from "react";
import { Basketball } from "@/components/arcade/basketball";
import { Button, buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-neon-pink/40 bg-court/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="group flex items-center gap-2" aria-label="Dimes home">
          <Basketball className="size-8 transition-transform duration-500 group-hover:rotate-[360deg]" />
          <span className="arcade-italic text-chrome text-2xl">DIMES</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/rules" className="font-pixel text-[0.625rem] text-muted-foreground hover:text-white max-sm:hidden">
            RULES
          </Link>
          <Suspense>
            <UserNav />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function UserNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className={buttonVariants({ size: "sm" })}>
        Sign in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <Link href="/scrimmage" className="font-pixel text-[0.625rem] text-fire-yellow hover:text-white max-sm:hidden">
        SCRIMMAGE
      </Link>
      <Link href="/leagues" className="font-pixel text-[0.625rem] text-neon-cyan hover:text-white">
        {(user.displayName ?? user.email).toUpperCase()}
      </Link>
      <form action="/auth/sign-out" method="post">
        <Button variant="ghost" size="sm" type="submit">
          Sign out
        </Button>
      </form>
    </div>
  );
}
