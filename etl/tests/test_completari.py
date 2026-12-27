"""Date sintetice, construite în test."""

import json

import pytest

from udbn_etl.eurostat import completari


def doc(geo: list[str]) -> bytes:
    return json.dumps(
        {
            "class": "dataset",
            "version": "2.0",
            "id": ["geo", "time"],
            "size": [len(geo), 1],
            "dimension": {
                "geo": {"category": {"index": geo}},
                "time": {"category": {"index": ["2024"]}},
            },
            "value": {"0": 1.5},
        }
    ).encode()


def test_serie_si_lipsa_romaniei():
    assert completari.serie(doc(["RO", "BG"])) == {"RO": {"2024": "1.5"}}
    with pytest.raises(ValueError, match="România"):
        completari.serie(doc(["BG"]))
