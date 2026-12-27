"""Posturi ocupate (rânduri sintetice)."""

import pytest

from udbn_etl.mf import posturi


def rows(total: int) -> list[list]:
    return [
        ["", "septembrie 2030", ""],
        ["", "TOTAL posturi, din care:", 10.0 if total == 10 else float(total)],
        ["", "I. ADMINISTRAȚIE PUBLICĂ CENTRALĂ, din care:", 6.0],
        ["", "1. Instituții finanțate integral din bugetul de stat", 5.0],
        ["", "Ministerul X", 4.0],
        ["", "- din care ceva", 1.0],
        ["", "2. Instituții finanțate integral din bugetele asigurărilor sociale", 1.0],
        ["", "II. ADMINISTRAȚIE PUBLICĂ LOCALĂ, din care:", 4.0],
    ]


def test_luna_si_institutiile():
    m = posturi.parse(rows(10))
    assert (m.month, m.total, m.central, m.local) == ("2030-09", 10, 6, 4)
    assert m.institutions == [("Ministerul X", 4)]


def test_totalul_care_nu_iese_este_respins():
    with pytest.raises(ValueError, match="≠ total"):
        posturi.parse(rows(11))


def test_linkurile_lunare():
    page = b'<a href="/static/x/postocupate092030.xls">a</a><a href="/y.pdf">b</a>'
    assert posturi.links(page) == ["https://mfinante.gov.ro/static/x/postocupate092030.xls"]
