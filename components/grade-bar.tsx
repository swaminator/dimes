import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** A 0–100 category grade: label, number and a bar colored by tier. */
export function GradeBar({ label, value }: { label: string; value: number }) {
  const color = value >= 80 ? "bg-fire-yellow" : value >= 60 ? "bg-fire-orange" : value >= 40 ? "bg-neon-cyan" : "bg-white/30";
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-1">
        <span className="truncate text-[0.6875rem] text-muted-foreground">{label}</span>
        <span className="font-display text-xs text-white tabular-nums">{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className={cn("h-full w-(--grade) rounded-full", color)} style={{ "--grade": `${value}%` } as CSSProperties} />
      </div>
    </div>
  );
}
