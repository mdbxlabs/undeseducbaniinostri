import json

import pytest

from udbn_etl.geo import judete


def _fc(n):
    feats = [
        {
            "type": "Feature",
            "properties": {"CNTR_CODE": "RO", "NUTS_ID": f"RO{i:03d}", "NUTS_NAME": f"Județ {i}"},
            "geometry": {
                "type": "Polygon",
                "coordinates": [[[i, 0], [i + 0.5, 0], [i + 0.5, 0.5], [i, 0.5], [i, 0]]],
            },
        }
        for i in range(n)
    ]
    feats.append(
        {
            "type": "Feature",
            "properties": {"CNTR_CODE": "BG", "NUTS_ID": "BG1", "NUTS_NAME": "X"},
            "geometry": {"type": "Point", "coordinates": [0, 0]},
        }
    )
    return json.dumps({"type": "FeatureCollection", "features": feats}).encode()


def test_doar_romania_si_nume_normalizate():
    geo = judete.build(_fc(42))
    assert len(geo["features"]) == 42
    assert geo["features"][0]["properties"]["county"] == "Judet 0"
    assert "EuroGeographics" in geo["attribution"]


def test_numar_gresit_de_judete():
    with pytest.raises(ValueError):
        judete.build(_fc(41))
