import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PriceCurve } from "@/components/rules/price-curve";
import { SwissBracket } from "@/components/rules/swiss-bracket";
import { CATEGORIES } from "@/lib/engine/categories";
import { TIERS, TOP_OPEN_SHARE } from "@/lib/engine/pool";
import { GAME_CAP, MIN_RATE_MINUTES } from "@/lib/engine/scoring";
import { ROSTER_SIZE, TICKS } from "@/lib/engine/ticker";

export const metadata: Metadata = {
  title: "Rules",
  description: "How the Ticker draft and the monthly tournament work.",
};

const LEAGUE_SIZE = 8;
const POOL_SIZE = TIERS.reduce((n, t) => n + t.count, 0);
const TIER_NAMES = { star: "Stars", rotation: "Rotation", bench: "Bench" };

const TOC = [
  {
    part: "The Ticker",
    items: [
      ["big-idea", "The big idea"],
      ["pool", "The player pool"],
      ["budget", "Your budget"],
      ["timeline", "Draft day"],
      ["prices", "Falling prices"],
      ["claiming", "Claiming players"],
      ["collisions", "When orders collide"],
      ["scramble", "Scramble and lock"],
      ["strategy", "Strategy"],
    ],
  },
  {
    part: "The tournament",
    items: [
      ["season", "The season"],
      ["matchups", "Weekly matchups"],
      ["categories", "The 8 categories"],
      ["counting", "How stats count"],
      ["captain", "Captain"],
      ["swiss", "Who you play"],
      ["bounty", "Bounty Week"],
      ["swaps", "Swaps and injuries"],
      ["money", "Buy-in and the pot"],
    ],
  },
] as const;

export default function RulesPage() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-12 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="On this page" className="max-lg:hidden">
        <div className="sticky top-24 flex flex-col gap-6">
          {TOC.map((group) => (
            <div key={group.part}>
              <p className="font-pixel text-[0.5625rem] text-neon-cyan">{group.part.toUpperCase()}</p>
              <ul role="list" className="mt-3 flex flex-col gap-1.5 text-sm">
                {group.items.map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`} className="text-muted-foreground hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <article className="flex min-w-0 flex-col gap-16">
        <header className="flex flex-col gap-4">
          <p className="text-led text-[0.625rem]">THE RULEBOOK</p>
          <h1>
            <span className="arcade-italic text-chrome text-4xl sm:text-5xl">How Dimes works</span>
          </h1>
          <p className="max-w-[62ch] text-lg text-pretty text-muted-foreground">
            Dimes is fantasy basketball played one month at a time. Each month starts with a draft
            where prices fall until someone blinks, then three weeks of head-to-head matchups and a
            final.
          </p>
          <ul role="list" className="grid gap-3 sm:grid-cols-3">
            {[
              ["Draft five", "A 64-player pool, a budget equal to your buy-in, and an hour of falling prices."],
              ["Win the week", "Each week is one category of seven stats. Win more stats than your opponent."],
              ["Win the month", "Three weeks of matchups, then the top two meet in the final. Then everyone drafts again."],
            ].map(([title, body]) => (
              <li key={title} className="arcade-panel p-4">
                <p className="font-display text-fire-yellow">{title}</p>
                <p className="mt-1 text-sm text-pretty text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </header>

        {/* ── Part 1: the Ticker ─────────────────────────────────────── */}
        <PartHeading number={1} title="The Ticker" subtitle="The draft. Every player's price falls through the day, and each one goes to whoever claims them first." />

        <Section id="big-idea" title="The big idea">
          <P>
            There are no draft picks and no turns. Every player in the pool starts at a high price,
            and every price falls on a schedule. You decide when a player is cheap enough to take.
          </P>
          <P>
            Wait too long and someone else gets him. Pay too early and you&apos;ll be short on cash for
            the rest of your team. That&apos;s the whole game.
          </P>
        </Section>

        <Section id="pool" title="The player pool">
          <P>
            Each draft has a fresh pool of {POOL_SIZE} NBA players, drawn at random in three tiers so
            every pool has a fair mix:
          </P>
          <table className="w-full max-w-md text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-2 font-normal">Tier</th>
                <th className="py-2 text-right font-normal">Players</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map((t) => (
                <tr key={t.tier} className="border-t border-white/10">
                  <td className="py-2">{TIER_NAMES[t.tier]}</td>
                  <td className="py-2 text-right tabular-nums">{t.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <P>
            {LEAGUE_SIZE} teams × {ROSTER_SIZE} players means {LEAGUE_SIZE * ROSTER_SIZE} get drafted. The other{" "}
            {POOL_SIZE - LEAGUE_SIZE * ROSTER_SIZE} stay available for swaps during the month.
          </P>
          <Callout title="Grades: how a player did last week">
            Every player has a grade from 0 to 100 in each of the 8 categories: their percentile last
            week among everyone who played. A 90 in Hustle means they out-hustled 90% of the league.
            Grades use the same {GAME_CAP}-game cap as real scoring. On the draft board, tap a player
            to see all their stats behind each grade.
          </Callout>
          <P>
            The draft also reveals this month&apos;s <strong className="text-white">4 categories</strong>. Opening
            prices come from each player&apos;s grades in those 4, so a player who&apos;s great in this month&apos;s
            categories costs more.
          </P>
        </Section>

        <Section id="budget" title="Your budget">
          <P>
            <strong className="text-white">Your draft budget equals the monthly buy-in.</strong> A $20 buy-in
            means a $20 draft. All prices scale with it: top stars open at about{" "}
            {Math.round(TOP_OPEN_SHARE * 100)}% of the budget.
          </P>
          <Callout title="Always keep $1 per empty slot">
            You can never spend so much that you can&apos;t afford $1 for each slot you still need to
            fill. With $20 and an empty roster, the most you can pay for your first player is{" "}
            <strong className="text-white">$16</strong>: that leaves $4 for the other 4 slots. The draft
            board shows your max bid at all times.
          </Callout>
        </Section>

        <Section id="timeline" title="Draft day">
          <ol role="list" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["SUN NOON", "Pool revealed", "Scouting opens. Study the grades and set claim orders. Nothing fills yet."],
              ["SUN 1PM", "The Ticker", "For one hour, prices fall. Orders fill automatically, and Buy now opens."],
              ["SUN 2PM", "The scramble", "Every player left costs $1. First come, first served."],
              ["SUN 6PM", "Lock", "Empty slots are filled at random at $1, and rosters lock."],
            ].map(([when, title, body]) => (
              <li key={title} className="arcade-panel flex flex-col gap-1 p-4">
                <p className="text-led text-[0.625rem]">{when}</p>
                <p className="font-display text-white">{title}</p>
                <p className="text-sm text-pretty text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
          <P>
            That&apos;s the default schedule. <strong className="text-white">The commissioner can change it</strong>{" "}
            when starting the draft, or any time before prices start falling: when the pool is revealed,
            when prices start falling, how long they take to reach $1 (10 minutes to 10 hours) and how
            long the scramble lasts.
          </P>
        </Section>

        <Section id="prices" title="Falling prices">
          <P>
            Every player&apos;s price falls from their opening price to $1 over the Ticker, in{" "}
            {TICKS} drops: once a minute on the default one-hour Ticker. Prices are always whole dollars.
          </P>
          <P>
            The fall is a curve, not a straight line: <strong className="text-white">expensive players lose
            dollars fastest</strong>. A $75 star drops more than $50 in the first 20 minutes, while a $8
            bench player can only ever drop $7 in the whole hour.
          </P>
          <PriceCurve />
        </Section>

        <Section id="claiming" title="Claiming players">
          <div className="grid gap-4 sm:grid-cols-2">
            <Callout title="Claim orders">
              &ldquo;I&apos;ll take this player at $30 or less.&rdquo; When his price drops to $30 or below, the
              order fills automatically and you pay <strong className="text-white">that moment&apos;s price</strong>,
              which can be under your order. Set as many as you like, from the moment the pool is
              revealed, and change or cancel them any time before they fill.
            </Callout>
            <Callout title="Buy now">
              Take a player instantly at the current price. Only while prices are falling (and for $1
              in the scramble). Use it when you can&apos;t risk waiting.
            </Callout>
          </div>
          <P>
            In the chart above, a $30 order on the star fills at the first drop that takes him to $30
            or less, for whatever the price is then. If you set an order below the current price,
            it simply waits; set one above it and you&apos;ve effectively bought him now.
          </P>
        </Section>

        <Section id="collisions" title="When orders collide">
          <P>Several teams often want the same player. Orders are settled one price drop at a time, in this order:</P>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-pretty text-muted-foreground marker:text-fire-yellow">
            <li>
              <strong className="text-white">The highest order wins.</strong> If you set $40 and a rival set
              $30, you get him the moment the price hits $40.
            </li>
            <li>
              <strong className="text-white">Equal orders go to the team with the worse record</strong> last
              month (then fewer stats won). In the first month, a random order decides.
            </li>
            <li>
              <strong className="text-white">If several of your orders fill at once</strong>, your highest one
              goes first, then the $1-per-slot rule is checked for the next.
            </li>
            <li>
              <strong className="text-white">An order you can&apos;t afford yet stays open</strong> and can fill
              later at a lower price.
            </li>
            <li>
              <strong className="text-white">Once you have {ROSTER_SIZE} players</strong>, your remaining orders
              are cancelled.
            </li>
          </ol>
        </Section>

        <Section id="scramble" title="Scramble and lock">
          <P>
            When prices hit $1, the scramble begins: every player left costs $1, first come, first
            served. When it ends, any empty slots are filled at random from the players nobody took,
            at $1 each, and rosters lock for the month.
          </P>
        </Section>

        <Section id="strategy" title="Strategy">
          <ul role="list" className="grid gap-3 sm:grid-cols-3">
            {[
              ["Know your categories", "Draft for this month's 4 categories. A Hustle monster is worth more in a Hustle month."],
              ["Don't overpay early", "One star at full price can leave you with $1 players everywhere else."],
              ["Save some cash", "Unspent money becomes your swap fund for injuries later in the month."],
            ].map(([title, body]) => (
              <li key={title} className="rounded-xl bg-card p-4 ring-1 ring-white/10">
                <p className="font-display text-sm text-fire-yellow">{title}</p>
                <p className="mt-1 text-sm text-pretty text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </Section>

        {/* ── Part 2: the tournament ─────────────────────────────────── */}
        <PartHeading number={2} title="The tournament" subtitle="Each month is its own competition: three head-to-head weeks, a final, and a champion." />

        <Section id="season" title="The season">
          <P>
            The NBA season is split into <strong className="text-white">6 months</strong> (cycles). Each one
            runs four weeks:
          </P>
          <ol role="list" className="grid gap-3 sm:grid-cols-5">
            {[
              ["DRAFT", "The Ticker"],
              ["WK 1", "Matchup"],
              ["WK 2", "Matchup"],
              ["WK 3", "Matchup"],
              ["WK 4", "Final"],
            ].map(([label, title], i) => (
              <li key={label} className={i === 4 ? "arcade-panel border-fire-orange p-3" : "arcade-panel p-3"}>
                <p className="text-led text-[0.625rem]">{label}</p>
                <p className="mt-1 font-display text-sm text-white">{title}</p>
              </li>
            ))}
          </ol>
          <P>
            The next draft happens on the last Sunday of the month, so there&apos;s always a game on. Every
            team starts each month from scratch, with a new roster. The team with the{" "}
            <strong className="text-white">most monthly titles</strong> wins the season.
          </P>
        </Section>

        <Section id="matchups" title="Weekly matchups">
          <P>
            Each week, you play one opponent in <strong className="text-white">one category</strong> of 7
            stats. Win more of the 7 stats than your opponent and you win the week.
          </P>
          <Callout title="Which category?">
            You know this month&apos;s 4 categories from draft day, but not their order. Each week&apos;s
            category is revealed Sunday at 11pm, right before the week starts.
          </Callout>
        </Section>

        <Section id="categories" title="The 8 categories">
          <ul role="list" className="grid gap-3 sm:grid-cols-2">
            {CATEGORIES.map((c) => (
              <li key={c.key} className="rounded-xl bg-card p-4 ring-1 ring-white/10">
                <p className="font-display text-neon-pink">{c.name}</p>
                <ul role="list" className="mt-2 grid grid-cols-1 gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                  {c.stats.map((s) => (
                    <li key={s.key}>
                      {s.label}
                      {s.lowerIsBetter && <span className="text-fire-yellow"> ↓</span>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <P>↓ means lower is better.</P>
        </Section>

        <Section id="counting" title="How stats count">
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-pretty text-muted-foreground marker:text-fire-yellow">
            <li>
              <strong className="text-white">Only each player&apos;s first {GAME_CAP} games of the week count.</strong>{" "}
              A team that plays four times doesn&apos;t get an edge.
            </li>
            <li>
              <strong className="text-white">Percentages and rates are team stats.</strong> Your team&apos;s total
              makes ÷ total attempts, total stat ÷ total minutes × 36, and so on. One player going
              1-for-1 in 3 minutes barely moves the number.
            </li>
            <li>
              <strong className="text-white">You need {MIN_RATE_MINUTES} team minutes</strong> in the week for
              rate stats to count. Under that, you lose every rate stat in the category.
            </li>
            <li>
              <strong className="text-white">No attempts means a loss.</strong> No pull-up threes all week? You
              lose pull-up eFG%.
            </li>
            <li>
              <strong className="text-white">A tied stat goes to nobody.</strong> If you win the same number of
              stats, total points scored decides it, then the higher seed.
            </li>
          </ol>
        </Section>

        <Section id="captain" title="Captain">
          <P>
            Each week, name one player your <strong className="text-white">Captain</strong>. Their games count
            twice in every stat. You can set the Captain after the week&apos;s category is revealed, up to
            the week&apos;s first tip-off. If you forget, last week&apos;s Captain carries over.
          </P>
        </Section>

        <Section id="swiss" title="Who you play">
          <P>
            There&apos;s no fixed schedule. After a random first week, you always play a team with the
            same record, so by week 3 the unbeaten teams meet in what is effectively a semifinal. You
            never play the same team twice in a month.
          </P>
          <SwissBracket />
          <P>
            After week 3 there&apos;s exactly one 3–0 team. It plays the best 2–1 team in the final,
            chosen by most stats won across the three weeks (then total points). The winner is the
            month&apos;s champion.
          </P>
        </Section>

        <Section id="bounty" title="Bounty Week">
          <P>
            The six teams not in the final play Bounty Week in week 4: everyone is ranked in every
            stat, and the team with the most points wins swap money worth 15% of the buy-in for next
            month.
          </P>
        </Section>

        <Section id="swaps" title="Swaps and injuries">
          <P>
            There&apos;s no injured list. Instead, once a week you can drop a player and pick up anyone
            still unclaimed in the pool, for half their opening price. You pay from your swap fund:
            money left over from the draft, plus any Bounty prize. Unspent swap money disappears at
            the end of the month.
          </P>
        </Section>

        <Section id="money" title="Buy-in and the pot">
          <P>
            The commissioner sets a monthly buy-in ($20–$500). Everyone pays the commissioner
            directly; Dimes never touches or tracks money.
          </P>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["POT", "Buy-in × 8 each month"],
              ["CHAMPION", "70% of the pot"],
              ["RUNNER-UP", "30% of the pot"],
            ].map(([label, body]) => (
              <div key={label} className="arcade-panel p-4">
                <p className="text-led text-[0.625rem]">{label}</p>
                <p className="mt-1 font-display text-white">{body}</p>
              </div>
            ))}
          </div>
        </Section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-8">
          <p className="text-muted-foreground">Questions? Ask your commissioner.</p>
          <Link href="/" className="font-pixel text-[0.625rem] text-neon-cyan hover:text-white">
            ← BACK TO DIMES
          </Link>
        </footer>
      </article>
    </div>
  );
}

function PartHeading({ number, title, subtitle }: { number: number; title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-3 border-t-2 border-neon-pink/40 pt-10">
      <p className="text-led text-[0.625rem]">PART {number}</p>
      <h2>
        <span className="arcade-italic text-ice text-3xl sm:text-4xl">{title}</span>
      </h2>
      <p className="max-w-[60ch] text-lg text-pretty text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-24 flex-col gap-4">
      <h3 id={`${id}-title`} className="font-display text-xl text-fire-yellow">
        {title}
      </h3>
      {children}
    </section>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p className="max-w-[68ch] text-pretty text-muted-foreground">{children}</p>;
}

function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-[68ch] rounded-xl bg-neon-cyan/5 p-4 ring-1 ring-neon-cyan/30">
      <p className="font-display text-sm text-neon-cyan">{title}</p>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">{children}</p>
    </div>
  );
}
