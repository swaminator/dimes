"""
    uv run ingest                    # nightly: catch up missed days, re-pull recent ones
    uv run ingest --date 2026-10-24  # one specific day
    uv run ingest --renormalize --date 2026-10-24  # rebuild from stored raw responses
"""

import argparse
import sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from dimes_ingest import db
from dimes_ingest.fetch import fetch_day
from dimes_ingest.normalize import missing_sources, normalize

NBA_TZ = ZoneInfo("America/New_York")  # NBA game dates are Eastern

# Re-pull this many recent days each night to pick up NBA.com stat corrections.
# 8 covers a full Monday–Sunday scoring week until the Tuesday 9am cutoff (RULEBOOK §10).
RECHECK_DAYS = 8


def plan_days(
    yesterday: date,
    ingested: set[date],
    incomplete: frozenset[date] | set[date] = frozenset(),
    recheck_days: int = RECHECK_DAYS,
) -> list[date]:
    """
    Days to pull, oldest first. We only roll forward: with nothing ingested yet, that's
    just yesterday. Otherwise every day missed since the last ingested one, recent days
    we already have (to pick up corrections), and any day still waiting on tracking data.
    """
    if not ingested:
        return [yesterday]
    last = max(ingested)
    missed = {last + timedelta(days=n) for n in range(1, (yesterday - last).days + 1)}
    recent = {yesterday - timedelta(days=n) for n in range(recheck_days)} & ingested
    return sorted(missed | recent | set(incomplete))


def ingest_day(conn, day: date) -> str:
    """Pull, normalize and save one day. Returns a one-line summary."""
    payloads = fetch_day(day)
    games = normalize(payloads)
    db.save_day(conn, day, payloads, games)
    if not games:
        return f"{day}: no games"
    missing = missing_sources(payloads)
    waiting = f" (partial; waiting on {', '.join(missing)})" if missing else ""
    return f"{day}: {len(games)} player games{waiting}"


def main() -> None:
    parser = argparse.ArgumentParser(description="Pull per-game NBA stats into the Dimes database.")
    parser.add_argument("--date", type=date.fromisoformat, help="ingest just this day (YYYY-MM-DD)")
    parser.add_argument("--renormalize", action="store_true", help="rebuild --date from stored raw responses")
    args = parser.parse_args()

    if args.renormalize and not args.date:
        parser.error("--renormalize needs --date")

    with db.connect() as conn:
        if args.renormalize:
            payloads = db.stored_payloads(conn, args.date)
            if not payloads:
                sys.exit(f"No stored responses for {args.date}")
            games = normalize(payloads)
            db.save_day(conn, args.date, payloads, games)
            print(f"{args.date}: rebuilt {len(games)} player games from stored responses")
            return

        yesterday = datetime.now(NBA_TZ).date() - timedelta(days=1)
        ingested, incomplete = db.ingested_days(conn)
        days = [args.date] if args.date else plan_days(yesterday, ingested, incomplete)

        failures = 0
        for day in days:
            try:
                print(ingest_day(conn, day))
            except Exception as exc:
                failures += 1
                db.record_error(conn, day, f"{type(exc).__name__}: {exc}")
                print(f"{day}: FAILED {type(exc).__name__}: {exc}", file=sys.stderr)

    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
