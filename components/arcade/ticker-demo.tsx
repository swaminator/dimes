"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { DownArrow } from "@/components/arcade/down-arrow";
import { Starburst } from "@/components/arcade/starburst";

type DemoPlayer = {
  name: string;
  team: string;
  tier: string;
  open: number;
  order: number;
  buyer: string;
};

const PLAYERS: DemoPlayer[] = [
  { name: "Nikola Jokić", team: "DEN · C", tier: "STAR", open: 75, order: 48, buyer: "Bernal Heights Buckets" },
  { name: "Victor Wembanyama", team: "SAS · C", tier: "STAR", open: 72, order: 57, buyer: "Mission Moneyballers" },
  { name: "Alex Caruso", team: "OKC · G", tier: "BENCH", open: 14, order: 3, buyer: "Dogpatch Dimes" },
];

const TICK_MS = 90;
const FALL_TICKS = 70; // ticks to fall from opening price to $1
const HOLD_TICKS = 28; // ticks to show the claim before the next player

/** Same curve as the real draft: exponential fall from the opening price to $1. */
function priceAt(open: number, tick: number) {
  return Math.max(1, Math.round(open * Math.pow(1 / open, tick / FALL_TICKS)));
}

type DemoState = { index: number; tick: number; claimed: boolean };

/** One tick: the price falls until the claim order fills, holds, then the next player. */
function step({ index, tick, claimed }: DemoState): DemoState {
  const player = PLAYERS[index];
  if (!claimed && priceAt(player.open, tick + 1) <= player.order) {
    return { index, tick: 0, claimed: true };
  }
  if (claimed && tick + 1 >= HOLD_TICKS) {
    return { index: (index + 1) % PLAYERS.length, tick: 0, claimed: false };
  }
  return { index, tick: tick + 1, claimed };
}

/** A looping demo of the Ticker draft for the landing page. */
export function TickerDemo() {
  const [{ index, tick, claimed }, setState] = useState<DemoState>({
    index: 0,
    tick: 0,
    claimed: false,
  });

  useEffect(() => {
    const id = setInterval(() => setState(step), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const player = PLAYERS[index];
  const price = claimed ? player.order : priceAt(player.open, tick);

  const fallen = 1 - (price - 1) / (player.open - 1);

  return (
    <div className="relative arcade-panel p-5">
      <div className="flex items-center justify-between">
        <p className="font-pixel text-[0.625rem] tracking-wide text-neon-cyan">THE TICKER</p>
        <p className="flex items-center gap-2 font-pixel text-[0.625rem] tracking-wide text-fire-red">
          <span className="size-2 animate-blink rounded-full bg-fire-red" />
          LIVE
        </p>
      </div>

      <div key={index} className="mt-5 flex items-start justify-between gap-4 animate-in fade-in slide-in-from-right-4">
        <div className="min-w-0">
          <p className="truncate font-display text-xl text-white sm:text-2xl">{player.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{player.team}</p>
        </div>
        <span className="shrink-0 rounded-sm bg-neon-pink px-2 py-1 font-pixel text-[0.5625rem] text-ink">
          {player.tier}
        </span>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <p className="font-pixel text-[0.625rem] text-muted-foreground">PRICE</p>
          <p
            key={claimed ? "claimed" : "falling"}
            className={`mt-2 text-4xl tabular-nums text-led ${claimed ? "animate-shake" : ""}`}
          >
            {!claimed && <DownArrow className="mr-2 align-baseline text-fire-red" />}${price}
          </p>
        </div>
        <div className="text-right">
          <p className="font-pixel text-[0.625rem] text-muted-foreground">CLAIM ORDER</p>
          <p className="mt-2 font-display text-2xl tabular-nums text-neon-cyan">${player.order}</p>
        </div>
      </div>

      <div className="mt-5 h-3 overflow-hidden rounded-full bg-ink ring-1 ring-white/10">
        <div
          className="h-full w-(--fallen) rounded-full bg-linear-to-r from-fire-yellow via-fire-orange to-fire-red"
          style={{ "--fallen": `${Math.round(fallen * 100)}%` } as CSSProperties}
        />
      </div>

      <p className="mt-4 min-h-6 text-sm text-pretty text-muted-foreground">
        {claimed ? (
          <>
            Claimed by <span className="font-medium text-fire-yellow">{player.buyer}</span> at ${player.order}
          </>
        ) : (
          "Price drops every few seconds. Who blinks first?"
        )}
      </p>

      {claimed && (
        <Starburst className="absolute -right-8 -bottom-12 size-28 animate-pop">CLAIMED!</Starburst>
      )}
    </div>
  );
}
