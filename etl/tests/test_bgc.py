"""Teste pe un fișier Excel SINTETIC, cu aspectul fișierelor MF. Cifrele sunt inventate."""

import io
from datetime import date
from decimal import Decimal

import openpyxl
import pytest

from udbn_etl.mf import bgc


def make_xlsx(
    *, venituri=100.5, cheltuieli=130.25, sold=-29.75, pib=1000, pct_v=10.05, pct_c=13.025
):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws["B3"] = "BUGETUL GENERAL CONSOLIDAT "
    ws["B4"] = "Realizari 01.01 - 31.03.2025"
    ws["Q11"] = "PIB 2025"
    ws["R11"] = pib
    ws["R12"] = "-milioane lei -"
    ws["C13"], ws["C14"] = "Bugetul ", "de stat"
    ws["D13"], ws["D14"], ws["D15"] = "Bugetul ", "centralizat al unitatilor ", "adm. teritoriale"
    ws["Q13"], ws["Q17"] = "Buget general ", "Sume"
    ws["R17"] = "% din PIB"
    data = [
        ("   VENITURI TOTALE   ", 60, venituri, pct_v),
        ("Venituri fiscale", 50, 80.0, 8.0),
        ("Subventii ", None, 5, 0.5),
        ("CHELTUIELI TOTALE", 90, cheltuieli, pct_c),
        ("Dobanzi", 10, 12.345678901, 1.23),
        ("Subventii", 3, 4, 0.4),
        ("Rambursari de credite", 0, 0, 0),
        ("EXCEDENT(+) / DEFICIT(-)", -30, sold, -2.975),
    ]
    for i, (label, stat, total, pct) in enumerate(data, start=21):
        ws[f"B{i}"] = label
        ws[f"C{i}"] = stat
        ws[f"Q{i}"] = total
        ws[f"R{i}"] = pct
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_parse_structura():
    t = bgc.parse(make_xlsx())
    assert (t.period_start, t.period_end) == (date(2025, 1, 1), date(2025, 3, 31))
    assert t.gdp_year == 2025 and t.gdp_mil_lei == Decimal(1000)
    assert set(t.columns) == {"bugetul_de_stat", "bugete_locale", "bgc_sume", "bgc_pib"}
    assert t.get("venituri.venituri_totale") == Decimal("100.5")
    assert t.get("cheltuieli.dobanzi") == Decimal("12.345679")  # rotunjit la 6 zecimale


def test_aceeasi_eticheta_in_sectiuni_diferite():
    t = bgc.parse(make_xlsx())
    assert t.get("venituri.subventii") == Decimal(5)
    assert t.get("cheltuieli.subventii") == Decimal(4)


def test_zero_ramane_zero_lipsa_ramane_none():
    t = bgc.parse(make_xlsx())
    assert t.get("cheltuieli.rambursari_de_credite") == Decimal(0)
    assert t.get("venituri.subventii", "bugetul_de_stat") is None


def test_verificari_trec():
    assert bgc.check(bgc.parse(make_xlsx())) == []


def test_sold_inconsistent_e_semnalat():
    problems = bgc.check(bgc.parse(make_xlsx(sold=-50)))
    assert any("sold" in p for p in problems)


def test_procent_pib_inconsistent_e_semnalat():
    problems = bgc.check(bgc.parse(make_xlsx(pct_v=12.0)))
    assert any("PIB" in p for p in problems)


def test_fara_perioada_e_respins():
    wb = openpyxl.load_workbook(io.BytesIO(make_xlsx()))
    wb.active["B4"] = "Realizari"
    buf = io.BytesIO()
    wb.save(buf)
    with pytest.raises(bgc.BgcFormatError):
        bgc.parse(buf.getvalue())


def test_lista_fisiere_prefera_fisierul_principal():
    html = """
      <a href="/static/10/Mfp/buletin/executii/Anexa2_bgc31012025.xlsx">a</a>
      <a href="/static/10/Mfp/buletin/executii/bgc28022025.xlsx">b</a>
      <a href="/static/10/Mfp/buletin/executii/Anexa2_bgc28022025.xlsx">c</a>
      <a href="/static/10/Mfp/buletin/executii/bgc28022025.pdf">d</a>
    """
    files = bgc.list_files(html)
    assert [d for d, _ in files] == [date(2025, 1, 31), date(2025, 2, 28)]
    assert files[0][1].endswith("Anexa2_bgc31012025.xlsx")
    assert files[1][1].endswith("/bgc28022025.xlsx")


def test_web_snapshot():
    t = bgc.parse(make_xlsx())
    snap = bgc.web_snapshot([(t, {"url": "u", "sha256": "s", "fetched_at": "f"})])
    (p,) = snap["periods"]
    assert p["end"] == "2025-03-31" and p["gdp"] == "1000"
    first = p["lines"][0]
    assert first[0] == "venituri.venituri_totale" and first[2] == "100.500000"
