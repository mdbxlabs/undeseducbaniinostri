"""Posturile ocupate în instituțiile publice (Ministerul Finanțelor), lunar.

Pagina oficială leagă câte un fișier .xls pe lună. Din fiecare se iau luna, totalul, administrația
centrală și cea locală; din luna cea mai nouă și lista instituțiilor finanțate integral din
bugetul de stat. Un fișier în care central + local nu dau totalul este respins.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

SOURCE_ID = "mf-posturi"
BASE = "https://mfinante.gov.ro"
PAGE = f"{BASE}/ro/domenii/bugetul-de-stat/numar-salariati-bugetari"
_MONTHS = [
    "ianuarie",
    "februarie",
    "martie",
    "aprilie",
    "mai",
    "iunie",
    "iulie",
    "august",
    "septembrie",
    "octombrie",
    "noiembrie",
    "decembrie",
]


def links(page: bytes) -> list[str]:
    """Adresele fișierelor lunare, în ordinea din pagină, fără dubluri."""
    found = re.findall(
        r'href="([^"]*postocupate[^"]*?\.xlsx?)[^"]*"', page.decode("utf-8", "replace")
    )
    out: list[str] = []
    for href in found:
        url = href if href.startswith("http") else BASE + href
        if url not in out:
            out.append(url)
    if not out:
        raise ValueError("pagina nu mai leagă fișiere lunare")
    return out


def _fold(text: str) -> str:
    norm = unicodedata.normalize("NFD", text)
    return " ".join("".join(c for c in norm if not unicodedata.combining(c)).lower().split())


def _number(value: object) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return int(value) if value == int(value) and value >= 0 else None


@dataclass(frozen=True)
class Month:
    month: str  # "2030-09"
    total: int
    central: int
    local: int
    institutions: list[tuple[str, int]]


def parse(rows: list[list]) -> Month:
    month = None
    lines: list[tuple[str, int]] = []
    for row in rows:
        texts = [c.strip() for c in row if isinstance(c, str) and c.strip()]
        if month is None:
            for t in texts:
                m = re.fullmatch(rf"({'|'.join(_MONTHS)}) (\d{{4}})", _fold(t))
                if m:
                    month = f"{m[2]}-{_MONTHS.index(m[1]) + 1:02d}"
        numbers = [n for n in (_number(c) for c in row) if n is not None]
        if texts and numbers:
            lines.append((" ".join(texts[0].split()), numbers[-1]))
    if month is None:
        raise ValueError("fișier fără lună")

    def find(prefix: str) -> int:
        for i, (label, _) in enumerate(lines):
            if _fold(label).startswith(prefix):
                return i
        raise ValueError(f"lipsește rândul „{prefix}”")

    total = lines[find("total posturi")][1]
    central = lines[find("i. administratie publica centrala")][1]
    local = lines[find("ii. administratie publica locala")][1]
    if central + local != total:
        raise ValueError(f"central {central} + local {local} ≠ total {total}")
    start = find("1. institutii finantate integral din bugetul de stat")
    end = find("2. institutii finantate integral din bugetele asigurarilor")
    institutions = [(label, n) for label, n in lines[start + 1 : end] if not label.startswith("-")]
    return Month(month, total, central, local, institutions)


def sheet_rows(content: bytes) -> list[list]:
    import xlrd

    sheet = xlrd.open_workbook(file_contents=content).sheet_by_index(0)
    return [sheet.row_values(i) for i in range(sheet.nrows)]


def web_snapshot(months: list[Month], meta: dict) -> dict:
    by_month = {m.month: m for m in months}
    if len(by_month) != len(months):
        raise ValueError("două fișiere pentru aceeași lună")
    ordered = [by_month[k] for k in sorted(by_month)]
    last = ordered[-1]
    return {
        "sourceId": SOURCE_ID,
        "url": PAGE,
        **meta,
        "months": [
            {"month": m.month, "total": m.total, "central": m.central, "local": m.local}
            for m in ordered
        ],
        "institutions": [
            {"name": name, "posts": n}
            for name, n in sorted(last.institutions, key=lambda x: (-x[1], x[0]))
        ],
    }
