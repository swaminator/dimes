import { DownArrow } from "@/components/arcade/down-arrow";

// `falling` items get a red price-drop arrow.
const ITEMS = [
  { text: "JOKIĆ $48", falling: true },
  { text: "CLAIMED: WEMBY $57 → MISSION MONEYBALLERS" },
  { text: "THIS WEEK: HUSTLE" },
  { text: "SGA $51", falling: true },
  { text: "STEAL! CARUSO $3" },
  { text: "DRAFT SUNDAY 1PM" },
  { text: "BRUNSON $22", falling: true },
  { text: "FINAL: DOGPATCH DIMES 5–2 BERNAL BUCKETS" },
  { text: "EDWARDS $39", falling: true },
  { text: "BOUNTY WEEK: +$15" },
];

/** A scrolling LED scoreboard strip. Content is doubled so the loop is seamless. */
export function LedMarquee() {
  return (
    <div className="relative overflow-hidden border-y-2 border-neon-pink/50 bg-ink py-3">
      <div className="flex w-max animate-marquee">
        {[0, 1].map((copy) => (
          <ul
            key={copy}
            role="list"
            aria-hidden={copy === 1}
            className="flex shrink-0 items-center gap-10 pr-10 text-led text-[0.6875rem]"
          >
            {ITEMS.map((item) => (
              <li key={item.text} className="flex items-center gap-2 whitespace-nowrap">
                {item.falling && <DownArrow className="text-fire-red" />}
                {item.text}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
