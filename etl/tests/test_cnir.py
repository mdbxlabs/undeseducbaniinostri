"""Proiectele CNIR și verificarea lor. Paginile și listele de aici sunt SINTETICE, construite în
test după structura paginilor de pe cnir.ro (fișe „etichetă / valoare”)."""

from __future__ import annotations

import json

import pytest

from udbn_etl.cnir.proiecte import CnirError, latin, parse_list, parse_page, ref_of, ro_decimal
from udbn_etl.verificare import adresa_oficiala
from udbn_etl.verificare.cnir import citeste, verifica


def _pagina(status: str, lungime: str | None, valoare: str | None, antreprenor: str) -> str:
    def card(label: str, value: str) -> str:
        return (
            '<div class="container-card"><img src="x.svg"><br>'
            f'<span class="text-uppercase project-label">{label}</span>\n'
            f'<p class="m-0 fw-bold">{value}</p></div>'
        )

    parts = [card("Status", status), card("Termen de proiectare și execuție", "24 luni")]
    if lungime:
        parts.append(card("Lungime Secțiune/LoT", lungime))
    if valoare:
        parts.append(card("Valoare contract", valoare))
    parts.append(card("Antreprenor", antreprenor))
    return (
        "<html><body><script>var x='Valoare contract 1 lei'</script>"
        + "".join(parts)
        + "</body></html>"
    )


def test_litere_asemanatoare_si_referinta() -> None:
    titlu = "Proiectare \u0219i Execu\u021bie \u0410utostrada A8 Tronson 1 &#8211; Aut\u03bfstrada"
    t = latin(titlu)
    assert "\u0410" not in t and "\u03bf" not in t
    assert t.startswith("Proiectare și Execuție Autostrada A8")
    assert "\u2013" in t  # entitatea HTML decodată (linia de pauză)
    assert ref_of(t) == "A8"
    assert ref_of("Drum expres Focșani-Brăila") is None
    assert ref_of("Lot A10 bis") == "A10"


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("785.215.709,98", "785215709.98"),
        ("28,55", "28.55"),
        ("1234", "1234"),
        ("1.234", "1234"),
        ("12.34.5", None),
        ("abc", None),
    ],
)
def test_numere_romanesti(text: str, expected: str | None) -> None:
    assert ro_decimal(text) == expected


def test_pagina_cu_toate_campurile() -> None:
    p = parse_page(
        _pagina(
            "În derulare execuție / Stadiu lucrări execuție - 85%",
            "28,55 km",
            "785.215.709,98 lei fără TVA",
            "Asocierea X SRL - Y SA",
        )
    )
    assert p["progress"] == 85
    assert p["lengthKm"] == "28.55"
    assert (p["value"], p["currency"], p["vat"]) == ("785215709.98", "RON", "fara_tva")
    assert p["contractor"] == "Asocierea X SRL - Y SA"


def test_valoarea_estimata_nu_e_valoarea_contractului() -> None:
    page = _pagina("Evaluare oferte - 15 oferte depuse", "2,5 km", None, "-").replace(
        '<span class="text-uppercase project-label">Antreprenor</span>',
        '<span class="text-uppercase project-label">Valoarea estimata a contractului</span>'
        '\n<p class="m-0 fw-bold">473.624.512,38 lei fără TVA</p>'
        '<span class="text-uppercase project-label">Supervizor</span>',
    )
    p = parse_page(page)
    assert p["value"] is None and p["currency"] is None
    assert (p["estimatedValue"], p["estimatedCurrency"], p["estimatedVat"]) == (
        "473624512.38",
        "RON",
        "fara_tva",
    )
    assert p["contractor"] == "-"  # citit din „Supervizor”
    assert citeste(page)["value"] is None  # nici verificatorul nu o ia drept contract


def test_pagina_fara_cifre_ramane_lipsa_nu_zero() -> None:
    p = parse_page(_pagina("Licitație lansată în SEAP", None, "în evaluare", "-"))
    assert p["lengthKm"] is None
    assert p["value"] is None and p["currency"] is None
    assert p["progress"] is None


def _lista(n: int = 12) -> bytes:
    return json.dumps(
        [
            {
                "id": i,
                "title": {"rendered": f"Proiectare și Execuție \u0410utostrada A{i % 3} Lot {i}"},
                "link": f"https://www.cnir.ro/proiecte/p{i}/",
                "status": "Contract semnat",
                "segment": [27],
                "deadline": "24 luni",
                "geojson": None,
                "modified": "2026-12-01T00:00:00",
            }
            for i in range(n)
        ]
    ).encode()


def test_lista_valida_si_refuzuri() -> None:
    items = parse_list(_lista())
    assert len(items) == 12
    assert items[1]["ref"] == "A1"
    assert items[0]["kind"] == "proiectare_executie"
    with pytest.raises(CnirError):
        parse_list(_lista(3))
    bad = json.loads(_lista())
    bad[0]["link"] = "https://alt-site.example/p0/"
    with pytest.raises(CnirError, match="adresă oficială"):
        parse_list(json.dumps(bad).encode())


def test_domenii_oficiale_drumuri() -> None:
    assert adresa_oficiala("https://www.cnir.ro/proiecte/")
    assert adresa_oficiala("https://www.cnadnr.ro/")
    assert not adresa_oficiala("https://www.cnair.ro/")  # alt site, fără legătură cu CNAIR


def test_verificatorul_ignora_scripturile_indiferent_de_majuscule() -> None:
    page = (
        "<SCRIPT>var t='Lungime Secțiune/LoT 99 km Valoare contract 1 lei'</SCRIPT>"
        "<Style>.x{}</Style>" + _pagina("x", "10,5 km", "1.000,50 lei fără TVA", "Z")
    )
    assert citeste(page)["lengthKm"] == "10.5"
    assert citeste(page)["value"] == "1000.50"


def test_verificatorul_citeste_independent() -> None:
    page = _pagina("x / Stadiu lucrări execuție - 40%", "10,5 km", "1.000,50 lei fără TVA", "Z")
    assert citeste(page) == {"lengthKm": "10.5", "value": "1000.50", "progress": "40"}


def _snap(n: int = 12) -> dict:
    return {
        "sha256": "0" * 64,
        "fetchedAt": "2026-12-20T00:00:00+00:00",
        "projects": [
            {
                "id": str(i),
                "link": f"https://www.cnir.ro/proiecte/p{i}/",
                "lengthKm": f"{i + 1}.5",
                "value": f"{(i + 1) * 1000}.25",
                "progress": 40,
            }
            for i in range(n)
        ],
    }


def _fetch_from(snap: dict, *, progress_delta: int = 0, value_delta: str | None = None):
    by_link = {p["link"]: p for p in snap["projects"]}

    def fetch(url: str):
        p = by_link[url]
        km = p["lengthKm"].replace(".", ",")
        value = value_delta or p["value"]
        whole, frac = value.split(".")
        page = _pagina(
            f"x / Stadiu lucrări execuție - {p['progress'] + progress_delta}%",
            f"{km} km",
            f"{int(whole):,}".replace(",", ".") + f",{frac} lei fără TVA",
            "Z",
        )
        return page.encode(), "f" * 64

    return fetch


def test_verificare_verde_cand_cifrele_sunt_identice() -> None:
    snap = _snap()
    r = verifica(
        snap,
        _fetch_from(snap),
        licenta="de verificat",
        url_sursa="https://www.cnir.ro/proiecte/",
        samanta=1,
    )
    assert r.nivel == "verde", r.motive
    assert {p.stare for p in r.probe} == {"identic"}


def test_stadiul_mai_mare_e_actualizare_nu_greseala() -> None:
    snap = _snap()
    r = verifica(
        snap,
        _fetch_from(snap, progress_delta=5),
        licenta="de verificat",
        url_sursa="https://www.cnir.ro/proiecte/",
        samanta=1,
    )
    assert r.nivel != "rosu"
    assert any(p.stare == "revizuit" for p in r.probe)


def test_valoare_diferita_e_rosu() -> None:
    snap = _snap()
    r = verifica(
        snap,
        _fetch_from(snap, value_delta="999.99"),
        licenta="de verificat",
        url_sursa="https://www.cnir.ro/proiecte/",
        samanta=1,
    )
    assert r.nivel == "rosu"
