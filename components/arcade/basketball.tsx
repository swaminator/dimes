import { cn } from "@/lib/utils";

/** A cartoon basketball: orange ball, ink seams. */
export function Basketball({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("shrink-0", className)}>
      <defs>
        <radialGradient id="ball-shine" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="var(--color-fire-yellow)" />
          <stop offset="45%" stopColor="var(--color-fire-orange)" />
          <stop offset="100%" stopColor="var(--color-fire-red)" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#ball-shine)" stroke="var(--color-ink)" strokeWidth="4" />
      <g fill="none" stroke="var(--color-ink)" strokeWidth="3" strokeLinecap="round">
        <path d="M3 32h58" />
        <path d="M32 3v58" />
        <path d="M12 11c8 8 8 34 0 42" />
        <path d="M52 11c-8 8-8 34 0 42" />
      </g>
    </svg>
  );
}
