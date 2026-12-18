"""Autostrăzi pe regiuni. Răspunsul JSON-stat e sintetic, construit aici."""

import pytest

from udbn_etl.eurostat import drumuri_regiuni as dr


def _doc(values: dict[int, int], geos: list[str]) -> dict:
    return {
        "class": "dataset",
        "version": "2.0",
        "id": ["freq", "tra_infr", "unit", "geo", "time"],
        "size": [1, 1, 1, len(geos), 2],
        "dimension": {
            "freq": {"category": {"index": {"A": 0}}},
            "tra_infr": {"category": {"index": {"MWAY": 0}}},
            "unit": {"category": {"index": {"KM": 0}}},
            "geo": {"category": {"index": {g: i for i, g in enumerate(geos)}}},
            "time": {"category": {"index": {"2023": 0, "2024": 1}}},
        },
        "value": {str(k): v for k, v in values.items()},
    }


def test_snapshot_keeps_regions_and_missing_years():
    doc = _doc({0: 1000, 1: 1100, 2: 150, 5: 0}, ["RO", "RO11", "RO12"])
    snap = dr.web_snapshot(doc, {"url": "u"})
    assert snap["years"] == [2023, 2024]
    assert snap["series"]["RO"]["2024"][0] == "1100"
    assert "2024" not in snap["series"]["RO11"]  # lipsă, nu zero
    assert snap["series"]["RO12"]["2024"][0] == "0"


def test_no_region_is_an_error():
    with pytest.raises(ValueError):
        dr.web_snapshot(_doc({0: 1, 1: 2}, ["RO"]), {})


def test_url_has_all_regions():
    u = dr.build_url()
    assert u.count("geo=") == 9 and "tra_infr=MWAY" in u
