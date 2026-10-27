"""Phase 0 spike: pull one game day from every NBA.com endpoint we need and
check that each rulebook stat's raw fields are present.

    uv run spike.py --date 2026-10-24 [--out DIR]
"""

import argparse
import json
import time
from datetime import date
from pathlib import Path

from nba_api.stats.endpoints import (
    LeagueDashPlayerShotLocations,
    LeagueDashPlayerStats,
    LeagueDashPtDefend,
    LeagueDashPtStats,
    LeagueHustleStatsPlayer,
)

# (name, endpoint class, extra params, raw fields we expect)
SOURCES = [
    ("base", LeagueDashPlayerStats, {"measure_type_detailed_defense": "Base", "per_mode_detailed": "Totals"},
     ["GP", "MIN", "PTS", "REB", "OREB", "AST", "STL", "BLK", "TOV", "FGM", "FGA", "FG3M", "FG3A", "FTM", "FTA"]),
    ("advanced", LeagueDashPlayerStats, {"measure_type_detailed_defense": "Advanced", "per_mode_detailed": "Totals"},
     ["NET_RATING", "PIE", "REB_PCT", "OREB_PCT"]),
    ("misc", LeagueDashPlayerStats, {"measure_type_detailed_defense": "Misc", "per_mode_detailed": "Totals"},
     ["PTS_PAINT", "PTS_2ND_CHANCE", "PTS_FB", "PTS_OFF_TOV"]),
    ("hustle", LeagueHustleStatsPlayer, {"per_mode_time": "Totals"},
     ["DEFLECTIONS", "CHARGES_DRAWN", "LOOSE_BALLS_RECOVERED", "SCREEN_ASSISTS", "CONTESTED_SHOTS", "BOX_OUTS"]),
    ("passing", LeagueDashPtStats, {"pt_measure_type": "Passing", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["POTENTIAL_AST", "AST_PTS_CREATED", "SECONDARY_AST"]),
    ("possessions", LeagueDashPtStats, {"pt_measure_type": "Possessions", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["TOUCHES", "PAINT_TOUCHES", "POST_TOUCHES"]),
    ("drives", LeagueDashPtStats, {"pt_measure_type": "Drives", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["DRIVES"]),
    ("catch_shoot", LeagueDashPtStats, {"pt_measure_type": "CatchShoot", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["CATCH_SHOOT_FGM", "CATCH_SHOOT_FGA", "CATCH_SHOOT_FG3M"]),
    ("pull_up", LeagueDashPtStats, {"pt_measure_type": "PullUpShot", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["PULL_UP_FGM", "PULL_UP_FGA", "PULL_UP_FG3M"]),
    ("rebounding", LeagueDashPtStats, {"pt_measure_type": "Rebounding", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["REB_CHANCES", "REB_CONTEST"]),
    ("speed_distance", LeagueDashPtStats, {"pt_measure_type": "SpeedDistance", "per_mode_simple": "Totals", "player_or_team": "Player"},
     ["DIST_MILES", "DIST_MILES_DEF", "AVG_SPEED"]),
    ("shot_locations", LeagueDashPlayerShotLocations, {"distance_range": "By Zone", "per_mode_detailed": "Totals"},
     []),  # multi-level headers, checked separately
    ("rim_defense", LeagueDashPtDefend, {"defense_category": "Less Than 6Ft", "per_mode_simple": "Totals"},
     ["FGM_LT_06", "FGA_LT_06"]),
]


def season_for(d: date) -> str:
    start = d.year if d.month >= 8 else d.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def first_result_set(payload: dict) -> dict:
    rs = payload.get("resultSets", payload.get("resultSet"))
    return rs[0] if isinstance(rs, list) else rs


def check_shot_locations(rs: dict) -> list[str]:
    """By-zone results have two header rows: zone names, then repeated FGM/FGA/FG_PCT columns."""
    zones = rs["headers"][0]["columnNames"]
    columns = rs["headers"][1]["columnNames"]
    print(f"    zones: {zones}")
    print(f"    columns: {columns[:8]} … ({len(columns)} total)")
    return [] if "Restricted Area" in zones else ["zone 'Restricted Area'"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", default="2026-10-24")
    parser.add_argument("--out", type=Path, default=Path("spike_out"))
    args = parser.parse_args()

    day = date.fromisoformat(args.date)
    nba_day = day.strftime("%m/%d/%Y")
    season = season_for(day)
    args.out.mkdir(parents=True, exist_ok=True)
    print(f"Season {season}, day {nba_day}\n")

    failures = 0
    for name, endpoint, params, expected in SOURCES:
        started = time.monotonic()
        try:
            result = endpoint(
                season=season,
                season_type_all_star="Regular Season",
                date_from_nullable=nba_day,
                date_to_nullable=nba_day,
                timeout=60,
                **params,
            )
            payload = result.get_dict()
        except Exception as exc:  # report and keep going so one bad endpoint doesn't hide the rest
            failures += 1
            print(f"✗ {name}: {type(exc).__name__}: {exc}\n")
            time.sleep(1)
            continue

        (args.out / f"{name}.json").write_text(json.dumps(payload))
        rs = first_result_set(payload)
        rows = len(rs["rowSet"])
        if name == "shot_locations":
            missing = check_shot_locations(rs)
        else:
            headers = rs["headers"]
            missing = [f for f in expected if f not in headers]
        failures += bool(missing) or rows == 0
        mark = "✓" if not missing and rows else "✗"
        print(f"{mark} {name}: {rows} rows in {time.monotonic() - started:.1f}s")
        if missing:
            print(f"    missing: {missing}")
            if name != "shot_locations":
                print(f"    available: {rs['headers']}")
        time.sleep(1)

    print(f"\n{len(SOURCES) - failures}/{len(SOURCES)} sources OK. Raw responses in {args.out}/")


if __name__ == "__main__":
    main()
