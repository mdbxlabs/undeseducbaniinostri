"""Cheltuieli publice pe funcții (COFOG), Eurostat gov_10a_exp."""

from __future__ import annotations

import json
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

SOURCE_ID = "eurostat-cofog"
DATASET = "gov_10a_exp"
API_BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"

REQUIRED_DIMS = {"unit", "sector", "cofog99", "na_item", "geo", "time"}


@dataclass(frozen=True)
class CofogRow:
    geo: str
    year: int
    sector: str
    cofog: str
    na_item: str
    unit: str
    value: Decimal | None
    flag: str | None


# România, media UE și toate statele membre: cititorul alege cu cine compară.
DEFAULT_GEOS = (
    "RO",
    "EU27_2020",
    "AT",
    "BE",
    "BG",
    "CY",
    "CZ",
    "DE",
    "DK",
    "EE",
    "EL",
    "ES",
    "FI",
    "FR",
    "HR",
    "HU",
    "IE",
    "IT",
    "LT",
    "LU",
    "LV",
    "MT",
    "NL",
    "PL",
    "PT",
    "SE",
    "SI",
    "SK",
)


def build_url(
    geo: str | tuple[str, ...] = DEFAULT_GEOS,
    units: tuple[str, ...] = ("MIO_NAC", "PC_GDP", "PC_TOT"),
    sector: str = "S13",
    na_item: str = "TE",
) -> str:
    geos = (geo,) if isinstance(geo, str) else geo
    params: list[tuple[str, str]] = [("format", "JSON"), ("lang", "EN")]
    params += [("geo", g) for g in geos]
    params += [("unit", u) for u in units]
    params += [("sector", sector), ("na_item", na_item)]
    return f"{API_BASE}/{DATASET}?{urlencode(params)}"


def parse(content: bytes | str | dict[str, Any]) -> list[CofogRow]:
    doc = content if isinstance(content, dict) else json.loads(content)
    missing = REQUIRED_DIMS - set(doc.get("id", []))
    if missing:
        raise JsonStatError(f"lipsesc dimensiunile {sorted(missing)}")
    rows = []
    for obs in iter_observations(doc):
        rows.append(
            CofogRow(
                geo=obs["geo"],
                year=int(obs["time"]),
                sector=obs["sector"],
                cofog=obs["cofog99"],
                na_item=obs["na_item"],
                unit=obs["unit"],
                value=obs["value"],
                flag=obs["flag"],
            )
        )
    return rows


def check_consistency(rows: list[CofogRow], tolerance: Decimal = Decimal("0.5")) -> list[str]:
    """Totalul (TOTAL) trebuie să fie suma diviziunilor GF01..GF10, pe an și unitate.

    Întoarce lista de nepotriviri (un semnal de calitate, nu o eroare fatală):
    rotunjirile Eurostat produc mici diferențe, de aceea există toleranța.
    """
    problems: list[str] = []
    groups: dict[tuple[str, int, str], dict[str, Decimal | None]] = {}
    for r in rows:
        groups.setdefault((r.geo, r.year, r.unit), {})[r.cofog] = r.value
    divisions = [f"GF{n:02d}" for n in range(1, 11)]
    for (geo, year, unit), by_code in sorted(groups.items()):
        total = by_code.get("TOTAL")
        parts = [by_code.get(d) for d in divisions]
        if total is None or any(p is None for p in parts):
            continue  # nu comparăm ce lipsește
        diff = abs(total - sum(p for p in parts if p is not None))
        if diff > tolerance:
            problems.append(f"{geo} {year} {unit}: TOTAL diferă de suma diviziunilor cu {diff}")
    return problems


DIVISIONS = ("TOTAL", *(f"GF{n:02d}" for n in range(1, 11)))
WEB_UNITS = ("PC_GDP", "PC_TOT", "MIO_NAC")


def web_snapshot(full: dict) -> dict:
    """Instantaneul compact pentru site: doar diviziunile COFOG, ani cu cel puțin o valoare.

    Valorile rămân text (zecimal exact); `null` înseamnă lipsă, nu zero.
    """
    rows = [
        r
        for r in full["rows"]
        if r["cofog"] in DIVISIONS and r["unit"] in WEB_UNITS and r["sector"] == "S13"
    ]
    years_with_data = {r["year"] for r in rows if r["value"] is not None}
    rows = [r for r in rows if r["year"] in years_with_data]
    if not rows:
        raise JsonStatError("instantaneul ar fi gol: refuzăm să-l publicăm")
    receipt = full.get("receipt") or {}
    return {
        "sourceId": full["source_id"],
        "fetchedAt": receipt.get("fetched_at"),
        "sha256": receipt.get("sha256"),
        "url": receipt.get("url"),
        "license": receipt.get("license"),
        "signals": full.get("signals", []),
        "rows": [
            [r["geo"], r["year"], r["cofog"], r["unit"], r["value"], r["flag"]]
            for r in sorted(rows, key=lambda r: (r["geo"], r["year"], r["cofog"], r["unit"]))
        ],
        "columns": ["geo", "year", "cofog", "unit", "value", "flag"],
    }
