"""JSON-stat sintetic, construit aici (nu sunt date reale)."""

from decimal import Decimal

import pytest

from udbn_etl.eurostat import indicatori
from udbn_etl.eurostat.jsonstat import JsonStatError

AROPE = indicatori.BY_ID["arope"]


def doc(values, geos=("RO", "BG"), extra_size=1):
    return {
        "class": "dataset",
        "version": "2.0",
        "id": ["unit", "age", "geo", "time"],
        "size": [extra_size, 1, len(geos), 2],
        "dimension": {
            "unit": {"category": {"index": {f"U{i}": i for i in range(extra_size)}}},
            "age": {"category": {"index": {"TOTAL": 0}}},
            "geo": {"category": {"index": {g: i for i, g in enumerate(geos)}}},
            "time": {"category": {"index": {"2023": 0, "2024": 1}}},
        },
        "value": values,
        "status": {},
    }


def test_series_keep_exact_values_and_missing_stays_missing():
    # RO 2023 = 32.0, RO 2024 lipsă; BG 2023 = 30.0, BG 2024 = 29.5
    values = {"0": Decimal("32.0"), "2": Decimal("30.0"), "3": Decimal("29.5")}
    s = indicatori.series_of(AROPE, doc(values))
    assert s["RO"] == {"2023": ["32.0", None]}
    assert "2024" not in s["RO"]
    assert s["BG"]["2024"] == ["29.5", None]


def test_unfiltered_dimension_with_many_values_is_refused():
    with pytest.raises(JsonStatError, match="nefiltrate"):
        indicatori.series_of(AROPE, doc({}, extra_size=2))


def test_without_romania_is_refused():
    with pytest.raises(JsonStatError):
        indicatori.series_of(AROPE, doc({"0": Decimal("1")}, geos=("BG",)))


def test_entry_lists_years_and_theme():
    e = indicatori.entry(AROPE, doc({"0": Decimal("32.0"), "1": Decimal("31.0")}), {"url": "x"})
    assert e["theme"] == "saracie" and e["years"] == [2023, 2024]


def test_urls_carry_fixed_filters_and_all_geos():
    url = indicatori.build_url(AROPE)
    assert "ilc_peps01n" in url and "age=TOTAL" in url and "sex=T" in url
    assert url.count("geo=") == len(indicatori.GEOS)


def test_every_indicator_has_unique_id_and_known_theme():
    ids = [i.id for i in indicatori.INDICATORS]
    assert len(ids) == len(set(ids))
    assert {i.theme for i in indicatori.INDICATORS} == {
        "saracie",
        "sanatate",
        "educatie",
        "pensii",
        "economie",
        "mobilitate",
    }


def test_share_needs_both_numbers():
    part = {"RO": {"2023": ["1", None], "2024": ["2", None]}}
    total = {"RO": {"2023": ["4", None]}}
    assert indicatori.share(part, total) == {"RO": {"2023": ["25.0", None]}}
