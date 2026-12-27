"""Tabloul de bord privind justiția în UE (Comisia Europeană, date cantitative anuale).

Pagina oficială leagă o arhivă cu un fișier .xlsx, câte o foaie pe figură. Din fiecare figură
aleasă se iau toate țările și toți anii; „NA” rămâne lipsă.
"""

from __future__ import annotations

import io
import re
import zipfile
from decimal import ROUND_HALF_UP, Decimal

SOURCE_ID = "ue-justitie"
PAGE = (
    "https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/"
    "upholding-rule-law/eu-justice-scoreboard_en"
)
# indicator → prefixul foii
FIGURES = {
    "durata": "Fig(4)",
    "durata_civil": "Fig(5)",
    "durata_contencios": "Fig(7)",
    "solutionare": "Fig(9)",
    "restante": "Fig(12)",
    "judecatori": "Fig(36)",
}


def archive_url(page: bytes) -> str:
    """Arhiva de date a celei mai noi ediții."""
    found = re.findall(
        r'href="([^"]*filename=(\d{4})_EUJS_quantitative[^"]*)"', page.decode("utf-8", "replace")
    )
    if not found:
        raise ValueError("pagina nu mai leagă arhiva de date")
    href = max(found, key=lambda x: x[1])[0].replace("&amp;", "&")
    return href if href.startswith("http") else "https://commission.europa.eu" + href


def workbook(archive: bytes) -> bytes:
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        names = [n for n in z.namelist() if n.lower().endswith(".xlsx")]
        if len(names) != 1:
            raise ValueError(f"arhiva are {len(names)} fișiere .xlsx")
        return z.read(names[0])


def sheets(content: bytes) -> dict[str, list[list]]:
    import openpyxl

    book = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    return {s.title: [list(r) for r in s.iter_rows(values_only=True)] for s in book.worksheets}


def figure(table: list[list]) -> dict[str, dict[str, str]]:
    """Țară → an → valoare, din foaia unei figuri."""
    header = next((i for i, r in enumerate(table) if "CC" in r), None)
    if header is None:
        raise ValueError("foaie fără antet")
    cc = table[header].index("CC")
    years = {
        i: str(int(c))
        for i, c in enumerate(table[header])
        if isinstance(c, int | float | str) and re.fullmatch(r"20\d\d(\.0)?", str(c))
        for c in [float(c)]
    }
    out: dict[str, dict[str, str]] = {}
    for row in table[header + 1 :]:
        code = row[cc] if cc < len(row) else None
        if not isinstance(code, str) or not re.fullmatch(r"[A-Z]{2}", code):
            continue
        if code in out:  # sub tabel pot urma note cu aceleași coduri
            break
        out[code] = {
            year: str(Decimal(str(row[i])).quantize(Decimal("0.01"), ROUND_HALF_UP))
            for i, year in sorted(years.items(), key=lambda x: x[1])
            if i < len(row) and isinstance(row[i], int | float)
        }
    if "RO" not in out or len(out) < 20:
        raise ValueError(f"foaie incompletă: {len(out)} țări")
    return out


def web_snapshot(book: dict[str, list[list]], meta: dict) -> dict:
    out: dict = {"sourceId": SOURCE_ID, "url": PAGE, **meta, "indicators": {}}
    for key, prefix in FIGURES.items():
        name = next((n for n in book if n.startswith(prefix)), None)
        if name is None:
            raise ValueError(f"lipsește foaia {prefix}")
        out["indicators"][key] = figure(book[name])
    return out
