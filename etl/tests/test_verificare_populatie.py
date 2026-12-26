"""Extragerea populației din instantaneul bugetelor locale (date sintetice)."""

from udbn_etl.cli import _ani_populatie, _populatie_din_bugete


def test_extrage_populatia_si_anii():
    snap = {
        "population": {"byYear": {"sha256": "a" * 64, "fetchedAt": "2030-01-01"}},
        "entities": [
            {"siruta": "1", "populationByYear": {"2030": 10, "2031": 11}},
            {"siruta": None, "populationByYear": {"2030": 5}},
            {"siruta": "2"},
        ],
    }
    out = _populatie_din_bugete(snap)
    assert out["population"] == {"1": {"2030": 10, "2031": 11}}
    assert _ani_populatie(out) == "2030-2031"
