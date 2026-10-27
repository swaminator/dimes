"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Tabs for a league: My team (the default), The Ticker and Settings. Render inside Suspense. */
export function LeagueNav({ leagueId }: { leagueId: string }) {
  const pathname = usePathname();
  const base = `/l/${leagueId}`;
  const tabs = [
    { href: base, label: "My team" },
    { href: `${base}/draft`, label: "The Ticker" },
    { href: `${base}/settings`, label: "Settings" },
  ];

  return (
    // The bottom rule is an inset shadow, so the active tab's border can sit on it without overflowing.
    <nav aria-label="League" className="flex gap-1 overflow-x-auto shadow-[inset_0_-2px_0_oklch(1_0_0/10%)]">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 border-b-2 px-3 py-2 font-pixel text-[0.625rem] tracking-wide",
              active ? "border-fire-orange text-fire-yellow" : "border-transparent text-muted-foreground hover:text-white",
            )}
          >
            {tab.label.toUpperCase()}
          </Link>
        );
      })}
    </nav>
  );
}
