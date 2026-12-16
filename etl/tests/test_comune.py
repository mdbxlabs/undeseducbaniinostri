"""Contururi sintetice (pătrate), construite aici; nu sunt date reale."""

import io
import json

import pytest

from udbn_etl.geo import comune


def square(x, y, d=0.1):
    return [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]]


def feature(lau, cntr="RO", x=25.0):
    return {
        "type": "Feature",
        "properties": {"LAU_ID": lau, "LAU_NAME": f"UAT {lau}", "CNTR_CODE": cntr},
        "geometry": {"type": "Polygon", "coordinates": square(x, 45.0)},
    }


def stream(features):
    return io.BytesIO(json.dumps({"type": "FeatureCollection", "features": features}).encode())


def test_streams_only_romania_and_links_by_siruta():
    fs = [feature("1017"), feature("01234", x=26.0), feature("99", cntr="BG")]
    ro = list(comune.romanian_features(stream(fs)))
    assert [f["properties"]["LAU_ID"] for f in ro] == ["1017", "01234"]
    geo, sig = comune.build(ro, {"1017": "Alba", "1234": "Arad"})
    assert [f["properties"]["county"] for f in geo["features"]] == ["Alba", "Arad"]
    assert geo["features"][1]["properties"]["siruta"] == "1234"  # fără zerouri în față
    assert sig == []


def test_refuses_when_codes_do_not_match():
    with pytest.raises(ValueError, match="SIRUTA"):
        comune.build([feature("5")], {"1017": "Alba", "1234": "Arad"})
    with pytest.raises(ValueError, match="nicio"):
        comune.build([], {"1017": "Alba"})
