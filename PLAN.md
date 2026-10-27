# Dimes Build Plan

How we build Dimes' first format from [RULEBOOK.md](RULEBOOK.md) as a Next.js app.

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| App | Next.js (App Router), TypeScript, Tailwind, shadcn/ui | Server components for data-heavy pages, server actions for writes |
| Database | Postgres on **Supabase** | One service gives us the database, auth and realtime |
| ORM | Drizzle | Typed schema and migrations in the repo |
| Auth | Supabase Auth, magic-link email | No passwords for a friends league |
| Live updates | Supabase Realtime | The Ticker board updates instantly when someone claims a player |
| Email | Resend | Draft reminders, weekly results |
| Hosting | Vercel | |
| Stats ingest | Python + [nba_api](https://github.com/swar/nba_api), in `ingest/` (see section 4) | The most complete client for NBA.com's stats. Can't run on Vercel; NBA.com blocks most cloud IPs |

---

## 2. Architecture: time drives everything

Almost every rule is "at time X, Y happens": the pool reveal on Thursday, Ticker price drops, roster lock, the category reveal, the stat-correction deadline. Instead of many fragile scheduled jobs, there's **one idempotent function**:

```
advance(league, now)  →  performs every transition that is due, in order
```

- It runs on a cron every 10 minutes **and** at the start of any request that reads or writes league state. A missed cron can never leave the league stuck.
- It runs inside a Postgres advisory lock per league, so two calls never double-settle.
- `now` comes from a clock helper that dev mode can override. That lets us **time-travel through a whole cycle** in an afternoon instead of 4 weeks.

### The Ticker works the same way

Prices are **a pure function of time**: `price(openingPrice, t)`. Nothing updates prices in the database. To settle orders:

```
settleTicker(cycle, upTo)  →  replay every 10-minute tick not yet settled, filling orders in rule order
```

- **Buy now** at time `t` first settles every tick up to `t`, then makes the purchase, so buy-now always respects the order queue.
- A fill that's processed late still gets the correct tick time and price.
- Every fill is written as an event, which also feeds the live claims feed.

### Pure engines, heavily tested

The game logic lives in `lib/engine/` as pure TypeScript with no database access:

| Module | Does |
|---|---|
| `categories.ts` | The 8 categories and 56 stats as config: label, direction (↑/↓), kind (total or rate) and formula over raw fields |
| `scoring.ts` | Team week stat lines with the 3-game cap, Captain doubling, team-level rates and the 150-minute minimum. Matchup and Bounty results |
| `ticker.ts` | Price curve, tick replay, fill rules (budget reserve, ties, priority order) |
| `swiss.ts` | Week 2–3 pairing with no rematches, final seeding, tiebreakers |
| `pool.ts` | Player value model, tiers, random draw, opening prices |

These hold the rules most likely to have subtle bugs, so each gets thorough unit tests (Vitest) written straight from the rulebook's examples.

---

## 3. Data model

```
── League & people ─────────────────────────────────────
users            Supabase auth users
leagues          id, name, season ('2026-27'), commissioner_id, timezone, invite_code,
                 buy_in (whole dollars, $20–$500 = draft budget), payment_info  ✅ built
teams            id, league_id, user_id, name

── Dues (the app never holds money; RULEBOOK §8) ───────
dues             cycle_id, team_id, amount (= league buy_in at cycle start),
                 paid_at, marked_by (commissioner), PK (cycle_id, team_id)
                 → a team can claim players only once its row has paid_at
payouts          cycle_id, team_id, amount (70% champion / 30% runner-up),
                 paid_at — the commissioner marks payouts done

── Calendar ────────────────────────────────────────────
cycles           id, league_id, number (1–6), week1_start, status
                 (scouting | drafting | active | complete), priority_order int[]
weeks            id, cycle_id, number (1–4), starts_at, ends_at,
                 category_key, revealed_at, finalized_at
                 (category_key is never sent to clients before revealed_at)

── NBA data (✅ built in Phase 2) ──────────────────────
nba_players      id (NBA person id), name, team_id, team_abbr
player_games     player_id, game_date, team_abbr, minutes,
                 stats jsonb ← counts + makes/attempts keyed by our field names
                 (ingest/src/dimes_ingest/sources.py); null = not published yet
                 PK (player_id, game_date)  — a player plays at most once a day
nba_raw_responses game_date, source, payload jsonb, row_count
                 (latest raw response, so we can re-normalize without refetching)
ingest_days      game_date, status (ok | partial | no_games | error), missing_sources

── Draft ───────────────────────────────────────────────
pool_players     cycle_id, player_id, tier, projected_value, opening_price,
                 claimed_by_team, price_paid, claimed_at, claim_method
                 (ticker | buy_now | scramble | autofill | swap)
claim_orders     id, cycle_id, team_id, pool_player_id, max_price,
                 status (open | filled | outbid | cancelled), filled_price,
                 created_at, updated_at
ticker_state     cycle_id, settled_through (timestamp)

── Rosters & play ──────────────────────────────────────
roster_slots     id, team_id, cycle_id, player_id, acquired_at, released_at
                 (a swap closes one slot and opens another, so history is kept)
captains         team_id, week_id, player_id, set_at
wallet_entries   team_id, cycle_id, amount, reason
                 (draft_budget | purchase | bounty_prize | swap) — balance = sum
matchups         id, week_id, team_a, team_b, kind (regular | final),
                 result jsonb (per-stat values and winners), stats_won_a/b,
                 winner_team_id
bounty_results   week_id, team_id, points, rank
```

Standings, records and the season table are **computed from `matchups`**, not stored. That leaves one source of truth.

Raw counting stats (makes, attempts, minutes) are stored per game rather than NBA's percentages. That's what lets us compute team-level rates and apply the 3-game cap correctly.

---

## 4. NBA stats ingest

### The key trick: one day at a time

The rulebook's 3-game cap means we need stats **per game**. Most of NBA.com's tracking stats (drives, catch-and-shoot, speed, …) only come as totals over a date range. But players play at most one game per day, so **querying a single day (`DateFrom = DateTo = that day`) returns per-game numbers**. One pass of about 14 calls per game day covers all 56 stats.

### Where each stat comes from

*All field names were checked against live responses in the Phase 0 spike (see below).*

Each endpoint below is an nba_api class (`nba_api.stats.endpoints.LeagueDashPtStats`, and so on).

| Endpoint (per day) | Provides |
|---|---|
| `leaguedashplayerstats` · Base | MIN, PTS, REB, OREB, AST, STL, BLK, TOV, FGM/FGA, FG3M, FTM/FTA |
| `leaguedashplayerstats` · Advanced | REB%, OREB%, Net rating, PIE (minute-weighted) |
| `leaguedashplayerstats` · Misc | Points in paint, second-chance points, fast-break points, points off turnovers |
| `leaguehustlestatsplayer` | Deflections, charges drawn, loose balls recovered, screen assists, contested shots, box outs |
| `leaguedashptstats` · Passing | Potential assists, assist points created, secondary assists |
| `leaguedashptstats` · Possessions | Touches, paint touches, post touches |
| `leaguedashptstats` · Drives | Drives |
| `leaguedashptstats` · CatchShoot | Catch-and-shoot FGM/FGA/3PM (eFG% computed) |
| `leaguedashptstats` · PullUpShot | Pull-up FGM/FGA/3PM (eFG% computed) |
| `leaguedashptstats` · Rebounding | Rebound chances, contested rebounds |
| `leaguedashptstats` · SpeedDistance | Miles, defensive miles, average speed |
| `leaguedashplayershotlocations` | Restricted-area FGM/FGA |
| `leaguedashptdefend` · Less Than 6 Ft | Opponent FGM/FGA at the rim |

Computed from raw fields: TS%, AST/TO, turnover ratio, FT%, both eFG%s, every Per 36 stat.

### Phase 0 spike results (October 26, 2026)

`ingest/spike.py` pulled October 24, 2026 (8 games, 170 players) from all 13 sources through nba_api, from a home connection:

- **All 13 sources responded**, each in 0.1–3 seconds, with no throttling at 1 request per second.
- **Every rulebook stat's raw fields are present.** The only correction: assist points created is `AST_PTS_CREATED`.
- **One-day queries are per game:** every row has `GP = 1`.
- **Restricted-area FG** comes from the "Restricted Area" zone in the by-zone shot locations, which have two header rows.
- **Missing rows mean zeros.** Hustle, rebounding and rim defense return fewer players than the box score (159, 154 and 141 of 170). The gaps are spread across teams, not one game, and fit NBA.com dropping all-zero rows (for example, every player missing from rebounding had 0 rebounds). The ingest treats a missing row as zeros for that source.
- **Tracking data is published late** (found in Phase 2). At noon Pacific on October 27, five tracking sources (passing, touches, drives, rebounding, speed and distance) still had no rows for October 26, while the box score and the other sources did. The ingest treats an empty source on a day with games as "not published yet": those stats are stored as unknown (null), never 0, and the day is marked partial until it's complete.

### Running it (built in Phase 2)

- **The ingest is a separate Python project** in `ingest/`, managed with `uv`, that writes straight to Postgres. The Next.js app never calls NBA.com; it only reads our tables.
  - `uv run ingest`: the nightly run (below).
  - `uv run ingest --date 2026-10-24`: one specific day.
  - `uv run ingest --renormalize --date …`: rebuild a day from its stored raw responses, after fixing a mapping bug.
- **Rolling forward only, no backfill.** The first run pulls yesterday. After that, each run pulls:
  - every day missed since the last one (if the Mac was off);
  - the last 8 days again, to pick up stat corrections until the Tuesday cutoff;
  - any day still marked partial.
- Draft pricing doesn't need stored history: when a pool is generated, one NBA.com request returns each player's last-30-day totals.
- **Tables:** `player_games` (one row per player per day, raw counts in `stats`), `nba_players`, `nba_raw_responses` (latest raw response per day and source), `ingest_days` (status per day: ok, partial with the missing sources, no_games, error).
- **NBA.com blocks most cloud IPs** (Vercel, AWS and often GitHub Actions), so the ingest runs **on the Mac** as a launchd job: `ingest/scripts/schedule.sh install` runs it at 1am, 7am and 1pm local time (4am, 10am, 4pm Eastern). launchd runs a missed job when the Mac wakes.
- **Rate:** 13 requests per day pulled, 1 per second with retries. A normal night is about 9 days × 13 = ~2 minutes.
- **Game schedule** (how many games each team plays in a week, for scouting) is still to do; it comes with the draft in Phase 4.

---

## 5. Pages

| Route | What it shows |
|---|---|
| `/` | Landing page and sign in |
| `/leagues` | My leagues, create a league |
| `/join/[code]` | Accept an invite |
| `/l/[id]` | **League home:** this week's category, my matchup score so far, countdown to the next event (lock, reveal, Ticker), standings snapshot |
| `/l/[id]/matchup/[week]` | **Head-to-head:** the 7 stats side by side, who's winning each, each player's contribution, Captain highlighted, games used out of 3 |
| `/l/[id]/team/[team]` | Roster, **Captain picker**, swap fund, **swap flow** |
| `/l/[id]/standings` | Swiss bracket for the cycle, final, Bounty Week table, season titles |
| `/l/[id]/draft` | **The Ticker** (below) |
| `/l/[id]/players/[player]` | Player card: recent stats through each of the 8 categories, game log, upcoming schedule |
| `/l/[id]/rules` | The rulebook, rendered |
| `/l/[id]/admin` | Commissioner tools: invites, excluding injured players from the pool, re-running a week's scoring, and in dev the time-travel clock |

### The Ticker page

The centerpiece and the hardest page to get right.

- **Board:** every pool player with tier, current price (live), price at your order, and a mini price curve showing where the price will be at any time on Sunday.
- **Scouting mode (Thursday–Sunday 9am):** the same board, sortable by each of the cycle's 4 categories. Orders can already be placed.
- **My orders panel:** budget, money committed, the budget-reserve rule shown clearly ("You can bid at most $41 on your next player").
- **Live feed:** "Jokić claimed by Raj at $48." It arrives through Supabase Realtime.
- **Mobile first.** People will check this on their phones all Sunday.

---

## 6. Phases

| Phase | Goal | Done when |
|---|---|---|
| **0. Data spike** ✅ | Prove the ingest works | Done October 26, 2026: all 13 sources work per game from a home connection (section 4). Cloud runners not tested; NBA.com is known to block them |
| **1. Foundations** ✅ | App skeleton | Done October 27, 2026: Next.js 16 + local Supabase + Drizzle; email sign-in (link or 6-digit code); create a league, invite link, join up to 8 teams, rename your team |
| **2. Ingest** ✅ | Real data flowing | Done October 27, 2026: `uv run ingest` rolls forward nightly, catches up missed days, re-pulls for corrections and late tracking data; 16 tests on real responses; launchd schedule script |
| **3. Scoring** ✅ | First visible game | Done October 27, 2026: `lib/engine/` (8 categories, 3-game cap, Captain ×2, team-level rates, 150-minute minimum, forfeits, tiebreakers, pending tracking data), 20 Vitest tests; `/scrimmage` plays any two lineups on real stats. Real rosters arrive with the draft in Phase 4, so there's no hand-set roster table |
| **4. The Ticker** | The draft | Pool generation, prices scaled to the buy-in, orders, settlement, live board, scramble and auto-fill; dues: the commissioner marks teams paid, and unpaid teams can't claim; a full simulated Sunday in dev |
| **5. Cycle loop** | Full game | `advance()` runs the whole cycle: reveals, Swiss pairing, final, Bounty Week, Captain, swaps, stat-correction window, wallet ledger, pot payouts owed after the final |
| **6. Polish** | Ready for friends | Email reminders, player cards, season standings, a dry run of one cycle on time-travel |

Phases 3 and 4 don't need live data. They can run on saved fixtures, so they don't wait on phase 0's outcome.

---

## 7. Risks

1. **NBA.com data access (biggest risk).** The stats API is unofficial and undocumented, and NBA.com changes it without notice. NBA.com's terms of use restrict using its stats in fantasy games; we've decided to accept that for a private league. If an endpoint breaks, we fix the ingest; the app is unaffected because it only reads our tables. If NBA.com ever becomes unusable, balldontlie (paid) covers about 80% of our stats per game, and we'd swap the rest.
2. **Tracking data delays and gaps.** Hustle and tracking numbers sometimes appear late or get revised. The 10am re-pull and the Tuesday deadline cover most of this.
3. **Ticker concurrency.** Many people pressing "buy now" at the same moment. Covered by the per-league lock and running settlement inside transactions; phase 4 includes a load test of the board.
4. **Value model quality.** Bad opening prices make the draft dull (everyone waits) or chaotic (stars go too cheap). Version 1 uses a simple z-score model with tunable settings; we tune it after simulated drafts.
