"""Rezultatele la bacalaureat și la evaluarea națională (Ministerul Educației, data.gov.ro).

Fișierele au un rând pe candidat (cod anonim). Se publică numai totaluri: pe țară, pe mediu
(urban, rural) și pe județ. Rândurile pe candidat nu se păstrează.

La bacalaureat (sesiunea din iunie): prezenți sunt toți în afară de „Absent”, reușiți sunt cei
cu „Promovat”. La evaluarea națională: se numără candidații care au medie; „cel puțin 5” și
media se calculează numai pentru ei.
"""

from __future__ import annotations

import io
import json
from collections.abc import Iterable, Iterator
from decimal import ROUND_HALF_UP, Decimal

SOURCE_ID = "mec-examene"
CATALOG = "https://data.gov.ro/api/3/action/package_show?id={}"
# (examen, an) → setul de date; fiecare an nou se adaugă aici.
SETS: tuple[tuple[str, str, str], ...] = (
    ("bac", "2025", "rezultate-bacalaureat-sesiunea-iunie-2025"),
    ("bac", "2026", "rezultate_bacalaureat_2026"),
    ("en", "2025", "rezultate_evaluare_2025"),
    ("en", "2026", "rezultate_evaluare_2026"),
)
# Codul de județ din SIIIR (primele două cifre ale codului de unitate).
COUNTIES = dict(
    zip(
        [f"{i:02d}" for i in range(1, 41)] + ["51", "52"],
        [
            "Alba",
            "Arad",
            "Arges",
            "Bacau",
            "Bihor",
            "Bistrita Nasaud",
            "Botosani",
            "Brasov",
            "Braila",
            "Buzau",
            "Caras Severin",
            "Cluj",
            "Constanta",
            "Covasna",
            "Dambovita",
            "Dolj",
            "Galati",
            "Gorj",
            "Harghita",
            "Hunedoara",
            "Ialomita",
            "Iasi",
            "Ilfov",
            "Maramures",
            "Mehedinti",
            "Mures",
            "Neamt",
            "Olt",
            "Prahova",
            "Satu Mare",
            "Salaj",
            "Sibiu",
            "Suceava",
            "Teleorman",
            "Timis",
            "Tulcea",
            "Vaslui",
            "Valcea",
            "Vrancea",
            "Bucuresti",
            "Calarasi",
            "Giurgiu",
        ],
        strict=True,
    )
)


def resource_url(catalog: bytes) -> str:
    for resource in json.loads(catalog)["result"]["resources"]:
        if resource["url"].lower().endswith(".xlsx"):
            return resource["url"]
    raise ValueError("setul nu mai are un fișier .xlsx")


def rows(content: bytes) -> Iterator[tuple]:
    import openpyxl

    book = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    return book.worksheets[0].iter_rows(values_only=True)


def _column(header: list[str], *names: str) -> int:
    for name in names:
        if name in header:
            return header.index(name)
    raise ValueError(f"lipsește coloana {names[0]}")


def _county(code: object) -> str:
    key = str(code).strip().zfill(10)[:2]
    if key not in COUNTIES:
        raise ValueError(f"cod de unitate necunoscut: {code}")
    return COUNTIES[key]


class _Tally:
    def __init__(self) -> None:
        self.groups: dict[tuple[str, str], list[Decimal]] = {}

    def add(self, residence: str, county: str, values: tuple[Decimal, ...]) -> None:
        for key in (("total", "RO"), ("residence", residence), ("counties", county)):
            current = self.groups.setdefault(key, [Decimal(0)] * len(values))
            for i, v in enumerate(values):
                current[i] += v


def _shape(tally: _Tally, make) -> dict:
    out: dict = {"total": {}, "residence": {}, "counties": {}}
    for (kind, name), values in sorted(tally.groups.items()):
        if kind == "total":
            out["total"] = make(values)
        else:
            out[kind][name] = make(values)
    return out


def bac(table: Iterable[tuple]) -> dict:
    it = iter(table)
    header = [str(c).strip() for c in next(it)]
    unit = _column(header, "Unitate (SIIIR)")
    status = _column(header, "STATUS")
    residence = _column(header, "Mediu candidat")
    tally = _Tally()
    for row in it:
        state = row[status]
        if state not in ("Promovat", "Nepromovat", "Absent", "Eliminat"):
            raise ValueError(f"status necunoscut: {state}")
        if state == "Absent":
            continue
        values = (Decimal(1), Decimal(state == "Promovat"))
        tally.add(str(row[residence]).upper(), _county(row[unit]), values)
    return _shape(tally, lambda v: {"present": int(v[0]), "passed": int(v[1])})


def evaluare(table: Iterable[tuple]) -> dict:
    it = iter(table)
    header = [str(c).strip() for c in next(it)]
    unit = _column(header, "COD SIIIR")
    mean = _column(header, "MEDIA")
    residence = _column(header, "MEDIU")
    tally = _Tally()
    for row in it:
        raw = str(row[mean] if row[mean] is not None else "").strip().replace(",", ".")
        if raw in ("", "-"):
            continue
        value = Decimal(raw)
        if not 1 <= value <= 10:
            raise ValueError(f"medie în afara scalei: {raw}")
        values = (Decimal(1), Decimal(value >= 5), value)
        tally.add(str(row[residence]).upper(), _county(row[unit]), values)

    def make(v: list[Decimal]) -> dict:
        average = (v[2] / v[0]).quantize(Decimal("0.01"), ROUND_HALF_UP)
        return {"candidates": int(v[0]), "atLeast5": int(v[1]), "average": str(average)}

    return _shape(tally, make)


def web_snapshot(results: dict[tuple[str, str], dict], meta: dict) -> dict:
    out: dict = {"sourceId": SOURCE_ID, **meta, "bac": {}, "en": {}}
    for (exam, year), data in sorted(results.items()):
        if not data["total"]:
            raise ValueError(f"{exam} {year}: niciun candidat")
        out[exam][year] = data
    return out
