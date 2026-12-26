"""Plățile PNRR ale Ministerului Dezvoltării către primării și consilii județene (data.gov.ro).

Fiecare fișier zilnic are o foaie cu data plății, cu rândurile Nr. crt., Beneficiar, Suma,
Explicații, Componenta, Data și totaluri (general sau pe componente, uneori fără etichetă).
Un fișier al cărui total nu iese este respins; unul fără total se acceptă și se numără separat.
Fișierele conțin și foi vechi (2014), ignorate.

Beneficiarul e scris doar cu numele („CL Poian”), fără județ: plata se leagă de o localitate
numai când numele e unic în toată țara. Restul se numără separat, nu se ghicește.
"""

from __future__ import annotations

import io
import json
import re
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from urllib.parse import quote

SOURCE_ID = "mdlpa-plati-pnrr"
RECENTE = 5


def build_url() -> str:
    q = quote("PNRR plati")
    return (
        "https://data.gov.ro/api/3/action/package_search"
        f"?rows=200&q={q}&fq=organization:mdrap&sort=metadata_modified+desc"
    )


def resurse(catalog: bytes) -> list[str]:
    """Adresele fișierelor Excel din seturile de plăți PNRR, cele mai noi seturi întâi."""
    out: list[str] = []
    for p in json.loads(catalog)["result"]["results"]:
        nume = p["name"].lower()
        if "plati" not in nume or not ("pnrr" in nume or "pnnr" in nume or "redresare" in nume):
            continue
        for r in p["resources"]:
            url = r["url"]
            if url.lower().endswith((".xls", ".xlsx")) and url not in out:
                out.append(url)
    return out


def foi(content: bytes) -> list[list[list]]:
    """Toate foile unui fișier .xls sau .xlsx, ca liste de rânduri."""
    if content[:2] == b"PK":
        import openpyxl

        wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        return [[list(r) for r in s.iter_rows(values_only=True)] for s in wb.worksheets]
    import xlrd

    wb = xlrd.open_workbook(file_contents=content)
    out = []
    for s in wb.sheets():
        rows = []
        for i in range(s.nrows):
            rows.append(
                [
                    xlrd.xldate_as_datetime(c.value, wb.datemode)
                    if c.ctype == xlrd.XL_CELL_DATE
                    else c.value
                    for c in s.row(i)
                ]
            )
        out.append(rows)
    return out


@dataclass(frozen=True)
class Plata:
    data: date
    beneficiar: str
    suma: Decimal
    componenta: str


def _bani(v: object) -> Decimal | None:
    if isinstance(v, bool) or v is None:
        return None
    text = str(v).replace(",", "").strip()
    try:
        return Decimal(text).quantize(Decimal("0.01"))
    except InvalidOperation:
        return None


def _data(v: object) -> date | None:
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, str):
        m = re.fullmatch(r"(\d{1,2})[./](\d{1,2})[./](\d{4})", v.strip())
        if m:
            return date(int(m[3]), int(m[2]), int(m[1]))
    return None


def plati(sheets: list[list[list]]) -> tuple[list[Plata], bool]:
    """Plățile PNRR dintr-un fișier și dacă au putut fi controlate cu un total.

    `ValueError` dacă foaia lipsește sau totalul scris în fișier nu iese.
    """
    for rows in sheets:
        antet = next(
            (
                i
                for i, r in enumerate(rows)
                if {"Beneficiar", "Componenta"} <= {str(c).strip() for c in r}
            ),
            None,
        )
        if antet is None:
            continue
        col = {str(c).strip(): i for i, c in enumerate(rows[antet])}
        out: list[Plata] = []
        total: Decimal | None = None
        pe_componente: list[Decimal] = []
        for r in rows[antet + 1 :]:
            nr = str(r[0]).strip().removesuffix(".0")
            if not nr.isdigit():
                # Rând de total: „TOTAL:”, „Total C10:” sau doar suma, fără etichetă.
                valoare = _bani(r[col["Suma"]])
                if valoare is None:
                    continue
                eticheta = " ".join(str(c) for c in r).upper()
                if re.search(r"TOTAL\s+C\s*\d", eticheta):
                    pe_componente.append(valoare)
                else:
                    total = valoare
                continue
            suma, zi = _bani(r[col["Suma"]]), _data(r[col["Data"]])
            if suma is None or zi is None:
                raise ValueError(f"rândul {nr}: sumă sau dată necitită")
            out.append(
                Plata(
                    zi, str(r[col["Beneficiar"]]).strip(), suma, str(r[col["Componenta"]]).strip()
                )
            )
        if total is None and pe_componente:
            total = sum(pe_componente, Decimal(0))
        if total is None:
            if not out:
                raise ValueError("nicio plată și niciun total")
            return out, False
        suma_randuri = sum((p.suma for p in out), Decimal(0))
        if abs(suma_randuri - total) > Decimal("0.05"):
            raise ValueError(f"suma rândurilor {suma_randuri} ≠ total {total}")
        return out, True
    raise ValueError("nicio foaie cu plăți PNRR")


def _cheie(nume: str) -> str:
    text = unicodedata.normalize("NFKD", nume)
    text = "".join(c for c in text if not unicodedata.combining(c)).upper()
    text = re.sub(r"[-\u2013.]", " ", text).replace("SECTORUL", "SECTOR")
    return " ".join(text.split())


_LOCAL = re.compile(r"^(CL|PRIMARIA|MUNICIPIUL|ORASUL|ORAS|COMUNA|MUN|UAT)\s+")


def legaturi(entities: list[dict]):
    """Funcția beneficiar → id-ul localității, numai pentru nume fără omonime."""
    local: dict[str, list[str]] = {}
    judet: dict[str, str] = {}
    for e in entities:
        if e["kind"] == "judet":
            judet[_cheie(e["county"])] = e["id"]
        else:
            local.setdefault(_cheie(e["name"]), []).append(e["id"])

    def leaga(beneficiar: str) -> str | None:
        text = _cheie(beneficiar)
        if text.startswith("CJ "):
            return judet.get(text[3:])
        if not _LOCAL.match(text):
            return None
        while _LOCAL.match(text):
            text = _LOCAL.sub("", text)
        ids = local.get(text, [])
        return ids[0] if len(ids) == 1 else None

    return leaga


def web_snapshot(fisiere: list[list[Plata]], entities: list[dict], meta: dict) -> dict:
    """`fisiere` vine din cele mai noi seturi întâi: o zi deja văzută nu se mai adună."""
    zile: set[date] = set()
    toate: list[Plata] = []
    for plati_fisier in fisiere:
        noi = {p.data for p in plati_fisier} - zile
        toate.extend(p for p in plati_fisier if p.data in noi)
        zile |= noi
    if not toate:
        raise ValueError("nicio plată citită")
    leaga = legaturi(entities)
    pe_id: dict[str, list[Plata]] = {}
    nelegate = Decimal(0)
    n_nelegate = 0
    for p in toate:
        uat = leaga(p.beneficiar)
        if uat is None:
            nelegate += p.suma
            n_nelegate += 1
        else:
            pe_id.setdefault(uat, []).append(p)

    def rezumat(lista: list[Plata]) -> dict:
        lista = sorted(lista, key=lambda p: (p.data, p.suma), reverse=True)
        return {
            "total": str(sum((p.suma for p in lista), Decimal(0))),
            "count": len(lista),
            "recent": [
                {
                    "key": f"{p.data.isoformat()}|{p.componenta}|{p.suma}",
                    "date": p.data.isoformat(),
                    "component": p.componenta,
                    "amount": str(p.suma),
                }
                for p in lista[:RECENTE]
            ],
        }

    return {
        "sourceId": SOURCE_ID,
        "unit": "lei",
        **meta,
        "from": min(zile).isoformat(),
        "to": max(zile).isoformat(),
        "days": len(zile),
        "total": str(sum((p.suma for p in toate), Decimal(0))),
        "unmatched": {"count": n_nelegate, "amount": str(nelegate)},
        "byEntity": {k: rezumat(v) for k, v in sorted(pe_id.items())},
    }
