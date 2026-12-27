"""Resursele (răspunsuri JSON-stat sintetice)."""

import json

from udbn_etl.eurostat import resurse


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


def test_aurul_pastreaza_o_zecimala_la_tone():
    content = doc(
        {
            "product": ["7108"],
            "flow": ["1"],
            "indicators": ["VALUE_IN_EUROS", "QUANTITY_IN_100KG"],
            "time": ["2029"],
        },
        [1000, 15],
    )
    assert resurse.goods(content, before=2030)["aur"]["2029"] == {
        "import_eur": "1000",
        "import_tone": "1.5",
    }


def test_balanta_omite_anul_in_curs():
    content = doc({"nrg_bal": ["IPRD"], "time": ["2029", "2030"]}, [5, 6])
    assert resurse.table(content, "nrg_bal", resurse.BALANCE, before=2030) == {
        "2029": {"productie": "5"}
    }
