"""Prețurile carburanților la pompă din Buletinul petrolier săptămânal al Comisiei Europene
(Weekly Oil Bulletin), fișierul cu tot istoricul.

Foaia „Prices with taxes”: o linie pe săptămână, pentru fiecare țară prețul cu toate taxele în
euro la 1.000 de litri și cursul folosit (euro pentru o unitate de monedă națională). Păstrăm
România și media UE pentru benzină (Euro-super 95) și motorină.

Celulele Excel vin ca numere în virgulă mobilă; le transformăm imediat în zecimale exacte,
rotunjite la cent (pe 1.000 de litri). O celulă goală rămâne goală, nu zero.
"""

from __future__ import annotations

import io
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

import openpyxl

SOURCE_ID = "ue-buletin-petrolier"
PAGE_URL = "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en"
HISTORY_MARKER = "Weekly_Oil_Bulletin_Prices_History"
SHEET = "Prices with taxes"
GEOS = ("RO", "EU")
FIELDS = ("price_with_tax_euro95", "price_with_tax_diesel")
CENT = Decimal("0.01")


class CarburantiError(ValueError):
    pass


def history_url(page_html: str) -> str:
    """Adresa fișierului cu istoricul, din pagina buletinului (numele fișierului e stabil,
    identificatorul din adresă se schimbă la fiecare publicare)."""
    import re

    m = re.search(r'href="([^"]*' + HISTORY_MARKER + r'[^"]*\.xlsx)"', page_html)
    if not m:
        raise CarburantiError("pagina buletinului nu mai are legătura spre fișierul cu istoricul")
    href = m.group(1).replace("&amp;", "&")
    return href if href.startswith("http") else f"https://energy.ec.europa.eu{href}"


def _dec(v: object, q: Decimal | None = CENT) -> str | None:
    if v is None or v == "":
        return None
    try:
        d = Decimal(str(v))
    except InvalidOperation:
        return None
    if d <= 0:
        return None
    return format(d.quantize(q) if q else d, "f")


def parse(content: bytes) -> list[list[str | None]]:
    """[[data, benzină RO, motorină RO, curs RO, benzină UE, motorină UE], ...], cele mai
    vechi primele. Prețurile în euro la 1.000 de litri."""
    try:
        wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    except Exception as exc:  # fișier stricat sau alt format
        raise CarburantiError(f"fișierul nu se poate citi: {exc}") from exc
    if SHEET not in wb.sheetnames:
        raise CarburantiError(f"lipsește foaia „{SHEET}”")
    rows = wb[SHEET].iter_rows(values_only=True)
    header = [str(h).strip() if h is not None else "" for h in next(rows)]
    want = {f"{g}_{f}": None for g in GEOS for f in FIELDS} | {"RO_exchange_rate": None}
    for i, h in enumerate(header):
        if h in want and want[h] is None:
            want[h] = i
    missing = [k for k, v in want.items() if v is None]
    if missing:
        raise CarburantiError(f"coloane lipsă: {', '.join(missing)}")
    out: list[list[str | None]] = []
    for r in rows:
        when = r[0] if r else None
        if isinstance(when, datetime):
            when = when.date()
        if not isinstance(when, date):
            continue
        rec = [
            when.isoformat(),
            _dec(r[want["RO_price_with_tax_euro95"]]),
            _dec(r[want["RO_price_with_tax_diesel"]]),
            _dec(r[want["RO_exchange_rate"]], Decimal("0.0000001")),
            _dec(r[want["EU_price_with_tax_euro95"]]),
            _dec(r[want["EU_price_with_tax_diesel"]]),
        ]
        if any(v is not None for v in rec[1:]):
            out.append(rec)
    if not out:
        raise CarburantiError("nicio săptămână cu prețuri")
    out.sort(key=lambda x: x[0])
    dates = [x[0] for x in out]
    if len(set(dates)) != len(dates):
        raise CarburantiError("aceeași săptămână apare de două ori")
    return out


def web_snapshot(rows: list[list[str | None]], meta: dict) -> dict:
    return {
        "sourceId": SOURCE_ID,
        **meta,
        "unit": "EUR/1000 l",
        "rateUnit": "EUR pentru 1 RON",
        "columns": ["date", "roPetrol", "roDiesel", "roRate", "euPetrol", "euDiesel"],
        "rows": rows,
    }
