"""Verificarea automată cu punctaj. Toate datele de aici sunt sintetice, construite în test."""

from __future__ import annotations

import json
from datetime import date
from urllib.parse import parse_qs, urlsplit

import pytest

from udbn_etl.verificare import Proba, Raport, la_fel, puncteaza
from udbn_etl.verificare import eurostat as ve
from udbn_etl.verificare.registru import aplica

URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/d?format=JSON&unit=PC&geo=RO&geo=AT&sinceTimePeriod=2015"


def _raport(stari: list[str], licenta: str = "CC BY 4.0", url: str = URL) -> Raport:
    r = Raport("eurostat-x", licenta, url, 1, None, None)
    r.probe = [Proba(f"c{i}", url, "1.0", "1.0", s) for i, s in enumerate(stari)]  # type: ignore[arg-type]
    return r


def test_verde_cere_destule_celule_identice_si_domeniu_oficial():
    assert puncteaza(_raport(["identic"] * 10)).nivel == "verde"
    assert puncteaza(_raport(["identic"] * 9)).nivel == "gri"
    assert puncteaza(_raport(["identic"] * 10, url="https://exemplu.com/x")).nivel == "gri"


def test_licenta_nu_e_poarta_ci_temei_notat():
    r = puncteaza(_raport(["identic"] * 10, licenta="de verificat", url="https://www.senat.ro/x"))
    assert r.nivel == "verde"
    assert r.temei.startswith("Legea 179/2022")
    r = puncteaza(_raport(["identic"] * 10, licenta="CC BY 4.0"))
    assert r.temei == "CC BY 4.0"
    r = puncteaza(_raport(["identic"] * 10, licenta="de verificat"))
    assert r.temei.startswith("Decizia 2011/833/UE")


def test_rosu_are_intaietate_si_revizia_e_gri():
    assert puncteaza(_raport(["identic"] * 11 + ["diferit"])).nivel == "rosu"
    assert puncteaza(_raport(["identic"] * 11 + ["lipsa-oficial"])).nivel == "rosu"
    r = puncteaza(_raport(["identic"] * 11 + ["revizuit"]))
    assert r.nivel == "verde" and "actualizate de sursă" in r.motive[0]
    r = puncteaza(_raport(["identic"] * 11 + ["revizuit"] * 4))
    assert r.nivel == "gri" and "reîmprospătat" in r.motive[0]
    assert puncteaza(_raport(["identic"] * 11 + ["indisponibil"])).nivel == "gri"


def test_egalitate_decimal_fara_float():
    assert la_fel("5.20", "5.2") and la_fel("1137587.2", "1137587.20")
    assert not la_fel("0.1", "0.10000000000000001")


def test_url_celula_fixeaza_dimensiunile_si_timpul():
    c = ve.Celula("RO 2024", URL, (("geo", "RO"),), "2024", "1.0", None)
    url, motiv = ve.url_celula(c)
    assert motiv is None and url is not None
    q = parse_qs(urlsplit(url).query)
    assert q["geo"] == ["RO"] and q["time"] == ["2024"] and "sinceTimePeriod" not in q
    assert q["unit"] == ["PC"]


def test_url_celula_refuza_parametri_multipli_nefixati():
    url = URL.replace("unit=PC", "unit=PC&unit=MIO_NAC")
    c = ve.Celula("RO 2024", url, (("geo", "RO"),), "2024", "1.0", None)
    assert ve.url_celula(c) == (None, "parametri cu mai multe valori nefixați: unit")


def _doc(value, size=(1, 1), updated="2026-01-01T00:00:00+0100") -> bytes:
    return json.dumps(
        {"class": "dataset", "size": list(size), "value": value, "updated": updated}
    ).encode()


def test_citeste_celula():
    assert ve.citeste_celula(_doc({"0": 5.2})) == ("5.2", "2026-01-01T00:00:00+0100")
    assert ve.citeste_celula(_doc([7]))[0] == "7"
    assert ve.citeste_celula(_doc({}))[0] is None
    with pytest.raises(ValueError):
        ve.citeste_celula(_doc({"0": 1}, size=(2, 1)))


def _snap_datorie() -> dict:
    serie = {str(y): [f"{y - 2000}.5", None] for y in range(2010, 2025)}
    return {
        "url": URL,
        "fetchedAt": "2026-12-12T20:00:00+00:00",
        "series": {g: {"GD": {"PC": dict(serie)}} for g in ("RO", "AT")},
    }


def _fetch_din(
    snap: dict, schimba: dict[str, str] | None = None, updated: str = "2026-01-01T00:00:00+00:00"
):
    schimba = schimba or {}

    def fetch(url: str):
        q = parse_qs(urlsplit(url).query)
        geo, timp = q["geo"][0], q["time"][0]
        v = schimba.get(f"{geo} {timp}", snap["series"][geo]["GD"]["PC"][timp][0])
        return _doc({"0": float(v)}, updated=updated), "sha-sintetic"

    return fetch


def test_verifica_cap_la_cap_verde_si_rosu():
    snap = _snap_datorie()
    r = ve.verifica(
        "eurostat-datorie",
        snap,
        _fetch_din(snap),
        licenta="CC BY 4.0",
        url_sursa=URL,
        n=12,
        samanta=7,
    )
    assert r.nivel == "verde" and len(r.probe) == 12
    assert sum(1 for p in r.probe if p.eticheta.startswith("RO")) >= 6
    assert all(p.fetch_sha256 == "sha-sintetic" for p in r.probe)

    ro = next(p for p in r.probe if p.eticheta.startswith("RO"))
    geo, _, _, timp = ro.eticheta.split()
    gresit = _fetch_din(snap, {f"{geo} {timp}": "99.9"})
    r2 = ve.verifica(
        "eurostat-datorie", snap, gresit, licenta="CC BY 4.0", url_sursa=URL, n=12, samanta=7
    )
    assert r2.nivel == "rosu"

    revizuit = _fetch_din(snap, {f"{geo} {timp}": "99.9"}, updated="2026-12-15T10:00:00+0100")
    r3 = ve.verifica(
        "eurostat-datorie", snap, revizuit, licenta="CC BY 4.0", url_sursa=URL, n=12, samanta=7
    )
    # O singură celulă revizuită de sursă din 12: sub prag, sursa rămâne verde, cu nota.
    assert r3.nivel == "verde"
    assert any(p.stare == "revizuit" for p in r3.probe)


def test_descarcarea_esuata_e_indisponibila_nu_zero():
    snap = _snap_datorie()
    r = ve.verifica(
        "eurostat-datorie", snap, lambda url: (None, None), licenta="CC BY 4.0", url_sursa=URL
    )
    assert r.nivel == "gri" and {p.stare for p in r.probe} == {"indisponibil"}


REG = """{
  "sources": [
    {
      "id": "a",
      "status": "in-lucru",
      "format": ["json"],
      "verifiedAt": null
    },
    {
      "id": "b",
      "status": "activ",
      "verifiedAt": "2026-12-01",
      "verifiedBy": "automat"
    },
    {
      "id": "c",
      "status": "activ",
      "verifiedAt": "2026-12-01",
      "verifiedBy": "om"
    }
  ]
}
"""


def test_registru_verde_activeaza_si_noteaza_automat():
    text, ce = aplica(REG, "a", "verde", date(2026, 12, 18))
    assert ce is not None
    bloc = json.loads(text)["sources"][0]
    assert bloc == {
        "id": "a",
        "status": "activ",
        "format": ["json"],
        "verifiedAt": "2026-12-18",
        "verifiedBy": "automat",
    }
    assert '"format": ["json"]' in text  # restul formatării rămâne neatins


def test_registru_rosu_dezactiveaza_iar_gri_nu_schimba():
    text, ce = aplica(REG, "b", "rosu", date(2026, 12, 18))
    b = json.loads(text)["sources"][1]
    assert ce and b["status"] == "in-lucru" and b["verifiedAt"] is None and b["verifiedBy"] is None
    assert aplica(REG, "a", "gri", date(2026, 12, 18)) == (REG, None)
    assert aplica(REG, "a", "rosu", date(2026, 12, 18)) == (REG, None)


def test_registru_nu_inlocuieste_verificarea_umana():
    assert aplica(REG, "c", "verde", date(2026, 12, 18)) == (REG, None)
    text, _ = aplica(REG, "c", "rosu", date(2026, 12, 18))
    assert json.loads(text)["sources"][2]["status"] == "in-lucru"


def test_cofog_foloseste_dimensiunea_cofog99_din_api():
    snap = {
        "url": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?format=JSON&geo=RO&geo=AT&unit=PC_GDP&sector=S13&na_item=TE",
        "columns": ["geo", "year", "cofog", "unit", "value", "flag"],
        "rows": [["RO", 2024, "GF07", "PC_GDP", "5.2", None]],
    }
    (c,) = ve.celule("eurostat-cofog", snap)
    url, motiv = ve.url_celula(c)
    q = parse_qs(urlsplit(url or "").query)
    assert motiv is None and q["cofog99"] == ["GF07"] and "cofog" not in q
    assert q["geo"] == ["RO"] and q["time"] == ["2024"] and q["sector"] == ["S13"]


def test_presa_nu_cere_domeniu_oficial():
    r = _raport(["identic"] * 10, url="https://www.realitatea.net/rss")
    assert puncteaza(r).nivel == "gri"
    r = _raport(["identic"] * 10, url="https://www.realitatea.net/rss")
    r.editor_propriu = True
    assert puncteaza(r).nivel == "verde"
