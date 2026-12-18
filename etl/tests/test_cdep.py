"""Componența Camerei: HTML sintetic, construit aici, în forma paginilor cdep.ro (nu date reale)."""

import pytest

from udbn_etl.cdep import componenta as c


def _rand(n, idm, nume, circ, idg, grup, data="", nota=""):
    cel_circ = (
        f'<a href="/ords/pls/parlam/structura2015.ce?cir=1&leg=2024">{circ}</a>'
        if circ
        else "&nbsp;"
    )
    return (
        f'<tr><td width="5%" nowrap>{n}.</td>'
        f'<td><b><a href="/ords/pls/parlam/structura2015.mp?idm={idm}&cam=2&leg=2024">'
        f"{nume}</a></b></td>"
        f"<td colspan=2>{cel_circ}</td>"
        f'<td><a href="/ords/pls/parlam/structura2015.gp?idg={idg}&leg=2024">'
        f"{grup}<br>{nota}</a></td>"
        f"<td nowrap>{data}</td></tr>"
    )


LISTA = (
    "<table><tbody>"
    + _rand(1, 11, "Test Unu", "35 / SUCEAVA", 1, "AAA")
    + _rand(2, 12, "Test Doi", "", 8, "Minoritati", "3.02.2025")
    + _rand(3, 13, "Test Trei", "10 / BUZĂU", 1, "AAA", nota=" afiliat")
    + "</tbody></table> Deputati care si-au încetat mandatul înainte --> <table><tbody>"
    + _rand(1, 14, "Test Patru", "24 / IAŞI", 1, "AAA", "31.12.2024")
    + "</tbody></table>"
)


def _carduri(a, b):
    def card(idg, nume, n):
        return (
            f'<a href="/ords/pls/parlam/structura2015.gp?idl=1&idg={idg}" class="grup-card2025" '
            f'aria-label="{nume} - {n} membri"></a>'
        )

    return card(1, "Grupul A", a) + card(8, "Grupul minorităților", b)


def test_citeste_lista_separa_mandatele_incetate():
    in_functie, incetat = c.citeste_lista(LISTA)
    assert [d["id"] for d in in_functie] == ["11", "12", "13"]
    assert [d["id"] for d in incetat] == ["14"]
    assert in_functie[0]["circumscription"] == {"number": 35, "name": "SUCEAVA"}
    assert in_functie[1]["circumscription"] is None  # minoritate: fără circumscripție, nu 0
    assert in_functie[1]["since"] == "2025-02-03"
    assert incetat[0]["until"] == "2024-12-31"
    assert in_functie[2]["groupNote"] == "afiliat"
    assert in_functie[0]["groupNote"] is None


def test_instantaneu_compara_lista_cu_numarul_oficial():
    s = c.instantaneu(LISTA, _carduri(2, 1), {}, fetched_at="2026-01-01T00:00:00+00:00")
    assert s["seats"] == 3
    assert [(g["id"], g["members"], g["listed"]) for g in s["groups"]] == [
        ("1", 2, 2),
        ("8", 1, 1),
    ]
    assert len(s["ended"]) == 1


def test_numar_oficial_diferit_opreste_publicarea():
    with pytest.raises(c.CdepFormatError, match="nu coincide"):
        c.instantaneu(LISTA, _carduri(3, 1), {})


def test_pagina_schimbata_da_eroare_nu_zero():
    with pytest.raises(c.CdepFormatError):
        c.citeste_lista("<html>altceva</html>")
    with pytest.raises(c.CdepFormatError):
        c.citeste_grupuri("<html>altceva</html>")


def test_deputat_duplicat_e_respins():
    dublat = LISTA.replace("idm=13", "idm=11")
    with pytest.raises(c.CdepFormatError, match="de două ori"):
        c.citeste_lista(dublat)
