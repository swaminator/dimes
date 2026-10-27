import { cn } from "@/lib/utils";

/** A pixel-style "price falling" arrow. The pixel font has no ▼ glyph. */
export function DownArrow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 8" aria-hidden="true" className={cn("inline-block h-[0.6em] w-[0.75em]", className)}>
      <path d="M0 0h10v2H8v2H6v2H4V4H2V2H0z" fill="currentColor" />
    </svg>
  );
}
