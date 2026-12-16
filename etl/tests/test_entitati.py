"""Teste pe un fișier SINTETIC cu structura listei MF. Entitățile sunt inventate."""

import io

import openpyxl
import pytest

from udbn_etl.mf import entitati

HEADER = [
    "Judet",
    "CIF Entitate Publica",
    "CIF in scop TVA",
    "Denumire Entitate Publica",
    "Denumire UAT",
    "ADRESA",
    "CIF OPC (1)",
    "Denumire OPC (1)",
    "CIF OPC (2)",
    "Denumire OPC (2)",
]


def make(rows):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(HEADER)
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


ROWS = [
    ["Test", "1001", "", "PRIMARIA TEST", "Comuna Test", "Test, Comuna Test", "", "", "", ""],
    ["Test", "1002", "RO1002", "SCOALA TEST", "Comuna Test", None, "1001", "PRIMARIA TEST", "", ""],
]


def test_parse():
    items = entitati.parse(make(ROWS))
    assert [e.cui for e in items] == ["1001", "1002"]
    assert items[1].parent_cui == "1001" and items[1].vat_cui == "1002"
    assert items[0].parent_cui is None and items[1].address is None


def test_cui_duplicat_e_respins():
    with pytest.raises(entitati.EntitatiFormatError):
        entitati.parse(make([ROWS[0], ROWS[0]]))


def test_cui_invalid_e_respins():
    with pytest.raises(entitati.EntitatiFormatError):
        entitati.parse(make([["Test", "ABC", "", "X", "", "", "", "", "", ""]]))


def test_antet_schimbat_e_respins():
    wb = openpyxl.load_workbook(io.BytesIO(make(ROWS)))
    wb.active["B1"] = "Cod"
    buf = io.BytesIO()
    wb.save(buf)
    with pytest.raises(entitati.EntitatiFormatError):
        entitati.parse(buf.getvalue())


def test_semnal_ordonator_lipsa():
    items = entitati.parse(make([ROWS[1]]))
    assert entitati.check(items)


def test_gaseste_cel_mai_recent_fisier():
    html = (
        '<a href="/anaf/wcm/connect/a/Lista_EP_portal_02112026.xlsx?MOD=AJPERES&amp;X=1">a</a>'
        '<a href="/anaf/wcm/connect/b/Lista_EP_portal_02122026.xlsx?MOD=AJPERES">b</a>'
    )
    url, updated = entitati.find_file(html)
    assert updated == "2026-12-02" and "/b/" in url


def test_fara_link_e_eroare():
    with pytest.raises(entitati.EntitatiFormatError):
        entitati.find_file("<html></html>")
