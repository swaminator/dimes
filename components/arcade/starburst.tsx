import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// 16-point star: alternate outer (50) and inner (38) radius around the center.
const POINTS = Array.from({ length: 32 }, (_, i) => {
  const r = i % 2 === 0 ? 50 : 38;
  const a = (Math.PI * i) / 16;
  return `${(50 + r * Math.sin(a)).toFixed(2)},${(50 - r * Math.cos(a)).toFixed(2)}`;
}).join(" ");

/** A comic starburst badge with text in the middle. */
export function Starburst({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative grid place-items-center", className)}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full drop-shadow-[3px_3px_0_var(--color-ink)]">
        <polygon points={POINTS} fill="var(--color-neon-pink)" stroke="var(--color-ink)" strokeWidth="3" />
        <polygon points={POINTS} fill="var(--color-fire-yellow)" transform="translate(50 50) scale(0.78) translate(-50 -50)" />
      </svg>
      <div className="relative -rotate-6 px-3 text-center font-display text-xs/4 text-ink">{children}</div>
    </div>
  );
}
