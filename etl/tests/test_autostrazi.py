"""Autostrăzi din OpenStreetMap. Fișierul OSM de aici e SINTETIC, construit în test;
conturul țării e cel real (GISCO) din depozit."""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

import pytest

from udbn_etl.osm.autostrazi import (
    AutostraziError,
    Way,
    build,
    classify,
    country_shape,
    is_oneway,
    length_km,
    parse_md5,
    parse_state_timestamp,
    read_ways,
    refs_of,
)

JUDETE = Path(__file__).resolve().parents[2] / "apps/web/src/data/judete.geo.json"


@pytest.fixture(scope="module")
def romania():
    return country_shape(json.loads(JUDETE.read_text(encoding="utf-8")))


def test_referinte_si_clasificare() -> None:
    assert refs_of({"ref": "A1;E81"}) == ["A1"]
    assert refs_of({"ref": "DEx12; E574"}) == ["DEx12"]
    assert refs_of({"ref": "DN1"}) == []
    assert classify({"highway": "motorway", "ref": "A2"}) == ("autostrada", "exploatare")
    assert classify({"highway": "trunk", "ref": "DEx12"}) == ("drum_expres", "exploatare")
    assert classify({"highway": "trunk", "ref": "DN1"}) is None
    assert classify({"highway": "motorway_link"}) is None
    assert classify({"highway": "construction", "construction": "motorway"}) == (
        "autostrada",
        "constructie",
    )
    assert classify({"highway": "proposed", "proposed": "trunk", "ref": "DEx4"}) == (
        "drum_expres",
        "planificat",
    )
    assert classify({"highway": "proposed", "proposed": "trunk"}) is None


def test_sens_unic() -> None:
    assert is_oneway({"highway": "motorway"})
    assert not is_oneway({"highway": "motorway", "oneway": "no"})
    assert not is_oneway({"highway": "construction", "construction": "motorway"})
    assert is_oneway({"highway": "trunk", "oneway": "yes"})


def test_lungime_haversine() -> None:
    # un grad de longitudine la ecuator: 111,195 km pe sfera de rază 6371,0088 km
    assert length_km([(0.0, 0.0), (1.0, 0.0)]) == pytest.approx(111.195, abs=0.001)


def test_md5_si_stare() -> None:
    assert parse_md5("94c40c416c985f906054faf0a48dbecf  romania-latest.osm.pbf\n") == (
        "94c40c416c985f906054faf0a48dbecf"
    )
    with pytest.raises(AutostraziError):
        parse_md5("<html>")
    assert parse_state_timestamp("sequenceNumber=1\ntimestamp=2026-12-18T21\\:21\\:19Z\n") == (
        "2026-12-18T21:21:19Z"
    )


def _line(lon0: float, lat: float, lon1: float, n: int = 20) -> list[tuple[float, float]]:
    return [(lon0 + (lon1 - lon0) * i / (n - 1), lat) for i in range(n)]


def test_build_carosabile_dubla_numara_o_data(romania) -> None:
    sens1 = _line(26.0, 44.5, 26.2)
    sens2 = list(reversed(_line(26.0, 44.501, 26.2)))
    one = length_km(sens1)
    r = build(
        [
            Way(1, {"highway": "motorway", "ref": "A1"}, sens1),
            Way(2, {"highway": "motorway", "ref": "A1"}, sens2),
            Way(
                3,
                {"highway": "construction", "construction": "motorway", "ref": "A1"},
                _line(26.2, 44.5, 26.3),
            ),
            Way(4, {"highway": "trunk", "ref": "DEx12", "oneway": "no"}, _line(24.0, 44.4, 24.1)),
        ],
        romania,
    )
    a1 = next(x for x in r["roads"] if x["ref"] == "A1")
    assert Decimal(a1["km"]["exploatare"]) == pytest.approx(
        Decimal(str(round(one, 1))), abs=Decimal("0.1")
    )
    assert Decimal(a1["km"]["constructie"]) > 0
    assert a1["km"]["planificat"] == "0.0"
    dex = next(x for x in r["roads"] if x["ref"] == "DEx12")
    assert dex["kind"] == "drum_expres"
    assert r["roads"][0]["ref"] == "A1"  # autostrăzile înaintea drumurilor expres
    assert {ln["status"] for ln in r["lines"]} == {"exploatare", "constructie"}
    for ln in r["lines"]:
        for x, y in ln["coords"]:
            assert round(x, 4) == x and round(y, 4) == y


def test_build_taie_la_granita(romania) -> None:
    # de la Arad (21,3° E) spre vest, în Ungaria: doar partea românească se numără
    cross = _line(21.3, 46.15, 20.3, 60)
    r = build(
        [Way(1, {"highway": "construction", "construction": "motorway", "ref": "A1"}, cross)],
        romania,
    )
    km = Decimal(r["roads"][0]["km"]["constructie"])
    assert Decimal(0) < km < Decimal(str(length_km(cross)))
    assert all(x >= 20.25 for ln in r["lines"] for x, _ in ln["coords"])


def test_build_fara_cai_e_refuzat(romania) -> None:
    with pytest.raises(AutostraziError):
        build([Way(1, {"highway": "primary"}, _line(26.0, 44.5, 26.1))], romania)
    with pytest.raises(AutostraziError):  # complet în afara țării
        build([Way(1, {"highway": "motorway", "ref": "M5"}, _line(19.0, 47.0, 19.2))], romania)


def test_read_ways_din_fisier_osm(tmp_path: Path) -> None:
    nodes = "".join(
        f'<node id="{i}" version="1" lat="44.5" lon="{26.0 + i / 100}"/>' for i in range(1, 6)
    )
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<osm version="0.6" generator="test">
{nodes}
<way id="10" version="1"><nd ref="1"/><nd ref="2"/><nd ref="3"/>
  <tag k="highway" v="motorway"/><tag k="ref" v="A2"/></way>
<way id="11" version="1"><nd ref="3"/><nd ref="4"/>
  <tag k="highway" v="motorway_link"/></way>
<way id="12" version="1"><nd ref="4"/><nd ref="5"/>
  <tag k="highway" v="trunk"/><tag k="ref" v="DN2"/></way>
</osm>"""
    path = tmp_path / "test.osm"
    path.write_text(xml, encoding="utf-8")
    ways = read_ways(path)
    assert [w.id for w in ways] == [10]
    assert ways[0].coords[0] == pytest.approx((26.01, 44.5))


def test_cli_reincearca_eroarea_de_retea(tmp_path: Path, monkeypatch) -> None:
    """Prima descărcare eșuează (rețea), a doua reușește; MD5 greșit oprește rularea."""
    from udbn_etl import cli
    from udbn_etl.ledger import FetchReceipt, Ledger

    calls: list[str] = []

    def fake_fetch(self, source_id, url, *, suffix="", timeout=60.0, **_):
        calls.append(url)
        if url.endswith(".md5") and calls.count(url) == 1:
            r = FetchReceipt(source_id, url, "eroare", "x", "v", error="ConnectError(101)")
            return r, None
        body = b"0" * 32 + b"  romania-latest.osm.pbf\n" if url.endswith(".md5") else b"x"
        path = tmp_path / "raw" / f"{len(calls)}{suffix}"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
        r = FetchReceipt(
            source_id,
            url,
            "ok",
            "x",
            "v",
            sha256="0" * 64,
            storage_path=str(path.relative_to(tmp_path)),
        )
        return r, body

    monkeypatch.setattr(Ledger, "fetch", fake_fetch)
    code = cli.main(
        [
            "--data-dir",
            str(tmp_path),
            "autostrazi",
            "--output",
            str(tmp_path / "o.json"),
            "--pauza",
            "0",
        ]
    )
    assert code == 2  # MD5-ul sintetic nu se potrivește cu fișierul descărcat
    assert sum(u.endswith(".md5") for u in calls) == 2  # a reîncercat după eroarea de rețea
