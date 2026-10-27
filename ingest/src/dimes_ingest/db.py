"""Writes to the Dimes Postgres database (schema lives in lib/db/schema.ts)."""

import os
from datetime import date
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

from dimes_ingest.normalize import PlayerGame, missing_sources, result_set

ENV_FILE = Path(__file__).resolve().parents[3] / ".env.local"


def database_url() -> str:
    """DATABASE_URL from the environment, else from the app's .env.local."""
    if url := os.environ.get("DATABASE_URL"):
        return url
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text().splitlines():
            key, _, value = line.partition("=")
            if key.strip() == "DATABASE_URL":
                return value.strip().strip('"')
    raise SystemExit("DATABASE_URL isn't set and wasn't found in .env.local")


def connect() -> psycopg.Connection:
    return psycopg.connect(database_url())


def ingested_days(conn: psycopg.Connection) -> tuple[set[date], set[date]]:
    """(days already pulled, including partial and no-game days; partial days still to complete)."""
    rows = conn.execute(
        "select game_date, status from ingest_days where status in ('ok', 'partial', 'no_games')"
    ).fetchall()
    return {day for day, _ in rows}, {day for day, status in rows if status == "partial"}


def save_day(conn: psycopg.Connection, day: date, payloads: dict[str, dict], games: list[PlayerGame]) -> None:
    """Replace everything stored for `day` in one transaction."""
    with conn.transaction():
        for source, payload in payloads.items():
            conn.execute(
                """insert into nba_raw_responses (game_date, source, payload, row_count, fetched_at)
                   values (%s, %s, %s, %s, now())
                   on conflict (game_date, source) do update
                   set payload = excluded.payload, row_count = excluded.row_count, fetched_at = now()""",
                (day, source, Jsonb(payload), len(result_set(payload)["rowSet"])),
            )

        with conn.cursor() as cur:
            cur.executemany(
                """insert into nba_players (id, name, team_id, team_abbr, updated_at)
                   values (%s, %s, %s, %s, now())
                   on conflict (id) do update
                   set name = excluded.name, team_id = excluded.team_id,
                       team_abbr = excluded.team_abbr, updated_at = now()""",
                [(g.player_id, g.name, g.team_id, g.team_abbr) for g in games],
            )
            # A stat correction can remove a player from a day, so replace the whole day.
            cur.execute("delete from player_games where game_date = %s", (day,))
            cur.executemany(
                """insert into player_games (player_id, game_date, team_abbr, minutes, stats, updated_at)
                   values (%s, %s, %s, %s, %s, now())""",
                [(g.player_id, day, g.team_abbr, g.minutes, Jsonb(g.stats)) for g in games],
            )

        missing = missing_sources(payloads)
        status = "no_games" if not games else "partial" if missing else "ok"
        _mark_day(conn, day, status, len(games), missing)


def record_error(conn: psycopg.Connection, day: date, error: str) -> None:
    """Note a failed day, unless it already has good data (a failed re-pull keeps the old rows)."""
    with conn.transaction():
        conn.execute(
            """insert into ingest_days (game_date, status, player_count, error, fetched_at)
               values (%s, 'error', 0, %s, now())
               on conflict (game_date) do update
               set error = excluded.error, fetched_at = now()
               where ingest_days.status = 'error'""",
            (day, error[:2000]),
        )


def _mark_day(conn: psycopg.Connection, day: date, status: str, count: int, missing: list[str]) -> None:
    conn.execute(
        """insert into ingest_days (game_date, status, player_count, missing_sources, error, fetched_at)
           values (%s, %s, %s, %s, null, now())
           on conflict (game_date) do update
           set status = excluded.status, player_count = excluded.player_count,
               missing_sources = excluded.missing_sources, error = null, fetched_at = now()""",
        (day, status, count, missing),
    )


def stored_payloads(conn: psycopg.Connection, day: date) -> dict[str, dict]:
    """The raw responses saved for a day, for re-normalizing without refetching."""
    rows = conn.execute("select source, payload from nba_raw_responses where game_date = %s", (day,)).fetchall()
    return {source: payload for source, payload in rows}
