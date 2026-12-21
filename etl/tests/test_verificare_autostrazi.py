"""Verificarea încrucișată a autostrăzilor din OpenStreetMap. Toate datele de aici sunt
SINTETICE: loturi, trasee oficiale, linii OSM și serii oficiale construite în test."""

from __future__ import annotations

import json
from datetime import date

from udbn_etl.verificare import Proba, Raport, puncteaza
from udbn_etl.verificare.autostrazi import acoperire, in_executie, traseu_nou, verifica


def _linie(lon0: float, lat: float, lon1: float, n: int = 30) -> list[list[float]]:
    return [[lon0 + (lon1 - lon0) * i / (n - 1), lat] for i in range(n)]


def _geo(coords: list[list[float]]) -> bytes:
    return json.dumps(
        {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {"type": "MultiLineString", "coordinates": [coords]},
                }
            ],
        }
    ).encode()


def _lot(i: int, status: str, progress: int | None = None) -> dict:
    return {
        "id": str(i),
        "kind": "proiectare_executie",
        "title": f"Lot sintetic {i}",
        "link": f"https://www.cnir.ro/proiecte/lot-{i}/",
        "status": status,
        "progress": progress,
        "geojson": f"https://www.cnir.ro/wp-content/uploads/lot-{i}.geojson",
    }


def test_in_executie() -> None:
    assert in_executie({"progress": 16, "status": "x"})
    assert in_executie({"progress": None, "status": "Ordin Începere Lucrări (OIL) 17.08.2026"})
    assert not in_executie({"progress": None, "status": "Licitație lansată în SEAP"})
    assert not in_executie({"progress": None, "status": "Contract semnat 28.05.2026"})


def test_legaturile_si_nodurile_nu_se_compara() -> None:
    lot = {"kind": "proiectare_executie"}
    assert traseu_nou({**lot, "title": "Proiectare și Execuție Autostrada A8 Lot 1D"})
    assert not traseu_nou(
        {**lot, "title": "Proiectare și Execuție Legătură rutieră între Autostrada A0 și AIHC"}
    )
    assert not traseu_nou({**lot, "title": "Proiectare și Execuție Nod rutier A3 - DN1P"})
    assert not traseu_nou({"kind": "supervizare", "title": "Supervizare Autostrada A8"})


def test_acoperire_pe_stari() -> None:
    oficial = json.loads(_geo(_linie(26.0, 45.0, 26.2)))
    osm = [
        {"status": "constructie", "coords": _linie(26.0, 45.001, 26.1)},  # ~100 m alături
        {"status": "exploatare", "coords": _linie(26.0, 46.0, 26.2)},  # departe
    ]
    ac = acoperire(oficial, osm)
    assert 0.45 < ac["constructie"] < 0.55
    assert ac["exploatare"] == 0.0


def _date(n: int = 12, osm_deschis_pe_licitatie: bool = False, km_deschisi: str = "1400.0"):
    loturi, geo, linii = [], {}, []
    for i in range(n):
        lat = 44.5 + i * 0.1
        in_lucru = i % 2 == 0
        lot = _lot(
            i,
            "Stadiu lucrări execuție - 40%" if in_lucru else "Licitație lansată în SEAP",
            40 if in_lucru else None,
        )
        loturi.append(lot)
        coords = _linie(24.0, lat, 24.2)
        geo[lot["geojson"]] = _geo(coords)
        if in_lucru:
            linii.append({"status": "constructie", "coords": coords})
        elif osm_deschis_pe_licitatie and i == 1:
            linii.append({"status": "exploatare", "coords": coords})
    osm = {
        "sha256": "0" * 64,
        "fetchedAt": "2026-12-20",
        "lines": linii,
        "totals": {"autostrada": {"exploatare": km_deschisi}},
    }
    indicatori = {
        "indicators": [{"id": "autostrazi_km", "series": {"RO": {"2025": ["1268", None]}}}]
    }

    def fetch(url: str):
        return geo[url], "f" * 64

    return osm, {"projects": loturi}, indicatori, fetch


def _verifica(*args, **kw):
    osm, cnir, ind, fetch = _date(*args, **kw)
    return verifica(
        osm,
        cnir,
        ind,
        fetch,
        licenta="ODbL 1.0",
        url_sursa="https://download.geofabrik.de/europe/romania.html",
        samanta=1,
        azi=date(2026, 12, 20),
    )


def test_verde_cand_toate_loturile_si_totalul_sunt_compatibile() -> None:
    r = _verifica()
    assert r.nivel == "verde", r.motive
    assert len(r.probe) == 13


def test_licitatie_aratata_deschisa_e_rosu() -> None:
    r = _verifica(osm_deschis_pe_licitatie=True)
    assert r.nivel == "rosu"
    assert any("cnir[id=1]" in m for m in r.motive)


def test_total_sub_cifra_oficiala_e_rosu() -> None:
    assert _verifica(km_deschisi="1200.0").nivel == "rosu"
    assert _verifica(km_deschisi="1600.0").nivel == "rosu"  # peste 1268 + 250 km într-un an


def test_sursa_neoficiala_ramane_gri_fara_referinta_oficiala() -> None:
    probe = [Proba(f"c{i}", "https://www.cnir.ro/x", "1", "1", "identic") for i in range(12)]
    fara = Raport("s", "ODbL", "https://download.geofabrik.de/x", 1, None, None, probe=list(probe))
    assert puncteaza(fara).nivel == "gri"
    cu = Raport(
        "s",
        "ODbL",
        "https://download.geofabrik.de/x",
        1,
        None,
        None,
        probe=list(probe),
        referinta_oficiala="https://www.cnir.ro/proiecte/",
    )
    assert puncteaza(cu).nivel == "verde"
    # o singură celulă comparată cu o adresă neoficială anulează excepția
    amestec = [*probe, Proba("z", "https://exemplu.invalid/", "1", "1", "identic")]
    cu_amestec = Raport(
        "s",
        "ODbL",
        "https://download.geofabrik.de/x",
        1,
        None,
        None,
        probe=amestec,
        referinta_oficiala="https://www.cnir.ro/proiecte/",
    )
    assert puncteaza(cu_amestec).nivel == "gri"
