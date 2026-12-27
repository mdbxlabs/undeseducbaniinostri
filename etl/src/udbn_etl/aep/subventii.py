"""Subvențiile de la bugetul de stat virate lunar partidelor (Autoritatea Electorală Permanentă).

AEP publică pentru fiecare lună un comunicat cu un tabel: partid, suma virată, data, observații
și un total. Un comunicat al cărui total nu iese este respins.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from html.parser import HTMLParser

SOURCE_ID = "aep-subventii"
BASE = "https://www.roaep.ro/prezentare"
PAGE = f"{BASE}/?s=subven%C8%9Biile+acordate+partidelor"
FIRST_YEAR = 2026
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


def search_url(page: int) -> str:
    return PAGE if page == 1 else f"{BASE}/page/{page}/?s=subven%C8%9Biile+acordate+partidelor"


def releases(page: bytes) -> dict[str, str]:
    """Luna („2030-09”) → adresa comunicatului, din pagina de căutare."""
    found = re.findall(
        rf'href="({re.escape(BASE)}/[^"]*subventi[^"]*-in-luna-([a-z]+)-(\d{{4}})/)"',
        page.decode("utf-8", "replace"),
    )
    return {
        f"{year}-{_MONTHS.index(month) + 1:02d}": url
        for url, month, year in found
        if month in _MONTHS and int(year) >= FIRST_YEAR
    }


class _Table(HTMLParser):
    """Rândurile primului tabel din pagină."""

    def __init__(self) -> None:
        super().__init__()
        self.rows: list[list[str]] = []
        self._depth = 0
        self._done = False
        self._cell: list[str] | None = None

    def handle_starttag(self, tag, attrs):
        if self._done:
            return
        if tag == "table":
            self._depth += 1
        elif self._depth and tag == "tr":
            self.rows.append([])
        elif self._depth and tag in ("td", "th") and self.rows:
            self._cell = []

    def handle_endtag(self, tag):
        if tag == "table" and self._depth:
            self._depth -= 1
            self._done = self._depth == 0
        elif tag in ("td", "th") and self._cell is not None:
            self.rows[-1].append(" ".join("".join(self._cell).split()))
            self._cell = None

    def handle_data(self, data):
        if self._cell is not None:
            self._cell.append(data)


def _amount(text: str) -> Decimal:
    clean = text.replace(" ", "").replace(".", "").replace(",", ".")
    try:
        return Decimal(clean)
    except InvalidOperation as exc:
        raise ValueError(f"sumă necitibilă: „{text}”") from exc


@dataclass(frozen=True)
class Payment:
    party: str
    amount: Decimal
    paid_on: str


def parse(page: bytes) -> list[Payment]:
    table = _Table()
    table.feed(page.decode("utf-8", "replace"))
    payments: list[Payment] = []
    total: Decimal | None = None
    for row in table.rows:
        if row and row[0].rstrip(".").isdigit() and len(row) >= 4:
            day, month, year = row[3].split(".")[:3]
            paid = date(int(year), int(month), int(day)).isoformat()
            payments.append(Payment(row[1], _amount(row[2]), paid))
        elif any("TOTAL" in c.upper() for c in row):
            total = _amount([c for c in row if re.search(r"\d", c)][-1])
    if not payments or total is None:
        raise ValueError("tabel fără plăți sau fără total")
    if sum(p.amount for p in payments) != total:
        raise ValueError(f"suma rândurilor diferă de totalul {total}")
    return payments


def web_snapshot(months: dict[str, tuple[str, list[Payment]]], meta: dict) -> dict:
    parties: dict[str, Decimal] = {}
    for _, payments in months.values():
        for p in payments:
            parties[p.party] = parties.get(p.party, Decimal(0)) + p.amount
    return {
        "sourceId": SOURCE_ID,
        "url": PAGE,
        **meta,
        "total": f"{sum(parties.values(), Decimal(0)):.2f}",
        "parties": [
            {"name": name, "amount": f"{amount:.2f}"}
            for name, amount in sorted(parties.items(), key=lambda x: (-x[1], x[0]))
        ],
        "months": [
            {
                "month": month,
                "url": url,
                "total": f"{sum(p.amount for p in payments):.2f}",
                "payments": [
                    {"party": p.party, "amount": f"{p.amount:.2f}", "paidOn": p.paid_on}
                    for p in payments
                ],
            }
            for month, (url, payments) in sorted(months.items())
        ],
    }
