import { Basketball } from "@/components/arcade/basketball";
import { cn } from "@/lib/utils";

// One cycle from RULEBOOK.md §2: draft, three Swiss weeks, then the final.
const STAGES = [
  { label: "SUN", title: "Draft day", body: "New player pool. Prices fall for an hour. Grab your five." },
  { label: "WK 1", title: "Tip-off", body: "Head-to-head against a random rival." },
  { label: "WK 2", title: "Matchup", body: "Play a team with the same record as you." },
  { label: "WK 3", title: "Semis", body: "Unbeatens collide. The top two reach the final." },
  { label: "WK 4", title: "The final", body: "One game for the monthly title. Everyone else plays for bonus cash.", final: true },
];

/** The monthly competition as a timeline that loops back to the next draft. */
export function MonthTimeline() {
  return (
    <div>
      <ol role="list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {STAGES.map((stage, i) => (
          <li
            key={stage.label}
            className={cn(
              "relative arcade-panel flex flex-col p-5",
              stage.final && "border-fire-orange shadow-[6px_6px_0_var(--color-ink),0_0_32px_-4px_var(--color-fire-orange)] sm:col-span-2 lg:col-span-1",
            )}
          >
            {/* Not cn(): tailwind-merge would treat text-led as a color and drop it. */}
            <p className={stage.final ? "font-pixel text-sm text-fire-yellow" : "text-led text-sm"}>
              {stage.label}
            </p>
            <h3 className={cn("mt-3 font-display text-lg text-white", stage.final && "text-fire-yellow")}>
              {stage.title}
            </h3>
            <p className="mt-2 text-sm text-pretty text-muted-foreground">{stage.body}</p>
            {stage.final && (
              <Basketball className="absolute -top-4 -right-3 size-10 animate-bounce" />
            )}
            {/* Arrow to the next stage on wide screens. */}
            {i < STAGES.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-1/2 -right-3.5 z-10 grid size-6 -translate-y-1/2 place-items-center rounded-full bg-ink font-pixel text-[0.5rem] text-neon-cyan ring-2 ring-neon-cyan/50 max-lg:hidden"
              >
                ▶
              </span>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-col gap-3 rounded-xl border-2 border-dashed border-neon-pink/60 bg-ink/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-3 font-display text-lg text-neon-pink">
          <span aria-hidden="true" className="text-2xl">↻</span>
          Then it all resets: new pool, new draft, new month.
        </p>
        <p className="text-led text-[0.625rem]">6 TITLES PER SEASON</p>
      </div>
    </div>
  );
}
