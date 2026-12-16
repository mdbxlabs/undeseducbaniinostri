"""Teste pe documente JSON-stat sintetice (construite aici), cu perioade lunare."""

import pytest

from udbn_etl.eurostat import recente
from udbn_etl.eurostat.jsonstat import JsonStatError

S = recente.BY_ID["inflatie_lunara"]
META = {"url": "x", "sha256": "y", "fetchedAt": "z"}


def doc(values, periods=("2026-09", "2026-10"), geos=("RO", "EU27_2020"), extra=1):
    ids = ["unit", "geo", "time"] + (["coicop"] if extra != 1 else [])
    size = [1, len(geos), len(periods)] + ([extra] if extra != 1 else [])
    dims = {
        "unit": {"category": {"index": {"RCH_A": 0}}},
        "geo": {"category": {"index": {g: i for i, g in enumerate(geos)}}},
        "time": {"category": {"index": {p: i for i, p in enumerate(periods)}}},
    }
    if extra != 1:
        dims["coicop"] = {"category": {"index": {f"C{i}": i for i in range(extra)}}}
    return {
        "version": "2.0",
        "class": "dataset",
        "updated": "2026-12-01T11:00:00+0100",
        "id": ids,
        "size": size,
        "dimension": dims,
        "value": values,
    }


def test_entry_keeps_exact_text_and_last_period():
    e = recente.entry(S, doc({"0": 8.6, "1": 8.4, "2": 2.1, "3": 2.2}), META)
    assert e["series"]["RO"]["2026-10"][0] == "8.4"
    assert e["lastPeriod"] == "2026-10" and e["updated"].startswith("2026-12-01")


def test_missing_last_value_is_not_zero_and_not_last_period():
    e = recente.entry(S, doc({"0": 8.6, "2": 2.1, "3": 2.2}), META)
    assert "2026-10" not in e["series"]["RO"]
    assert e["lastPeriod"] == "2026-09"


def test_unfiltered_dimension_is_refused():
    with pytest.raises(JsonStatError, match="nefiltrate"):
        recente.entry(S, doc({}, extra=2), META)


def test_without_romania_values_is_refused():
    with pytest.raises(JsonStatError):
        recente.entry(S, doc({"0": 1}, periods=("2026-10",), geos=("BG",)), META)


def test_urls_use_series_since_and_all_geos():
    u = recente.build_url(recente.BY_ID["pib_trimestrial"])
    assert "namq_10_gdp" in u and "sinceTimePeriod=2023-Q1" in u
    assert u.count("geo=") == 28  # România, media UE și cele 26 de alte state membre


def test_ids_unique():
    ids = [s.id for s in recente.SERIES]
    assert len(ids) == len(set(ids))
