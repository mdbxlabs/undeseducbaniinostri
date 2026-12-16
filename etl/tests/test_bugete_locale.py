"""Teste pe fișiere SINTETICE cu aspectul fișierelor DPFBL/INS. Cifrele sunt inventate."""

import io
from decimal import Decimal

import openpyxl
import pytest

from udbn_etl.mdlpa import legare, pipeline, populatie, uat

FUNC_CODES = [
    "50.02",
    "59.02",
    "65.02",
    "66.02",
    "67.02",
    "68.02",
    "70.02",
    "74.02",
    "80.02",
    "81.02",
    "83.02",
    "84.02",
    "87.02",
]


def _save(wb):
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def layout_b(*, comuna_total=100, template_junk=False):
    """Formatul „pe județe” (2024): o foaie numerotată per județ, coloane 1…50."""
    wb = openpyxl.Workbook()
    wb.active.title = "total TARA"
    ws = wb.create_sheet("1")
    ws.cell(2, 2, "Judeţul: TEST-JUDET")
    ws.cell(3, 2, "Perioada: 31.12.2024")
    head = 9
    ws.cell(head, 1, "DENUMIREA UNITĂŢILOR")
    # (număr coloană, cod scris în fișier, etichetă); codul pentru venituri proprii e greșit
    # intenționat, ca în fișierele reale din 2021-2024.
    template = [
        (1, "00.01.02", "VENITURI TOTALE"),
        (2, "48.02", "VENITURI PROPRII TOTAL"),
        (3, "04.02.01", "Cote defalcate din impozitul pe venit"),
        (4, "42.02", "Subvenţii de la bugetul de stat"),
        (5, None, "Alte venituri"),
        (22, "50.02", "CHELTUIELI TOTALE"),
        (23, "10", "Cheltuieli de personal"),
        (24, 20, "Bunuri şi servicii"),
        (35, 70, "Cheltuieli de capital"),
        (38, "50.02", "Servicii publice generale"),
        (40, "65.02", "Învăţământ"),
        (41, "66.02", "Sănătate"),
        (49, "84.02", "Transporturi"),
    ]
    for num, code, label in template:
        col = num + 3
        ws.cell(head + 2, col, label)
        if code is not None:
            ws.cell(head + 3, col, code)
        ws.cell(head + 4, col, num)
    ws.cell(head + 4, 1, "A")

    def row(r, label=None, siruta=None, name=None, total=0, func65=0):
        if label:
            ws.cell(r, 1, label)
        if siruta:
            ws.cell(r, 1, 1)
            ws.cell(r, 2, siruta)
            ws.cell(r, 3, name)
        ws.cell(r, 4, total)  # col 1 venituri totale
        ws.cell(r, 25, total)  # col 22 cheltuieli totale
        ws.cell(r, 43, func65)  # col 40 învățământ

    r = head + 5
    row(r, "TOTAL  JUDEŢ   (A+B+C+D)", total=300 + comuna_total, func65=30)
    row(r + 1, "A. Consiliul judeţean", total=200, func65=20)
    row(r + 2, "B. Total  municipii", total=100, func65=10)
    row(r + 3, siruta=1017, name="ORASUL MARE", total=100, func65=10)
    row(r + 4, "C. Total  oraşe", total=0)
    if template_junk:
        row(r + 5, siruta=2000, name="CONSILIUL LOCAL SAT", total=0)
    row(r + 6, "D. Total comune", total=comuna_total)
    row(r + 7, siruta=2000, name="SAT", total=comuna_total)
    return _save(wb)


def population_file():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append([None, "POPULATIA DUPA DOMICILIU"])
    ws.append([None, "LA 1-IANUARIE-2023 - date"])
    ws.append(["TOTAL", None, 1100])
    ws.append([None, "TEST-JUDET", 1100])
    ws.append(["URBAN", None, 1000])
    ws.append([1017, "MUNICIPIUL ORASUL MARE", 1000])
    ws.append(["RURAL", None, 100])
    ws.append([2000, "SAT", 60])
    ws.append([2001, "TARNOVA", 40])
    for i in range(3000):  # registrul real are peste 3000 de UAT-uri
        ws.append([10000 + i, f"COMUNA{i}", 1])
    return _save(wb)


def test_layout_b_citire_si_verificari():
    wb = uat.parse(layout_b())
    assert wb.layout == "pe-judete" and (wb.year, wb.month) == (2024, 12)
    recs = {r.name: r for r in wb.records()}
    assert recs["SAT"].siruta == "2000" and recs["SAT"].kind == "comuna"
    assert recs["ORASUL MARE"].values["functional.65.02"] == Decimal(10)
    assert recs["Consiliul Județean Test Judet"].kind == "judet"
    assert uat.check(wb) == []
    assert any("venituri proprii" in s for s in wb.signals)  # codul greșit e semnalat


def test_layout_b_randuri_sablon_ignorate():
    wb = uat.parse(layout_b(template_junk=True))
    assert any("rând gol ignorat" in s for s in wb.signals)
    assert sum(1 for r in wb.records() if r.name.endswith("SAT")) == 1


def test_layout_b_suma_gresita_e_semnalata():
    wb = uat.parse(layout_b(comuna_total=100))
    wb.sheets["economic"].totals[("Test Judet", "comune")]["total"] = Decimal(999)
    assert any("comune" in p for p in uat.check(wb))


def test_populatie():
    year, locs = populatie.parse(population_file())
    assert year == 2023
    by = {loc.siruta: loc for loc in locs}
    assert by["1017"].kind == "municipiu" and by["2000"].kind == "comuna"
    assert by["1017"].county == "Test Judet"


def test_legare_siruta_si_ortografie():
    _, locs = populatie.parse(population_file())
    rows = [
        uat.UatRow("Test Judet", "comune", None, "SAT", "comuna", {}, "2000"),
        uat.UatRow("Test Judet", "comune", "123", "COMUNA TIRNOVA", "comuna", {}),
    ]
    res = legare.link(rows, locs)
    assert res.links[id(rows[0])].siruta == "2000"
    assert res.links[id(rows[1])].siruta == "2001"  # î/â: TIRNOVA = TARNOVA
    assert res.unmatched == []


def test_legare_nu_ghiceste_cand_e_ambiguu():
    locs = [
        populatie.Locality("1", "J", "ALFA", "comuna", 1),
        populatie.Locality("2", "J", "ALFI", "comuna", 1),
    ]
    rows = [uat.UatRow("J", "comune", "9", "COMUNA ALFO", "comuna", {})]
    res = legare.link(rows, locs)
    assert res.unmatched == rows


@pytest.mark.parametrize(
    ("raw", "nice"),
    [
        ("MUNICIPIUL BAIA DE ARIES", "Baia de Aries"),
        ("ORAS CHISINEU - CRIS", "Chisineu-Cris"),
        ("BUCURESTI SECTORUL 1", "Sectorul 1"),
    ],
)
def test_nume_afisat(raw, nice):
    assert pipeline.display_name(raw) == nice


def test_sablon_schimbat_e_refuzat():
    """Dacă eticheta nu corespunde codului (șablon schimbat), parserul se oprește."""
    content = layout_b()
    wb = openpyxl.load_workbook(io.BytesIO(content))
    ws = wb["1"]
    for c in range(1, 60):
        if ws.cell(11, c).value == "Învăţământ":
            ws.cell(11, c).value = "Altceva"
    with pytest.raises(uat.UatFormatError):
        uat.parse(_save(wb))


def test_population_by_year_uses_tempo_by_siruta_and_bucharest():
    # serii sintetice, construite în test
    tempo = {"1017": {"2021": 100, "2022": 99}, "179132": {"2021": 2000}}
    loc = {"id": "1017", "kind": "municipiu", "siruta": "1017"}
    pmb = {"id": "PMB-Bucuresti", "kind": "municipiu", "siruta": None}
    cj = {"id": "CJ-Alba", "kind": "judet", "siruta": None}
    sector = {"id": "179140", "kind": "sector", "siruta": "179140"}
    years = ["2021", "2022", "2023"]
    assert pipeline.population_by_year(loc, tempo, years) == {"2021": 100, "2022": 99}
    assert pipeline.population_by_year(pmb, tempo, years) == {"2021": 2000}
    assert pipeline.population_by_year(cj, tempo, years) is None
    assert pipeline.population_by_year(sector, tempo, years) is None
