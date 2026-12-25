"""Date sintetice: două contururi pătrate și proiecte inventate."""

import json

import pytest

from udbn_etl.coeziune import proiecte as p

META = {"url": "https://example.invalid/p.json", "sha256": "0" * 64, "fetchedAt": "2026-01-01"}


def _patrat(siruta, x):
    ring = [[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]
    return {
        "type": "Feature",
        "properties": {"siruta": siruta},
        "geometry": {"type": "Polygon", "coordinates": [ring]},
    }


CONTURURI = {"features": [_patrat("1", 0), _patrat("2", 2)]}
_B = _patrat("", 4)
_B["properties"] = {"county": "Bucuresti"}
JUDETE = {"features": [_B]}


def _rand(i, loc, eu):
    return {
        "operation_unique_identifier": {"url": f"https://example.invalid/{i}"},
        "operation_name_programme_language": f"SINTETIC {i}",
        "project_eu_budget": eu,
        "location_indicator_latitude_longitude": loc,
    }


def test_proiectele_se_leaga_de_uat_fara_sa_inventeze():
    rows = [
        _rand(1, "0.5,0.5", "10.50"),
        _rand(2, "0.5,0.6", None),
        _rand(3, "0.5,2.5", None),
        _rand(4, "9,9", "1"),
        _rand(5, None, "1"),
        _rand(6, "0.5,4.5", "7"),
        _rand(7, "0.5,0.5|0.5,2.5", "100"),
    ]
    s = p.web_snapshot(json.dumps(rows).encode(), CONTURURI, JUDETE, META)
    assert (s["total"], s["located"], s["several"]) == (7, 4, 1)
    assert s["byUat"]["PMB-Bucuresti"]["eu"] == "7"
    assert s["byUat"]["1"]["count"] == 2 and s["byUat"]["1"]["eu"] == "10.50"
    # Fără nicio sumă publicată: lipsă, nu zero.
    assert s["byUat"]["2"]["eu"] is None


def test_raspuns_gol():
    with pytest.raises(p.ProiecteError):
        p.web_snapshot(b"[]", CONTURURI, JUDETE, META)


def test_url_filtreaza_romania():
    assert "country%3D%27Romania%27" in p.build_url()
