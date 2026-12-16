"""Lista entităților publice (Ministerul Finanțelor, portalul Transparență bugetară).

Fișierul se descarcă liber din secțiunea „Alte rapoarte”; numele lui conține data
actualizării, deci adresa se descoperă din pagină la fiecare rulare.
"""

from __future__ import annotations

import html as htmllib
import io
import re
from dataclasses import asdict, dataclass
from urllib.parse import urljoin

SOURCE_ID = "mf-lista-entitati-publice"
PAGE_URL = (
    "https://extranet.anaf.mfinante.gov.ro/anaf/extranet/EXECUTIEBUGETARA"
    "?uri=nm:oid:Z6_G8H019S0J8Q440AB5K8CJN1006"
)
LINK_RE = re.compile(r'href="([^"]*Lista_EP_portal_(\d{2})(\d{2})(\d{4})\.xlsx[^"]*)"', re.I)
CUI_RE = re.compile(r"^\d{2,10}$")

EXPECTED_HEADER = (
    "judet",
    "cif entitate publica",
    "cif in scop tva",
    "denumire entitate publica",
    "denumire uat",
    "adresa",
    "cif opc (1)",
    "denumire opc (1)",
    "cif opc (2)",
    "denumire opc (2)",
)


class EntitatiFormatError(ValueError):
    pass


@dataclass(frozen=True)
class Entity:
    cui: str
    name: str
    county: str
    uat: str | None
    address: str | None
    vat_cui: str | None
    parent_cui: str | None  # ordonatorul principal de credite (1)
    parent_name: str | None
    parent2_cui: str | None
    parent2_name: str | None


def find_file(html: str, base: str = PAGE_URL) -> tuple[str, str]:
    """Adresa fișierului și data actualizării (AAAA-LL-ZZ)."""
    best = None
    for m in LINK_RE.finditer(html):
        d, mth, y = m.group(2), m.group(3), m.group(4)
        iso = f"{y}-{mth}-{d}"
        if best is None or iso > best[1]:
            best = (urljoin(base, htmllib.unescape(m.group(1))), iso)
    if best is None:
        raise EntitatiFormatError("nu am găsit linkul Lista_EP_portal_*.xlsx")
    return best


def _clean(v: object) -> str | None:
    if v is None:
        return None
    s = re.sub(r"\s+", " ", str(v)).strip()
    return s or None


def _cui(v: object, *, required: bool) -> str | None:
    s = _clean(v)
    if s is None:
        if required:
            raise EntitatiFormatError("CUI lipsă")
        return None
    s = s.upper().removeprefix("RO").strip()
    if s.endswith(".0"):  # Excel a transformat codul în număr
        s = s[:-2]
    if not CUI_RE.match(s):
        raise EntitatiFormatError(f"CUI invalid: {v!r}")
    return s


def parse(content: bytes) -> list[Entity]:
    import openpyxl

    ws = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True).worksheets[0]
    rows = ws.iter_rows(values_only=True)
    header = tuple((_clean(h) or "").lower() for h in next(rows))
    if header[: len(EXPECTED_HEADER)] != EXPECTED_HEADER:
        raise EntitatiFormatError(f"antet neașteptat: {header}")
    out: list[Entity] = []
    seen: set[str] = set()
    for r in rows:
        if all(v in (None, "") for v in r):
            continue
        cui = _cui(r[1], required=True)
        assert cui is not None
        if cui in seen:
            raise EntitatiFormatError(f"CUI duplicat: {cui}")
        seen.add(cui)
        name = _clean(r[3])
        county = _clean(r[0])
        if not name or not county:
            raise EntitatiFormatError(f"rând incomplet pentru CUI {cui}")
        out.append(
            Entity(
                cui=cui,
                name=name,
                county=county,
                uat=_clean(r[4]),
                address=_clean(r[5]),
                vat_cui=_cui(r[2], required=False),
                parent_cui=_cui(r[6], required=False),
                parent_name=_clean(r[7]),
                parent2_cui=_cui(r[8], required=False),
                parent2_name=_clean(r[9]),
            )
        )
    if not out:
        raise EntitatiFormatError("lista este goală")
    return out


def check(entities: list[Entity]) -> list[str]:
    """Semnale: ordonatori principali care nu apar ei înșiși în listă."""
    cuis = {e.cui for e in entities}
    missing = sorted({e.parent_cui for e in entities if e.parent_cui and e.parent_cui not in cuis})
    return (
        [f"{len(missing)} ordonatori principali lipsesc din listă (ex. {missing[:5]})"]
        if missing
        else []
    )


def web_snapshot(entities: list[Entity], meta: dict) -> dict:
    cols = ["cui", "name", "county", "uat", "parent_cui", "parent_name"]
    return {
        "sourceId": SOURCE_ID,
        **meta,
        "columns": cols,
        "rows": [[asdict(e)[c] for c in cols] for e in sorted(entities, key=lambda e: e.cui)],
    }
