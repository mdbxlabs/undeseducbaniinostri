"""Buletinul petrolier UE. Fișierul Excel e sintetic, construit aici."""

import io
from datetime import datetime

import openpyxl
import pytest

from udbn_etl.energie import carburanti

HEADER = [
    "Consumer prices",
    "CTR",
    "EU_price_with_tax_euro95",
    "EU_price_with_tax_diesel",
    "CTR",
    "RO_exchange_rate",
    "RO_price_with_tax_euro95",
    "RO_price_with_tax_diesel",
]


def _xlsx(rows: list[list], header: list[str] = HEADER, sheet: str = "Prices with taxes") -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = sheet
    ws.append(header)
    ws.append([None] * len(header))
    ws.append(["Date", None, "1000 l", "1000 l", None, None, "1000 l", "1000 l"])
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_parse_keeps_exact_cents_and_sorts_old_first():
    content = _xlsx(
        [
            [
                datetime(2026, 12, 7),
                "EU_",
                1754.2260282,
                1948.07446,
                "RO_",
                0.18694733,
                1672.16541,
                1912.2487,
            ],
            [datetime(2026, 11, 30), "EU_", 1745.397, 1954.872, "RO_", 0.1871082, 1674.1889, None],
        ]
    )
    rows = carburanti.parse(content)
    assert rows[0][0] == "2026-11-30"
    assert rows[1] == ["2026-12-07", "1672.17", "1912.25", "0.1869473", "1754.23", "1948.07"]
    assert rows[0][2] is None  # celulă goală: lipsă, nu zero


def test_missing_column_or_sheet_is_an_error():
    with pytest.raises(carburanti.CarburantiError, match="coloane lipsă"):
        carburanti.parse(_xlsx([], header=HEADER[:4]))
    with pytest.raises(carburanti.CarburantiError, match="foaia"):
        carburanti.parse(_xlsx([], sheet="Altă foaie"))


def test_duplicate_week_is_an_error():
    r = [datetime(2026, 12, 7), "EU_", 1, 1, "RO_", 0.2, 1, 1]
    with pytest.raises(carburanti.CarburantiError, match="două ori"):
        carburanti.parse(_xlsx([r, r]))


def test_history_url_from_page():
    html = (
        '<a href="/document/download/abc_en?filename='
        'Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx">x</a>'
    )
    assert carburanti.history_url(html).startswith(
        "https://energy.ec.europa.eu/document/download/abc_en"
    )
    with pytest.raises(carburanti.CarburantiError):
        carburanti.history_url("<html></html>")
