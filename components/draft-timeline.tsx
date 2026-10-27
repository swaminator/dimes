import { LocalTime } from "@/components/local-time";

export type ScheduleIso = { revealAt: string; tickerStartAt: string; tickerEndAt: string; lockAt: string };

/** The four steps of draft day with their times. */
export function DraftTimeline({ schedule }: { schedule: ScheduleIso }) {
  const steps = [
    { when: schedule.revealAt, what: "The pool opens", detail: "See all 64 players, their grades and this month's 4 categories. Start setting claim orders." },
    { when: schedule.tickerStartAt, what: "Prices start falling", detail: "Orders fill automatically, and Buy now opens." },
    { when: schedule.tickerEndAt, what: "Everyone left is $1", detail: "The scramble: first come, first served." },
    { when: schedule.lockAt, what: "Rosters lock", detail: "Empty slots are filled at random." },
  ];
  return (
    <ol role="list" className="flex flex-col gap-3">
      {steps.map((s, i) => (
        <li key={s.what} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
          <span className="row-span-2 grid size-7 place-items-center rounded-full bg-ink font-pixel text-[0.625rem] text-neon-cyan ring-1 ring-neon-cyan/50">
            {i + 1}
          </span>
          <p className="font-display text-white">
            {s.what}{" "}
            <span className="font-sans text-sm text-muted-foreground">
              · <LocalTime iso={s.when} />
            </span>
          </p>
          <p className="text-sm text-pretty text-muted-foreground">{s.detail}</p>
        </li>
      ))}
    </ol>
  );
}
