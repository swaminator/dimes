"""Turn one game day's raw NBA.com responses into one row per player. No I/O here."""

from dataclasses import dataclass

from dimes_ingest.sources import SOURCES, Source, stat_keys


@dataclass
class PlayerGame:
    player_id: int
    name: str
    team_id: int
    team_abbr: str
    minutes: float
    stats: dict[str, float | None]


def result_set(payload: dict) -> dict:
    """The first result set of a stats.nba.com response (some endpoints use `resultSet`)."""
    rs = payload.get("resultSets", payload.get("resultSet"))
    return rs[0] if isinstance(rs, list) else rs


def _rows_by_player(source: Source, rs: dict) -> dict[int, dict[str, float | None]]:
    """Our stat values for each player id in one response."""
    if source.name == "shot_locations":
        return _shot_zone_rows(source, rs)

    headers = rs["headers"]
    id_index = headers.index(source.player_id_column)
    indexes = {key: headers.index(column) for column, key in source.fields.items()}
    return {
        row[id_index]: {key: row[i] for key, i in indexes.items()}
        for row in rs["rowSet"]
    }


def _shot_zone_rows(source: Source, rs: dict) -> dict[int, dict[str, float | None]]:
    """By-zone shot locations have two header rows: zone names, then FGM/FGA/FG_PCT per zone."""
    zone_header, column_header = rs["headers"]
    zones = zone_header["columnNames"]
    first = zone_header["columnsToSkip"]
    span = zone_header["columnSpan"]
    id_index = column_header["columnNames"].index("PLAYER_ID")

    rows: dict[int, dict[str, float | None]] = {}
    for row in rs["rowSet"]:
        values: dict[str, float | None] = {}
        for zone, key in source.fields.items():
            start = first + zones.index(zone) * span  # FGM, FGA, FG_PCT
            values[f"{key}_fgm"] = row[start]
            values[f"{key}_fga"] = row[start + 1]
        rows[row[id_index]] = values
    return rows


def missing_sources(payloads: dict[str, dict]) -> list[str]:
    """
    Sources with no rows on a day that has games. NBA.com publishes some tracking
    data hours after the box score, so these are "not out yet", not zeros.
    """
    if not result_set(payloads["base"])["rowSet"]:
        return []
    return [s.name for s in SOURCES if not result_set(payloads[s.name])["rowSet"]]


def normalize(payloads: dict[str, dict]) -> list[PlayerGame]:
    """
    One PlayerGame per player in the base box score. Players missing from another
    source get 0 for its counts and None for its rates (NBA.com drops all-zero rows).
    A source that isn't published yet (see missing_sources) gives None for everything.
    """
    base = result_set(payloads["base"])
    headers = base["headers"]
    col = {name: headers.index(name) for name in ("PLAYER_ID", "PLAYER_NAME", "TEAM_ID", "TEAM_ABBREVIATION", "MIN")}

    by_source = {s.name: _rows_by_player(s, result_set(payloads[s.name])) for s in SOURCES}
    unpublished = set(missing_sources(payloads))

    games = []
    for row in base["rowSet"]:
        player_id = row[col["PLAYER_ID"]]
        stats: dict[str, float | None] = {}
        for source in SOURCES:
            values = by_source[source.name].get(player_id)
            for key in stat_keys(source):
                if source.name in unpublished:
                    stats[key] = None
                elif values is not None and values.get(key) is not None:
                    stats[key] = values[key]
                else:
                    stats[key] = None if key in source.rates else 0
        games.append(
            PlayerGame(
                player_id=player_id,
                name=row[col["PLAYER_NAME"]],
                team_id=row[col["TEAM_ID"]],
                team_abbr=row[col["TEAM_ABBREVIATION"]],
                minutes=float(row[col["MIN"]] or 0),
                stats=stats,
            )
        )
    return games
