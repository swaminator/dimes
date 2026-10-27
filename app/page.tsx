import Link from "next/link";
import { Suspense } from "react";
import { CategoryBoard } from "@/components/arcade/category-board";
import { Flames } from "@/components/arcade/flames";
import { LedMarquee } from "@/components/arcade/led-marquee";
import { MonthTimeline } from "@/components/arcade/month-timeline";
import { Starburst } from "@/components/arcade/starburst";
import { TickerDemo } from "@/components/arcade/ticker-demo";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export default function Home() {
  return (
    <>
      <Hero />
      <LedMarquee />

      <section id="how-it-works" className="mx-auto w-full max-w-6xl px-4 py-20">
        <p className="text-led text-[0.625rem]">HOW IT WORKS</p>
        <h2 className="mt-4 arcade-italic text-ice text-3xl sm:text-4xl">One month. One champion.</h2>
        <p className="mt-3 max-w-[60ch] text-pretty text-muted-foreground">
          Every month is its own competition. You draft a fresh team of five, play three
          head-to-head weeks, and the top two meet in the final.
        </p>
        <div className="mt-10">
          <MonthTimeline />
        </div>
        <Link href="/rules" className="mt-6 inline-block font-pixel text-[0.625rem] text-neon-cyan hover:text-white">
          READ THE FULL RULES →
        </Link>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-20">
        <h2 className="arcade-italic text-ice text-3xl sm:text-4xl">8 ways to win a week</h2>
        <p className="mt-3 max-w-[60ch] text-pretty text-muted-foreground">
          Each week is played in one category of seven stats. You know which four are coming
          this month, but not the order.
        </p>
        <div className="mt-10">
          <CategoryBoard />
        </div>
      </section>

      <section className="relative overflow-hidden border-t-2 border-neon-pink/40 bg-ink/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-20 text-center">
          <h2 className="arcade-italic text-chrome text-4xl sm:text-6xl">Got game?</h2>
          <p className="mt-4 max-w-[48ch] text-pretty text-lg text-muted-foreground">
            Grab seven friends. The next draft is Sunday.
          </p>
          <div className="mt-8">
            <Suspense fallback={<div className="h-11" />}>
              <StartButton />
            </Suspense>
          </div>
        </div>
        <footer className="border-t border-white/10 py-6 text-center font-pixel text-[0.5625rem] tracking-wide text-muted-foreground">
          DIMES · NOT AFFILIATED WITH THE NBA
        </footer>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Spinning rays and a neon court floor behind everything. */}
      <div aria-hidden="true" className="absolute top-1/2 left-1/4 -z-10 size-[110rem] -translate-1/2">
        <div className="size-full animate-rays rays" />
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-64 overflow-hidden">
        <div className="absolute inset-x-[-50%] top-0 h-[200%] animate-floor court-floor" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-24 lg:grid-cols-[7fr_5fr] lg:pt-20 lg:pb-32">
        <div>
          <p className="animate-blink font-pixel text-xs tracking-wide text-neon-cyan">
            PRESS START · 2026–27 SEASON
          </p>
          <h1 className="mt-6 flex flex-col items-start gap-4">
            {/* Slam on the wrapper so its transform doesn't replace the italic skew. */}
            <span className="inline-block animate-slam">
              <span className="arcade-italic text-ice text-5xl sm:text-7xl">Fantasy hoops</span>
            </span>
            <span className="relative inline-block animate-slam [animation-delay:0.25s]">
              <Flames className="absolute inset-x-[-12%] -top-[85%] -z-10 h-[160%]" />
              <span className="arcade-italic">
                <span className="inline-block animate-flicker text-chrome text-6xl sm:text-8xl">On fire.</span>
              </span>
            </span>
          </h1>
          <p className="mt-8 max-w-[44ch] text-pretty text-lg text-muted-foreground">
            Eight friends, five-player teams, and a draft where prices drop until someone
            blinks. A new champion every month.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Suspense fallback={<div className="h-11 w-44" />}>
              <StartButton />
            </Suspense>
            <a href="#how-it-works" className="font-pixel text-[0.625rem] tracking-wide text-neon-cyan hover:text-white">
              HOW IT WORKS ↓
            </a>
          </div>
        </div>

        <div className="relative">
          <Starburst className="absolute -top-20 -left-20 z-10 size-28 animate-pop [animation-delay:0.9s] max-lg:hidden">
            Prices drop live!
          </Starburst>
          <TickerDemo />
        </div>
      </div>
    </section>
  );
}

async function StartButton() {
  const user = await getCurrentUser();
  return (
    <Link href={user ? "/leagues" : "/login"} className={cn(buttonVariants({ size: "lg" }), "h-11 px-6 text-base")}>
      {user ? "Continue" : "Press start"}
    </Link>
  );
}
