"""Plățile PNRR (rânduri sintetice)."""

import pytest

from udbn_etl.mdlpa import plati

ANTET = ["Nr. crt.", "Beneficiar", "Suma", "Explicaţii", "Componenta", "Data"]


def foaie(total):
    return [
        [
            ["ANGAJAMENTE"],
        ],
        [
            ["SITUAȚIA"],
            ANTET,
            [1.0, "CL Exemplu-Unu", 10.5, "x", "C10", "01.02.2030"],
            [2.0, "CL Omonim", 4.0, "x", "C10", "01.02.2030"],
            [3.0, "CJ Alfa", 2.0, "x", "C5", "01.02.2030"],
            ["", "TOTAL:", total, "", "", ""],
        ],
    ]


ENTITATI = [
    {"id": "1", "name": "Exemplu Unu", "county": "Alfa", "kind": "comuna"},
    {"id": "2", "name": "Omonim", "county": "Alfa", "kind": "comuna"},
    {"id": "3", "name": "Omonim", "county": "Beta", "kind": "comuna"},
    {"id": "CJ-Alfa", "name": "Consiliul Județean Alfa", "county": "Alfa", "kind": "judet"},
]


def test_total_nepotrivit_respinge_fisierul():
    with pytest.raises(ValueError, match="total"):
        plati.plati(foaie(99))


def test_leaga_doar_numele_unice_si_nu_aduna_aceeasi_zi_de_doua_ori():
    randuri, controlat = plati.plati(foaie(16.5))
    assert controlat
    snap = plati.web_snapshot([randuri, randuri], ENTITATI, {})
    assert snap["total"] == "16.50"
    assert snap["byEntity"]["1"]["total"] == "10.50"
    assert snap["byEntity"]["CJ-Alfa"]["count"] == 1
    assert snap["unmatched"] == {"count": 1, "amount": "4.00"}


@pytest.mark.parametrize(
    "rand",
    [["", "", 16.5, "", "", ""], ["", "Total C10:", 16.5, "", "", ""]],
)
def test_accepta_totalul_fara_eticheta_sau_pe_componente(rand):
    sheets = foaie(16.5)
    sheets[1][-1] = rand
    assert len(plati.plati(sheets)[0]) == 3


def test_fara_total_se_accepta_dar_se_marcheaza():
    sheets = foaie(0)
    del sheets[1][-1]
    randuri, controlat = plati.plati(sheets)
    assert len(randuri) == 3 and not controlat
