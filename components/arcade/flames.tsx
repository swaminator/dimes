import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

// Height (as a fraction of the row) of each flame, left to right.
const FLAMES = [0.55, 0.8, 0.65, 1, 0.75, 0.9, 0.6, 0.85, 0.5];

/** A row of flickering cartoon flames. Size it with the className (e.g. h-24 w-full). */
export function Flames({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none flex items-end justify-center", className)}>
      {FLAMES.map((height, i) => (
        <svg
          key={i}
          viewBox="0 0 100 140"
          preserveAspectRatio="none"
          className="-mx-[2%] h-(--flame-height) w-[16%] origin-bottom animate-flame [animation-delay:var(--flame-delay)]"
          style={
            {
              "--flame-height": `${height * 100}%`,
              "--flame-delay": `${(i * 0.17) % 0.9}s`,
            } as CSSProperties
          }
        >
          <defs>
            <linearGradient id={`flame-outer-${i}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--color-fire-red)" />
              <stop offset="60%" stopColor="var(--color-fire-orange)" />
              <stop offset="100%" stopColor="var(--color-fire-orange)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`flame-inner-${i}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="white" />
              <stop offset="50%" stopColor="var(--color-fire-yellow)" />
              <stop offset="100%" stopColor="var(--color-fire-yellow)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M50 0C58 35 95 50 88 95C84 122 68 140 50 140C32 140 16 122 12 95C5 50 42 35 50 0Z"
            fill={`url(#flame-outer-${i})`}
          />
          <path
            d="M50 45C55 70 75 80 70 108C67 126 59 140 50 140C41 140 33 126 30 108C25 80 45 70 50 45Z"
            fill={`url(#flame-inner-${i})`}
          />
        </svg>
      ))}
    </div>
  );
}
