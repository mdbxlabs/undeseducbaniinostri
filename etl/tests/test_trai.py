"""Costul traiului (valori sintetice, construite aici)."""

from decimal import Decimal

from udbn_etl.eurostat import trai


def test_scumpirea_din_2021_se_compara_cu_aceeasi_luna():
    item = trai.ITEMS[0]
    index = {
        ("RO", item.coicop): {"2021-11": Decimal("50"), "2030-11": Decimal("80")},
        ("EU27_2020", item.coicop): {"2030-11": Decimal("70")},
    }
    out = trai.price(item, index, {("RO", item.coicop): {"2030-11": Decimal("4.4")}})
    assert out["month"] == "2030-11"
    assert out["ro"] == {"annual": "4.4", "since2021": "60.0"}
    # UE fără luna de bază: lipsă, nu zero
    assert out["ue"] == {"annual": None, "since2021": None}


def test_fiecare_bun_are_id_unic():
    ids = [i.id for i in trai.ITEMS]
    assert len(ids) == len(set(ids))
