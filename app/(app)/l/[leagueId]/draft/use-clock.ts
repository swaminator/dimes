"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Phase, phaseAt, type Schedule, tickAt } from "@/lib/engine/ticker";

/**
 * The current time, ticking every second, aligned to the server's clock.
 * Also refreshes the page's data: every few seconds while prices are moving,
 * and right away when the phase changes.
 */
export function useDraftClock(serverNow: string, schedule: Schedule, initialPhase: Phase) {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date(serverNow));
  const phase = phaseAt(now, schedule);
  const tick = tickAt(now, schedule);

  useEffect(() => {
    // Offset between server and browser clocks, so prices match what the server settles.
    const skew = new Date(serverNow).getTime() - Date.now();
    const id = setInterval(() => setNow(new Date(Date.now() + skew)), 1000);
    return () => clearInterval(id);
  }, [serverNow]);

  // Refresh on phase or price-tick changes, plus a heartbeat for other teams' claims.
  const seen = useRef({ phase: initialPhase, tick });
  useEffect(() => {
    if (seen.current.phase !== phase || seen.current.tick !== tick) {
      seen.current = { phase, tick };
      router.refresh();
    }
  }, [phase, tick, router]);

  // Heartbeat: fast while prices move, slower while scouting (keeps "who's here" fresh).
  useEffect(() => {
    if (phase === "locked" || phase === "upcoming") return;
    const id = setInterval(() => router.refresh(), phase === "scouting" ? 15_000 : 4000);
    return () => clearInterval(id);
  }, [phase, router]);

  return { now, phase, tick };
}

export function countdown(to: Date, now: Date): string {
  const total = Math.max(0, Math.floor((to.getTime() - now.getTime()) / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${h}h ${pad(m)}m` : h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
