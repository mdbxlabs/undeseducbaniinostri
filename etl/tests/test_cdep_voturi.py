"""Voturile Camerei: pagini sintetice, construite aici în forma paginilor cdep.ro."""

import pytest

from udbn_etl.cdep import voturi as v


def _pagina(idv, titlu="Miercuri, 16 decembrie  2026, ora 10:09", randuri=(), antet=None):
    r = "".join(
        f'<tr valign="top"><td nowrap align="right">{i}.</td>'
        f'<td><a href="/ords/pls/parlam/structura2015.mp?idm={idm}&cam=2&leg=2024">{nume}</a></td>'
        f'<td align="center">{g}</td><td align="center" nowrap>\n{cod}\n</td></tr>'
        for i, (idm, nume, g, cod) in enumerate(randuri, 1)
    )
    a = antet or {"present": 0, "da": 0, "nu": 0, "ab": 0, "nevot": 0}
    return (
        f"<h1>{titlu}</h1><table><tr><td>Subiect vot:</td>"
        f"<td><b> Test {idv} </b> </td></tr></table>"
        f'<tr><td nowrap>- Prezenti:</td><td align="center"><b>{a["present"]}</td></tr>'
        f'<tr><td nowrap>- Pentru (DA):</td><td align="center"><b>{a["da"]}</td></tr>'
        f'<tr><td nowrap>- Contra (NU):</td><td align="center"><b>{a["nu"]}</td></tr>'
        f'<tr><td nowrap>- Abtineri (AB):</td><td align="center"><b>{a["ab"]}</td></tr>'
        f'<tr><td nowrap>- Nu au votat (-):</td><td align="center"><b>{a["nevot"]}</td></tr>'
        f"<table>{r}</table>"
    )


RANDURI = [
    ("1", "Test Unu", "AAA", "DA"),
    ("2", "Test Doi", "AAA(afiliat)", "NU"),
    ("3", "Test Trei", "BBB", "AB"),
    ("4", "Test Patru", "BBB", "-"),
]
ANTET = {"present": 4, "da": 1, "nu": 1, "ab": 1, "nevot": 1}


def test_citeste_vot_si_grupuri():
    x = v.citeste_vot(_pagina(10, randuri=RANDURI, antet=ANTET), 10)
    assert x is not None
    assert x["at"] == "2026-12-16T10:09"
    assert x["subject"] == "Test 10"
    assert x["groups"]["AAA"] == {"da": 1, "nu": 1, "ab": 0, "nevot": 0}  # „afiliat” rămâne în AAA
    assert x["groups"]["BBB"] == {"da": 0, "nu": 0, "ab": 1, "nevot": 1}


def test_pagina_fara_vot_nu_e_zero():
    assert v.citeste_vot("<html>fără vot</html>", 11) is None


def test_lista_care_nu_da_antetul_e_respinsa():
    rau = dict(ANTET, da=2)
    with pytest.raises(v.VotFormatError, match="≠ antet"):
        v.citeste_vot(_pagina(12, randuri=RANDURI, antet=rau), 12)


def test_luna_necunoscuta_da_eroare():
    with pytest.raises(v.VotFormatError, match="lună"):
        v.citeste_vot(_pagina(13, titlu="Miercuri, 16 smarch 2026, ora 10:09"), 13)


def test_totaluri_pe_deputat_si_invariant():
    deputati: dict[str, dict] = {}
    voturi = []
    for i in (10, 11):
        x = v.citeste_vot(_pagina(i, randuri=RANDURI, antet=ANTET), i)
        assert x is not None
        v.adauga_in_totaluri(deputati, x)
        voturi.append(x)
    assert deputati["1"]["listed"] == 2 and deputati["1"]["da"] == 2
    assert deputati["4"]["nevot"] == 2
    snap = v.instantaneu(
        voturi,
        deputati,
        fetched_at="2026-01-01T00:00:00+00:00",
        since="2024-12-20",
        sarite=[12],
        respinse=[],
    )
    assert snap["lastId"] == 11 and snap["skippedIds"] == [12]
    assert all("_deputies" not in x for x in snap["votes"])


def test_invariantul_prinde_totaluri_incoerente():
    deputati = {
        "1": {
            "id": "1",
            "name": "X",
            "group": "A",
            "listed": 3,
            "da": 3,
            "nu": 0,
            "ab": 0,
            "nevot": 0,
        }
    }
    x = v.citeste_vot(_pagina(10, randuri=RANDURI, antet=ANTET), 10)
    assert x is not None
    with pytest.raises(v.VotFormatError, match="prezențe"):
        v.instantaneu([x], deputati, fetched_at="t", since="s", sarite=[], respinse=[])


def test_ultimul_id_din_pagina_zilei():
    html = (
        '<a href="/x/evot2015.nominal?idv=5&idl=1">1</a>'
        '<a href="/x/evot2015.nominal?idv=9&idl=1">2</a>'
    )
    assert v.ultimul_id(html) == 9
    assert v.ultimul_id("<p>nimic</p>") is None
