"""Populația după domiciliu pe UAT, cu cod SIRUTA (INS, republicată de DPFBL/MDLPA).

Folosită pentru calcule pe locuitor și ca registru SIRUTA ↔ UAT.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass

from .uat import county_name, fold

SOURCE_ID = "mdlpa-populatie-uat"
PAGE_URL = "https://dpfbl.mdlpa.ro/populatie_uat-uri.html"
FILE_RE = re.compile(r'href="([^"]*PDOM_SIRUTA(\d{4})\.xlsx)"', re.I)
YEAR_RE = re.compile(r"LA\s+1[-\s]+IANUARIE[-\s]+(\d{4})", re.I)


class PopulatieFormatError(ValueError):
    pass


@dataclass(frozen=True)
class Locality:
    siruta: str
    county: str
    name: str
    kind: str  # municipiu | oras | comuna | sector
    population: int


def base_name(name: str) -> str:
    """Numele UAT fără prefixul de tip, pentru potrivire între surse."""
    n = fold(name)
    n = re.sub(r"^(primaria|consiliul local)\s+", "", n)
    n = re.sub(r"^(municipiul|municipiului|orasul|orasului|oras|comuna|comunei)\s+", "", n)
    n = re.sub(r"\s+al municipiului bucuresti$", "", n)
    n = re.sub(r"^bucuresti\s+(?=sector)", "", n)
    n = re.sub(r"^sector(ul)?\s*", "sector ", n)
    return re.sub(r"[^a-z0-9]+", "", n)


def parse(content: bytes) -> tuple[int, list[Locality]]:
    import openpyxl

    ws = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True).worksheets[0]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    year = None
    for r in rows[:8]:
        for v in r:
            if isinstance(v, str) and (m := YEAR_RE.search(v)):
                year = int(m.group(1))
    if year is None:
        raise PopulatieFormatError("lipsește anul („LA 1-IANUARIE-2023”)")
    out: list[Locality] = []
    county = None
    zone = None
    seen: set[str] = set()
    started = False
    bucharest_total: int | None = None
    for r in rows:
        a = r[0] if r else None
        b = r[1] if len(r) > 1 else None
        total = r[2] if len(r) > 2 else None
        a_s = str(a).strip() if a is not None else ""
        if a_s == "TOTAL":
            started = True  # antetul s-a terminat
            continue
        if not started:
            continue
        if a_s in ("URBAN", "RURAL"):
            zone = a_s
            continue
        if not a_s and isinstance(b, str) and b.strip():
            county = county_name(b)
            # Bucureștiul nu are subsecțiuni URBAN/RURAL; populația totală e pe rândul județului
            zone = "URBAN" if county == "Bucuresti" else None
            if county == "Bucuresti" and isinstance(total, (int, float)):
                bucharest_total = int(total)
            continue
        if a_s.isdigit() and isinstance(b, str) and county and zone:
            if a_s in seen:
                raise PopulatieFormatError(f"SIRUTA duplicat: {a_s}")
            seen.add(a_s)
            name = re.sub(r"\s+", " ", b).strip()
            f = fold(name)
            if zone == "RURAL":
                kind = "comuna"
            elif f.startswith("municipiul"):
                kind = "municipiu"
            elif re.search(r"sector(ul)?\s*\d", f):
                kind = "sector"
            else:
                kind = "oras"
            try:
                pop = int(total)  # type: ignore[arg-type]
            except (TypeError, ValueError) as exc:
                raise PopulatieFormatError(f"populație invalidă pentru {a_s}: {total!r}") from exc
            out.append(Locality(a_s, county, name, kind, pop))
    if len(out) < 3000:
        raise PopulatieFormatError(f"prea puține UAT-uri: {len(out)}")
    if bucharest_total is not None:
        # Primăria Generală: populația întregului municipiu (rândul județului din sursă)
        out.append(Locality("", "Bucuresti", "MUNICIPIUL BUCURESTI", "municipiu", bucharest_total))
    return year, out
