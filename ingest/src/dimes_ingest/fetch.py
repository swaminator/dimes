"""Fetch one game day from NBA.com through nba_api."""

import time
from datetime import date

from dimes_ingest.sources import SOURCES

REQUEST_PAUSE_S = 1.0  # NBA.com throttles rapid requests
TIMEOUT_S = 60
RETRIES = 3


def season_for(day: date) -> str:
    """NBA season label, e.g. 2026-10-24 → "2026-27"."""
    start = day.year if day.month >= 8 else day.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def fetch_day(day: date) -> dict[str, dict]:
    """Raw responses for every source, keyed by source name. Raises if any source fails."""
    nba_day = day.strftime("%m/%d/%Y")
    payloads: dict[str, dict] = {}
    for source in SOURCES:
        payloads[source.name] = _fetch_with_retries(source, nba_day, season_for(day))
        time.sleep(REQUEST_PAUSE_S)
    return payloads


def _fetch_with_retries(source, nba_day: str, season: str) -> dict:
    for attempt in range(1, RETRIES + 1):
        try:
            return source.endpoint(
                season=season,
                season_type_all_star="Regular Season",
                date_from_nullable=nba_day,
                date_to_nullable=nba_day,
                timeout=TIMEOUT_S,
                **source.params,
            ).get_dict()
        except Exception:
            if attempt == RETRIES:
                raise
            time.sleep(5 * attempt)
    raise AssertionError("unreachable")
