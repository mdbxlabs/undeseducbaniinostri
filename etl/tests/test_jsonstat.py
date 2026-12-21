from decimal import Decimal

import pytest

from udbn_etl.eurostat.jsonstat import JsonStatError, iter_observations


def doc(values, sizes=(2, 3)):
    return {
        "version": "2.0",
        "class": "dataset",
        "id": ["a", "b"],
        "size": list(sizes),
        "dimension": {
            "a": {"category": {"index": {"x": 0, "y": 1}}},
            "b": {"category": {"index": ["p", "q", "r"]}},
        },
        "value": values,
    }


def test_ordine_row_major():
    obs = list(iter_observations(doc([1, 2, 3, 4, 5, 6])))
    assert [(o["a"], o["b"], o["value"]) for o in obs] == [
        ("x", "p", Decimal(1)),
        ("x", "q", Decimal(2)),
        ("x", "r", Decimal(3)),
        ("y", "p", Decimal(4)),
        ("y", "q", Decimal(5)),
        ("y", "r", Decimal(6)),
    ]


def test_valoare_lipsa_ramane_none_nu_zero():
    obs = list(iter_observations(doc({"0": 1.5, "5": 0})))
    assert obs[0]["value"] == Decimal("1.5")
    assert obs[1]["value"] is None
    assert obs[5]["value"] == Decimal(0)


def test_zecimale_fara_erori_binare():
    (o, *_) = list(iter_observations(doc({"0": 0.1})))
    assert o["value"] + Decimal("0.2") == Decimal("0.3")


def test_size_gresit_este_respins():
    with pytest.raises(JsonStatError):
        list(iter_observations(doc([1], sizes=(2, 2))))


def test_document_care_nu_e_dataset():
    with pytest.raises(JsonStatError):
        list(iter_observations({"version": "2.0", "class": "collection"}))
