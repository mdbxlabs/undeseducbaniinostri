"""Teste pe date sintetice (construite aici), în forma răspunsului SoQL real."""

import json

import pytest

from udbn_etl.coeziune import fonduri


def row(
    ms="RO", fund="ERDF", eu="100.50", total="130.00", spent="150.25", ref="2025-12-31T00:00:00.000"
):
    return {
        "ms": ms,
        "fund": fund,
        "eu_amount": eu,
        "total_amount": total,
        "total_eligible_expenditure": spent,
        "reference_date": ref,
    }


def test_rows_keep_exact_text_and_date():
    r = fonduri.rows_of(json.dumps([row()]).encode())
    assert r[0]["eu_amount"] == "100.50" and r[0]["referenceDate"] == "2025-12-31"
    assert r[0]["total_eligible_expenditure"] == "150.25"


def test_missing_measure_stays_none_not_zero():
    r = fonduri.rows_of([row(spent=None)])
    assert r[0]["total_eligible_expenditure"] is None


def test_unknown_fund_is_refused():
    with pytest.raises(fonduri.CoeziuneError, match="fond necunoscut"):
        fonduri.rows_of([row(fund="XYZ")])


def test_response_without_romania_is_refused():
    with pytest.raises(fonduri.CoeziuneError, match="România"):
        fonduri.rows_of([row(ms="BG")])


def test_empty_response_is_refused():
    with pytest.raises(fonduri.CoeziuneError):
        fonduri.rows_of(b"[]")


def test_bad_number_is_refused():
    with pytest.raises(fonduri.CoeziuneError):
        fonduri.rows_of([row(eu="abc")])


def test_url_groups_by_country_and_fund_on_latest_period_only():
    url = fonduri.build_url()
    assert "99js-gm52" in url and "group=ms,fund" in url
    assert "latest_period%3D%27Y%27" in url or "latest_period='Y'" in url


def test_snapshot_marks_currency_and_source():
    s = fonduri.web_snapshot([row()], {"url": "x", "sha256": "y", "fetchedAt": "z"})
    assert s["currency"] == "EUR" and s["sourceId"] == "ue-coeziune"


def test_2021_an_si_sume():
    an, r = fonduri.rows_2021(
        [{"ms": "RO", "fund": "ERDF", "year": "2026", "planned": "100.5", "paid": "0"}]
    )
    assert (an, r[0]["planned"], r[0]["paid"]) == ("2026", "100.5", "0")
