"""Normalize real NBA.com responses for 2026-10-24, trimmed to five players."""

import copy
import json
from pathlib import Path

import pytest

from dimes_ingest.normalize import missing_sources, normalize, result_set
from dimes_ingest.sources import SOURCES, STAT_KEYS

FIXTURES = Path(__file__).parent / "fixtures" / "2026-10-24"

JOKIC = 203999
DEROZAN = 201942  # missing from hustle: all-zero row dropped
WILL_RICHARD = 1642954  # missing from rebounding
AJ_GREEN = 1631260  # 1-for-1 in the restricted area


@pytest.fixture
def payloads() -> dict[str, dict]:
    return {path.stem: json.loads(path.read_text()) for path in FIXTURES.glob("*.json")}


@pytest.fixture
def games(payloads) -> dict[int, object]:
    return {g.player_id: g for g in normalize(payloads)}


def raw_value(payload: dict, id_column: str, player_id: int, column: str):
    rs = result_set(payload)
    headers = rs["headers"]
    row = next((r for r in rs["rowSet"] if r[headers.index(id_column)] == player_id), None)
    return None if row is None else row[headers.index(column)]


def test_one_game_per_base_player(games):
    assert set(games) == {JOKIC, DEROZAN, WILL_RICHARD, AJ_GREEN, 1626164}


def test_every_game_has_every_stat_key(games):
    for game in games.values():
        assert set(game.stats) == set(STAT_KEYS)


def test_values_match_raw_columns(payloads, games):
    """Every mapped column, for every player present in that response, comes through unchanged."""
    for source in SOURCES:
        if source.name == "shot_locations":
            continue
        for player_id, game in games.items():
            for column, key in source.fields.items():
                raw = raw_value(payloads[source.name], source.player_id_column, player_id, column)
                if raw is not None:
                    assert game.stats[key] == raw, (source.name, player_id, key)


def test_player_missing_from_a_count_source_gets_zeros(games):
    hustle_keys = next(s for s in SOURCES if s.name == "hustle").fields.values()
    assert all(games[DEROZAN].stats[key] == 0 for key in hustle_keys)
    assert games[WILL_RICHARD].stats["reb_chances"] == 0
    assert games[WILL_RICHARD].stats["reb_contest"] == 0


def test_player_missing_from_a_rate_source_gets_none(payloads):
    trimmed = copy.deepcopy(payloads)
    rs = result_set(trimmed["advanced"])
    rs["rowSet"] = [r for r in rs["rowSet"] if r[rs["headers"].index("PLAYER_ID")] != JOKIC]
    jokic = next(g for g in normalize(trimmed) if g.player_id == JOKIC)
    assert jokic.stats["net_rating"] is None
    assert jokic.stats["pie"] is None


def test_restricted_area_comes_from_the_right_zone_columns(games):
    assert games[AJ_GREEN].stats["ra_fgm"] == 1
    assert games[AJ_GREEN].stats["ra_fga"] == 1


def test_rim_defense_keyed_by_defender_id(payloads, games):
    expected = raw_value(payloads["rim_defense"], "CLOSE_DEF_PERSON_ID", JOKIC, "FGA_LT_06")
    assert expected is not None
    assert games[JOKIC].stats["rim_dfga"] == expected


def test_player_identity_and_minutes(payloads, games):
    jokic = games[JOKIC]
    assert jokic.name == "Nikola Jokić"
    assert jokic.team_abbr == "DEN"
    assert jokic.minutes == pytest.approx(raw_value(payloads["base"], "PLAYER_ID", JOKIC, "MIN"))


def test_no_games_day_returns_nothing(payloads):
    empty = copy.deepcopy(payloads)
    for payload in empty.values():
        result_set(payload)["rowSet"] = []
    assert normalize(empty) == []


def test_unpublished_tracking_source_is_unknown_not_zero(payloads):
    """NBA.com publishes some tracking data hours after the box score."""
    early = copy.deepcopy(payloads)
    result_set(early["speed_distance"])["rowSet"] = []
    assert missing_sources(early) == ["speed_distance"]
    for game in normalize(early):
        assert game.stats["dist_miles"] is None
        assert game.stats["avg_speed"] is None
        assert game.stats["pts"] is not None


def test_complete_day_has_no_missing_sources(payloads):
    assert missing_sources(payloads) == []
