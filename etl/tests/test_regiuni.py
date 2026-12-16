"""Pătrate sintetice ca județe; nu sunt date reale."""

import pytest

from udbn_etl.geo import regiuni


def sq(x, d=1.0):
    return {"type": "Polygon", "coordinates": [[[x, 0], [x + d, 0], [x + d, d], [x, d], [x, 0]]]}


def judete(codes):
    return {
        "type": "FeatureCollection",
        "features": [
            {"type": "Feature", "properties": {"nuts": c, "county": f"J{i}"}, "geometry": sq(i)}
            for i, c in enumerate(codes)
        ],
    }


def test_unites_adjacent_counties_into_regions():
    codes = [f"{r}1" for r in regiuni.NAMES] + ["RO111"]
    geo = regiuni.build(judete(codes))
    assert len(geo["features"]) == 8
    nv = next(f for f in geo["features"] if f["properties"]["region"] == "RO11")
    assert nv["properties"]["counties"] == ["J0", "J8"]


def test_missing_region_is_an_error():
    with pytest.raises(ValueError, match="lipsesc"):
        regiuni.build(judete(["RO111"]))
