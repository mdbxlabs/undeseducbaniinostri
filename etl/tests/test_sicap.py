"""ETL SICAP: fișier „Contracte” sintetic, construit în test (nu date reale)."""

import io

import openpyxl
import pytest

from udbn_etl.sicap.contracte import (
    Agregat,
    SicapFormatError,
    citeste,
    cui,
    instantaneu,
    resurse_contracte,
    suma,
)

ANTET = [
    "Autoritate contractanta",
    "CUI autoritate contractanta",
    "Tip anunt",
    "Tip procedura",
    "Numar anunt initiere",
    "Data publicare",
    "Tip legislatie",
    "Tip incheiere contract",
    "Tip contract",
    "Tip criterii de atribuire",
    "Cod CPV",
    "Denumire CPV",
    "Numar lot",
    "Numar anunt atribuire",
    "Data publicare",
    "Data contract",
    "Numar contract",
    "Incheiat prin",
    "Valoare contract (RON)",
    "Ofertant castigator",
    "CUI ofertant castigator",
]


def _rand(aut, anunt, lot, nr, incheiat, valoare, cast, data="2026-07-10 00:00:00", tip="Lucrari"):
    return [
        f"Autoritatea {aut}",
        aut,
        "Anunt",
        "Licitatie deschisa",
        "CN1",
        "2026-01-01",
        "Legea 98",
        "Un contract",
        tip,
        "Pret",
        "45000000-7",
        "Lucrari",
        lot,
        anunt,
        "2026-07-11",
        data,
        nr,
        incheiat,
        valoare,
        f"Firma {cast}",
        f"RO {cast}",
    ]


def _xlsx(randuri):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(ANTET)
    for r in randuri:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_contract_repetat_si_asocierea_se_numara_o_data():
    a = Agregat()
    citeste(
        _xlsx(
            [
                _rand("111", "CAN1", 1, "10", "Fara acord cadru", 3577156660, "201"),
                _rand("111", "CAN1", 1, "10", "Fara acord cadru", 3577156660, "202"),  # asociat
            ]
        ),
        a,
    )
    citeste(
        _xlsx([_rand("111", "CAN1", 1, "10", "Fara acord cadru", 3577156660, "201")]), a
    )  # republicat
    s = instantaneu(a, [], "x", "2026-01-01")
    assert s["contracts"] == 1 and s["repeatedRows"] == 2
    aut = s["authorities"][0]
    assert aut["contract"] == {"contracte": 1, "valoare": "3577156660", "faraValoare": 0}
    assert {w["cui"]: w["inAsociere"] for w in s["winners"]} == {"201": 1, "202": 1}
    assert s["largest"][0]["valoare"] == "3577156660"  # fără notație cu exponent


def test_masurile_nu_se_aduna_si_acordul_cadru_nu_e_cheltuiala():
    a = Agregat()
    citeste(
        _xlsx(
            [
                _rand("111", "CAN2", 1, "1", "Cu acord cadru", 1000000, "201"),
                _rand("111", "CAN2", 1, "1/1", "Cu acord cadru subsecvent", 200000, "201"),
                _rand("111", "CAN3", 1, "5", "Fara acord cadru", 50000.5, "203"),
            ]
        ),
        a,
    )
    s = instantaneu(a, [], "x", "2026-01-01")
    aut = s["authorities"][0]
    assert aut["acord-cadru"]["valoare"] == "1000000"
    assert aut["subsecvent"]["valoare"] == "200000"
    assert aut["contract"]["valoare"] == "50000.5"
    assert all(c["masura"] != "acord-cadru" for c in s["largest"])
    assert set(s["quarters"]["2026-T3"]) == {"acord-cadru", "contract", "subsecvent"}


def test_contractele_vechi_republicate_raman_in_afara_ferestrei():
    a = Agregat()
    citeste(
        _xlsx([_rand("111", "CAN4", 1, "1", "Fara acord cadru", 10, "201", data="2020-03-05")]), a
    )
    s = instantaneu(a, [], "x", "2024-01-01")
    assert s["contracts"] == 0 and s["olderContracts"] == 1


def test_valoare_lipsa_nu_e_zero():
    a = Agregat()
    citeste(_xlsx([_rand("111", "CAN5", 1, "1", "Fara acord cadru", None, "201")]), a)
    s = instantaneu(a, [], "x", "2026-01-01")
    assert s["authorities"][0]["contract"] == {"contracte": 1, "valoare": "0", "faraValoare": 1}


def test_antet_schimbat_e_eroare():
    with pytest.raises(SicapFormatError):
        citeste(_xlsx_fara_valoare(), Agregat())


def _xlsx_fara_valoare():
    wb = openpyxl.Workbook()
    wb.active.append([c for c in ANTET if c != "Valoare contract (RON)"])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_utilitare():
    assert cui("RO 13588469") == "13588469" and cui("n/a") is None
    assert str(suma(477300.0)) == "477300" and suma("") is None
    pachet = {
        "resources": [
            {"name": "Contracte TIII 2026", "url": "u3"},
            {"name": "Contracte T IV 2025", "url": "u4"},
            {"name": "Date din modificare contract TI 2026", "url": "x"},
            {"name": "Contracte TI 2026", "url": "u1"},
        ]
    }
    assert resurse_contracte(pachet) == [(1, "u1"), (3, "u3"), (4, "u4")]


def test_numele_resurselor_din_toti_anii():
    pachet = {
        "resources": [
            {"name": "Contracte publicate T I 2024", "url": "a"},
            {"name": "Raport Contracte publicate T II 2024", "url": "b"},
            {"name": " Contracte publicate T III 2024", "url": "c"},
            {"name": "Contracte T IV", "url": "d"},
            {"name": "Date din modificare contract T IV", "url": "x"},
        ]
    }
    assert resurse_contracte(pachet) == [(1, "a"), (2, "b"), (3, "c"), (4, "d")]


def test_fisier_care_nu_e_foaie_de_calcul_e_eroare_de_format():
    with pytest.raises(SicapFormatError):
        citeste(b"<html>eroare</html>", Agregat())


ANTET_2024 = [
    "Autoritate contractanta",
    "CUI",
    "Tip autoritate",
    "Tip activitate",
    "Tip anunt",
    "Tip procedura",
    "Tip legislatie",
    "Tip incheiere contract",
    "Tip contract",
    "Modalitate de desfasurare",
    "Cu licitatie electronica?",
    "Tip criteriu de atribuire",
    "Cod CPV",
    "Denumire CPV",
    "Numar anunt initiere",
    "Data publicare",
    "Numar lot",
    "Numar anunt atribuire",
    "Data publicare",
    "Data contract",
    "Numar contract",
    "Incheiar prin",
    "Valoare contract (RON)",
    "Ofertant",
    "CUI ofertant",
    "Oras",
    "Tara",
]


def test_macheta_veche_din_2024():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(ANTET_2024)
    ws.append(
        [
            "Primaria X",
            "111",
            "a",
            "b",
            "c",
            "Licitatie deschisa",
            "L98",
            "Un contract",
            "Lucrari",
            "d",
            "Nu",
            "Pret",
            "45000000-7",
            "Lucrari",
            "CN1",
            "2024-01-01",
            1,
            "CAN9",
            "2024-02-01",
            "2024-02-10",
            "7",
            "Fara acord cadru",
            1234.5,
            "Firma Y",
            "RO 222",
            "Iasi",
            "Romania",
        ]
    )
    buf = io.BytesIO()
    wb.save(buf)
    a = Agregat()
    citeste(buf.getvalue(), a)
    s = instantaneu(a, [], "x", "2024-01-01")
    assert s["contracts"] == 1
    assert s["authorities"][0]["contract"]["valoare"] == "1234.5"
    assert s["winners"][0]["cui"] == "222"


def test_valoarea_improbabila_iese_din_totaluri_dar_ramane_vizibila():
    a = Agregat()
    citeste(
        _xlsx(
            [
                _rand("111", "CAN6", 1, "1", "Fara acord cadru", 125930000000, "201"),
                _rand("111", "CAN7", 1, "2", "Fara acord cadru", 1000, "201"),
            ]
        ),
        a,
    )
    s = instantaneu(a, [], "x", "2026-01-01")
    assert s["authorities"][0]["contract"]["valoare"] == "1000"
    assert [x["valoare"] for x in s["implausible"]] == ["125930000000"]
    assert all(x["valoare"] != "125930000000" for x in s["largest"])


def test_fisier_trunchiat_e_semnalat():
    s = instantaneu(Agregat(), [{"an": 2024, "trimestru": 1, "rows": 64999}], "x", "2025-01-01")
    assert s["truncatedFiles"] == [{"an": 2024, "trimestru": 1, "rows": 64999}]
