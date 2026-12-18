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


def _pagina_cu_roluri(idv, randuri, antet):
    """Ca `_pagina`, dar cu coloana „senator” / „deputat” din ședințele comune."""
    base = _pagina(idv, randuri=[r[:4] for r in randuri], antet=antet)
    for idm, nume, _g, _cod, rol in randuri:
        cam = 1 if rol == "senator" else 2
        leg = "/ords/pls/parlam/structura2015.mp?idm={}&cam={}&leg=2024"
        vechi = f'<a href="{leg.format(idm, 2)}">{nume}</a></td>'
        nou = f'<a href="{leg.format(idm, cam)}">{nume}</a></td><td align="center">{rol}</td>'
        assert vechi in base
        base = base.replace(vechi, nou, 1)
    return base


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


def test_sedinta_comuna_citeste_senatorii_dar_nu_ii_pune_la_deputati():
    # Date sintetice: coloana „senator” / „deputat” apare doar în ședințele comune.
    randuri = [
        ("1", "Sen Unu", "AAA", "DA", "senator"),
        ("1", "Dep Unu", "AAA", "DA", "deputat"),
        ("2", "Dep Doi", "BBB", "NU", "deputat"),
    ]
    antet = {"present": 3, "da": 2, "nu": 1, "ab": 0, "nevot": 0}
    x = v.citeste_vot(_pagina_cu_roluri(20, randuri, antet), 20)
    assert x is not None
    assert x["joint"] is True
    assert x["present"] == 3  # antetul numără și senatorii
    assert x["deputiesPresent"] == 2
    assert [d[0] for d in x["_deputies"]] == ["1", "2"]
    assert x["groups"]["AAA"]["da"] == 2


def test_votul_dintr_o_singura_camera_nu_e_comun():
    x = v.citeste_vot(_pagina(21, randuri=RANDURI, antet=ANTET), 21)
    assert x is not None
    assert x["joint"] is False
    assert x["deputiesPresent"] == 4


def test_verificarea_prezentei_nu_e_vot():
    html = (
        "<h1>Miercuri, 16 decembrie  2026, ora 10:09</h1>"
        "<table><tr><td>Subiect vot:</td>"
        "<td><b>\nPrezenţă\n- Verificare prezenta\n</b></td></tr></table>"
        '<tr><td nowrap>- Prezenti:</td><td align="center"><b>423</td></tr>'
    )
    assert v.citeste_vot(html, 22) is None


def test_evenimentul_de_prezenta_de_tip_test_nu_e_vot():
    html = (
        "<h1>Miercuri, 7 octombrie  2026, ora 11:49</h1>"
        "<table><tr><td>Subiect vot:</td>"
        "<td><b>\nPrezenţă\n- Vot test 1\n</b></td></tr></table>"
        '<tr><td nowrap>- Prezenti:</td><td align="center"><b>194</td></tr>'
    )
    assert v.citeste_vot(html, 25) is None


def test_antet_incomplet_care_nu_e_verificare_de_prezenta_ramane_eroare():
    html = (
        "<h1>Miercuri, 16 decembrie  2026, ora 10:09</h1>"
        "<table><tr><td>Subiect vot:</td><td><b>Proiect de lege</b></td></tr></table>"
        '<tr><td nowrap>- Prezenti:</td><td align="center"><b>423</td></tr>'
    )
    with pytest.raises(v.VotFormatError, match="lipsește"):
        v.citeste_vot(html, 23)


def test_invariantul_numara_doar_deputatii_din_sedintele_comune():
    randuri = [
        ("1", "Sen Unu", "AAA", "DA", "senator"),
        ("1", "Dep Unu", "AAA", "DA", "deputat"),
    ]
    antet = {"present": 2, "da": 2, "nu": 0, "ab": 0, "nevot": 0}
    x = v.citeste_vot(_pagina_cu_roluri(24, randuri, antet), 24)
    assert x is not None
    deputati: dict[str, dict] = {}
    v.adauga_in_totaluri(deputati, x)
    snap = v.instantaneu(
        [x],
        deputati,
        fetched_at="2026-01-01T00:00:00+00:00",
        since="2024-12-20",
        sarite=[],
        respinse=[],
    )
    assert snap["votes"][0]["deputiesPresent"] == 1
    assert deputati["1"]["listed"] == 1


def test_reincercarile_trec_peste_o_eroare_trecatoare():
    raspunsuri = iter([(None, "500"), (None, "500"), (b"pagina", "")])
    pauze, mesaje = [], []
    out = v.cu_reincercari(
        lambda: next(raspunsuri), pauza=2.0, dormi=pauze.append, scrie=mesaje.append
    )
    assert out == b"pagina"
    assert pauze == [2.0, 4.0]  # pauza crește cu fiecare încercare
    assert len(mesaje) == 2


def test_reincercarile_se_opresc_dupa_trei_incercari():
    apeluri = []

    def mereu_500():
        apeluri.append(1)
        return None, "500"

    assert v.cu_reincercari(mereu_500, dormi=lambda _: None, scrie=lambda _: None) is None
    assert len(apeluri) == 3
