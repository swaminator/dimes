from datetime import date, timedelta

from dimes_ingest.cli import plan_days

YESTERDAY = date(2026, 10, 26)


def days_before(n: int) -> date:
    return YESTERDAY - timedelta(days=n)


def test_first_run_only_pulls_yesterday():
    assert plan_days(YESTERDAY, set()) == [YESTERDAY]


def test_catches_up_every_missed_day():
    ingested = {days_before(20)}
    assert plan_days(YESTERDAY, ingested, recheck_days=0) == [days_before(n) for n in range(19, -1, -1)]


def test_rechecks_recent_days_already_ingested():
    ingested = {days_before(n) for n in range(1, 12)}
    planned = plan_days(YESTERDAY, ingested, recheck_days=8)
    # Yesterday is new; days 1–7 back are rechecked; older days are left alone.
    assert planned == [days_before(n) for n in range(7, -1, -1)]


def test_never_rechecks_days_it_never_had():
    # Ingest started 2 days ago: the recheck window doesn't reach back before that.
    ingested = {days_before(2), days_before(1)}
    assert plan_days(YESTERDAY, ingested, recheck_days=8) == [days_before(2), days_before(1), YESTERDAY]


def test_always_repulls_partial_days_even_outside_the_window():
    ingested = {days_before(n) for n in range(0, 12)}
    partial = {days_before(10)}
    planned = plan_days(YESTERDAY, ingested, partial, recheck_days=2)
    assert planned == [days_before(10), days_before(1), YESTERDAY]
