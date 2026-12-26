"""Lanțul pâinii (răspunsuri JSON-stat sintetice)."""

import json

from udbn_etl.eurostat import paine


def doc(dims: dict[str, list[str]], values: list[int]) -> bytes:
    return json.dumps(
        {
            "class": "dataset",
            "version": "2.0",
            "id": list(dims),
            "size": [len(v) for v in dims.values()],
            "dimension": {
                d: {"category": {"index": {c: i for i, c in enumerate(v)}}} for d, v in dims.items()
            },
            "value": {str(i): v for i, v in enumerate(values)},
        }
    ).encode()


def test_tonele_vin_din_sute_de_kg_si_anul_in_curs_se_omite():
    content = doc(
        {
            "product": ["1001"],
            "flow": ["2"],
            "indicators": ["VALUE_IN_EUROS", "QUANTITY_IN_100KG"],
            "time": ["2029", "2030"],
        },
        [500, 9, 1000, 8],
    )
    out = paine.comert(content, before=2030)
    assert out["grau"]["export"] == {"2029": {"eur": "500", "tone": "100"}}
    assert paine.serie(doc({"time": ["2029", "2030"]}, [7, 8]), before=2030) == {"2029": "7"}
