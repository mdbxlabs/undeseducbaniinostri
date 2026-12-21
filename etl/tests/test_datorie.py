"""JSON-stat sintetic, construit aici (nu sunt date reale)."""

from decimal import Decimal

import pytest

from udbn_etl.eurostat import datorie
from udbn_etl.eurostat.jsonstat import JsonStatError


def doc(values, geos=("RO",)):
    return {
        "class": "dataset",
        "version": "2.0",
        "id": ["unit", "sector", "na_item", "geo", "time"],
        "size": [1, 1, 1, len(geos), 2],
        "dimension": {
            "unit": {"category": {"index": {"PC_GDP": 0}}},
            "sector": {"category": {"index": {"S13": 0}}},
            "na_item": {"category": {"index": {"GD": 0}}},
            "geo": {"category": {"index": {g: i for i, g in enumerate(geos)}}},
            "time": {"category": {"index": {"2023": 0, "2024": 1}}},
        },
        "value": values,
        "status": {},
    }


def test_snapshot_keeps_exact_values_by_geo_item_unit_year():
    snap = datorie.web_snapshot(doc({"0": Decimal("48.9"), "1": Decimal("54.8")}), {"url": "x"})
    assert snap["series"]["RO"]["GD"]["PC_GDP"] == {"2023": ["48.9", None], "2024": ["54.8", None]}
    assert snap["years"] == [2023, 2024]


def test_snapshot_without_romania_is_refused():
    with pytest.raises(JsonStatError):
        datorie.web_snapshot(doc({}, geos=("BG",)), {})


def test_url_asks_for_all_items_and_units():
    u = datorie.build_url()
    assert (
        "gov_10dd_edpt1" in u
        and "na_item=GD" in u
        and "na_item=D41PAY" in u
        and "unit=MIO_NAC" in u
    )
