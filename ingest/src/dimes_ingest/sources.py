"""The NBA.com endpoints we pull for each game day, and how their columns map to our stat keys.

Querying a single day (DateFrom = DateTo) returns one game per player, which is what
the rulebook's 3-game cap needs. Keys here are the field names stored in
player_games.stats and used by the app's scoring engine.
"""

from dataclasses import dataclass
from nba_api.stats.endpoints import (
    LeagueDashPlayerShotLocations,
    LeagueDashPlayerStats,
    LeagueDashPtDefend,
    LeagueDashPtStats,
    LeagueHustleStatsPlayer,
)



@dataclass(frozen=True)
class Source:
    name: str
    endpoint: type
    params: dict
    # NBA.com column -> our stat key
    fields: dict[str, str]
    # Keys that are rates (averaged by minutes at scoring time). A player missing from
    # the response gets None for these, and 0 for counts: NBA.com drops all-zero rows.
    rates: frozenset[str] = frozenset()
    player_id_column: str = "PLAYER_ID"


def _pt(measure: str) -> dict:
    return {"pt_measure_type": measure, "per_mode_simple": "Totals", "player_or_team": "Player"}


SOURCES: list[Source] = [
    Source(
        "base",
        LeagueDashPlayerStats,
        {"measure_type_detailed_defense": "Base", "per_mode_detailed": "Totals"},
        {
            "MIN": "min", "PTS": "pts", "REB": "reb", "OREB": "oreb", "DREB": "dreb",
            "AST": "ast", "STL": "stl", "BLK": "blk", "TOV": "tov",
            "FGM": "fgm", "FGA": "fga", "FG3M": "fg3m", "FG3A": "fg3a", "FTM": "ftm", "FTA": "fta",
            "PF": "pf", "PFD": "pfd", "PLUS_MINUS": "plus_minus", "DD2": "dd2", "TD3": "td3",
        },
    ),
    Source(
        "advanced",
        LeagueDashPlayerStats,
        {"measure_type_detailed_defense": "Advanced", "per_mode_detailed": "Totals"},
        {"NET_RATING": "net_rating", "PIE": "pie", "REB_PCT": "reb_pct", "OREB_PCT": "oreb_pct"},
        rates=frozenset({"net_rating", "pie", "reb_pct", "oreb_pct"}),
    ),
    Source(
        "misc",
        LeagueDashPlayerStats,
        {"measure_type_detailed_defense": "Misc", "per_mode_detailed": "Totals"},
        {"PTS_PAINT": "pts_paint", "PTS_2ND_CHANCE": "pts_2nd_chance", "PTS_FB": "pts_fb", "PTS_OFF_TOV": "pts_off_tov"},
    ),
    Source(
        "hustle",
        LeagueHustleStatsPlayer,
        {"per_mode_time": "Totals"},
        {
            "DEFLECTIONS": "deflections", "CHARGES_DRAWN": "charges_drawn",
            "LOOSE_BALLS_RECOVERED": "loose_balls", "SCREEN_ASSISTS": "screen_assists",
            "CONTESTED_SHOTS": "contested_shots", "BOX_OUTS": "box_outs",
        },
    ),
    Source(
        "passing",
        LeagueDashPtStats,
        _pt("Passing"),
        {
            "POTENTIAL_AST": "potential_ast", "AST_PTS_CREATED": "ast_pts_created",
            "SECONDARY_AST": "secondary_ast", "PASSES_MADE": "passes_made", "FT_AST": "ft_ast",
        },
    ),
    Source(
        "possessions",
        LeagueDashPtStats,
        _pt("Possessions"),
        {"TOUCHES": "touches", "PAINT_TOUCHES": "paint_touches", "POST_TOUCHES": "post_touches", "ELBOW_TOUCHES": "elbow_touches"},
    ),
    Source("drives", LeagueDashPtStats, _pt("Drives"), {"DRIVES": "drives"}),
    Source(
        "catch_shoot",
        LeagueDashPtStats,
        _pt("CatchShoot"),
        {"CATCH_SHOOT_FGM": "cs_fgm", "CATCH_SHOOT_FGA": "cs_fga", "CATCH_SHOOT_FG3M": "cs_fg3m"},
    ),
    Source(
        "pull_up",
        LeagueDashPtStats,
        _pt("PullUpShot"),
        {"PULL_UP_FGM": "pu_fgm", "PULL_UP_FGA": "pu_fga", "PULL_UP_FG3M": "pu_fg3m"},
    ),
    Source("rebounding", LeagueDashPtStats, _pt("Rebounding"), {"REB_CHANCES": "reb_chances", "REB_CONTEST": "reb_contest"}),
    Source(
        "speed_distance",
        LeagueDashPtStats,
        _pt("SpeedDistance"),
        {"DIST_MILES": "dist_miles", "DIST_MILES_DEF": "dist_miles_def", "AVG_SPEED": "avg_speed"},
        rates=frozenset({"avg_speed"}),
    ),
    Source(
        "shot_locations",
        LeagueDashPlayerShotLocations,
        {"distance_range": "By Zone", "per_mode_detailed": "Totals"},
        # Handled specially in normalize.py: the zone headers are a separate row.
        {"Restricted Area": "ra"},
    ),
    Source(
        "rim_defense",
        LeagueDashPtDefend,
        {"defense_category": "Less Than 6Ft", "per_mode_simple": "Totals"},
        {"FGM_LT_06": "rim_dfgm", "FGA_LT_06": "rim_dfga"},
        player_id_column="CLOSE_DEF_PERSON_ID",
    ),
]


def stat_keys(source: Source) -> list[str]:
    """Our stat keys for a source. Shot zones become <key>_fgm and <key>_fga."""
    if source.name == "shot_locations":
        return [f"{key}_{part}" for key in source.fields.values() for part in ("fgm", "fga")]
    return list(source.fields.values())


STAT_KEYS: list[str] = [key for s in SOURCES for key in stat_keys(s)]
