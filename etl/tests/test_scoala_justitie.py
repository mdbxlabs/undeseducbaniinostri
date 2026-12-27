"""Examene și justiție (date sintetice)."""

import pytest

from udbn_etl.mec import examene
from udbn_etl.ue import justitie


def test_bacalaureatul_numara_prezentii_si_reusitii():
    head = ("Unitate (SIIIR)", "STATUS", "Mediu candidat")
    data = examene.bac(
        [
            head,
            ("0161100000", "Promovat", "URBAN"),
            ("161100000", "Nepromovat", "RURAL"),
            ("4061100000", "Absent", "URBAN"),
        ]
    )
    assert data["total"] == {"present": 2, "passed": 1}
    assert data["counties"] == {"Alba": {"present": 2, "passed": 1}}
    assert data["residence"]["RURAL"] == {"present": 1, "passed": 0}


def test_evaluarea_ignora_candidatii_fara_medie():
    head = ("COD SIIIR", "MEDIA", "MEDIU")
    data = examene.evaluare(
        [
            head,
            ("0361100000", "4.5", "RURAL"),
            ("0361100000", "9", "RURAL"),
            ("0361100000", None, "RURAL"),
        ]
    )
    assert data["counties"]["Arges"] == {"candidates": 2, "atLeast5": 1, "average": "6.75"}


def test_codul_necunoscut_opreste():
    with pytest.raises(ValueError, match="necunoscut"):
        examene.bac(
            [("Unitate (SIIIR)", "STATUS", "Mediu candidat"), ("9900000000", "Promovat", "URBAN")]
        )


def test_figura_citeste_anii_dupa_antet():
    table = [["Titlu"], ["CC No", "CC", "CC Name", 2012, 2010]]
    codes = ["RO"] + [f"A{chr(65 + i)}" for i in range(20)]
    table += [[i, code, "x", 2.004, "NA"] for i, code in enumerate(codes)]
    assert justitie.figure(table)["RO"] == {"2012": "2.00"}


def test_arhiva_cea_mai_noua():
    page = (
        b'<a href="/d/a?filename=2025_EUJS_quantitative.zip">a</a>'
        b'<a href="/d/b?x=1&amp;filename=2026_EUJS_quantitative.zip">b</a>'
    )
    assert justitie.archive_url(page).endswith("/d/b?x=1&filename=2026_EUJS_quantitative.zip")
