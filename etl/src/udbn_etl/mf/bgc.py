"""Execuția bugetului general consolidat (BGC), Ministerul Finanțelor.

Fișiere lunare Excel, cumulate de la 1 ianuarie: ...buletin/executii/bgcDDMMYYYY.xlsx.
Valorile sunt în milioane lei, în bani (cash), pe componente ale bugetului general.

Excel stochează numerele ca virgulă mobilă binară; le convertim în Decimal
rotunjit la 6 zecimale (1 leu, în milioane lei), mai fin decât precizia sursei.
"""

from __future__ import annotations

import io
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from urllib.parse import urljoin

SOURCE_ID = "mf-executie-bgc"
LISTING_URL = "https://mfinante.gov.ro/domenii/bugetul-de-stat/informatii-executie-bugetara"
FILE_RE = re.compile(
    r"/static/10/Mfp/buletin/executii/(Anexa2_)?bgc(\d{2})(\d{2})(\d{4})\.xlsx", re.I
)
PERIOD_RE = re.compile(r"(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})\.(\d{4})")
QUANT = Decimal("0.000001")
GDP_YEAR_RE = re.compile(r"^\s*PIB\s+(\d{4})\s*$", re.I)
GDP_UNIT_RE = re.compile(r"^[\s-]*milioane\s+lei[\s-]*$", re.I)

# Coloane cunoscute: cheie stabilă ← cuvinte din antet (fără diacritice, litere mici).
KNOWN_COLUMNS: list[tuple[str, tuple[str, ...]]] = [
    ("bgc_pib", ("% din pib",)),
    ("bgc_sume", ("buget general", "sume")),
    ("operatiuni_financiare", ("opera", "finan", "ciare")),
    ("total_consolidat_brut", ("total", "buget", "general", "consolidat")),
    ("transferuri", ("transferuri", "intre", "bugete")),
    ("exim", ("exim",)),
    ("cnair", ("companiei",)),
    ("trezorerie", ("trezoreriei",)),
    ("fen", ("fonduri", "externe", "neram")),
    ("venituri_proprii", ("institutiilor", "publice")),
    ("credite_externe", ("credite", "externe")),
    ("fnuass", ("fondul", "national", "sanatate")),
    ("somaj", ("somaj",)),
    ("bass", ("asig", "sociale", "de stat")),
    ("bugete_locale", ("centralizat", "unitatilor")),
    ("bugetul_de_stat", ("bugetul", "de", "stat")),
    ("total_brut", ("total",)),
]


class BgcFormatError(ValueError):
    pass


def ascii_fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text).strip().lower()


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", ascii_fold(text)).strip("_")


def list_files(html: str, base: str = LISTING_URL) -> list[tuple[date, str]]:
    """Fișierele lunare bgcDDMMYYYY.xlsx din pagina MF.

    Pentru lunile fără fișierul principal (de regulă ianuarie) folosim sinteza
    Anexa2_bgc..., care are aceeași structură.
    """
    main: dict[date, str] = {}
    annex: dict[date, str] = {}
    for m in FILE_RE.finditer(html):
        is_annex = m.group(1) is not None
        d, mth, y = (int(x) for x in m.groups()[1:])
        (annex if is_annex else main)[date(y, mth, d)] = urljoin(base, m.group(0))
    return sorted({**annex, **main}.items())


def to_decimal(v: object) -> Decimal | None:
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    if isinstance(v, bool):
        raise BgcFormatError(f"valoare neașteptată: {v!r}")
    if isinstance(v, (int, float)):
        return Decimal(repr(v)).quantize(QUANT)
    s = str(v).strip().replace(" ", "")
    if re.fullmatch(r"-?\d+(\.\d+)?", s):
        return Decimal(s).quantize(QUANT)
    if re.fullmatch(r"-?\d{1,3}(\.\d{3})*(,\d+)?|-?\d+,\d+", s):
        return Decimal(s.replace(".", "").replace(",", ".")).quantize(QUANT)
    raise BgcFormatError(f"nu e număr: {v!r}")


def _column_key(label: str) -> str:
    folded = ascii_fold(label)
    for key, words in KNOWN_COLUMNS:
        if all(w in folded for w in words):
            return key
    return "col_" + slug(label)


@dataclass
class BgcLine:
    section: str  # venituri | cheltuieli | sold
    order: int
    label: str
    key: str
    values: dict[str, Decimal | None] = field(default_factory=dict)


@dataclass
class BgcTable:
    period_start: date
    period_end: date
    columns: dict[str, str]  # cheie → eticheta din antet
    lines: list[BgcLine]
    gdp_year: int | None = None
    gdp_mil_lei: Decimal | None = None  # PIB folosit de MF pentru coloana „% din PIB"

    def get(self, key: str, column: str = "bgc_sume") -> Decimal | None:
        for line in self.lines:
            if line.key == key:
                return line.values.get(column)
        raise KeyError(key)


def parse(content: bytes) -> BgcTable:
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True, read_only=True)
    ws = wb.worksheets[0]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]

    period = None
    for r in rows[:15]:
        for v in r:
            if isinstance(v, str) and (m := PERIOD_RE.search(v)):
                sd, sm, ed, em, y = (int(x) for x in m.groups())
                period = (date(y, sm, sd), date(y, em, ed))
                break
        if period:
            break
    if not period:
        raise BgcFormatError("nu am găsit perioada („Realizari 01.01 - ...”)")

    label_col = None
    first = None
    for i, r in enumerate(rows):
        for j, v in enumerate(r):
            if isinstance(v, str) and ascii_fold(v) == "venituri totale":
                label_col, first = j, i
                break
        if first is not None:
            break
    if first is None or label_col is None:
        raise BgcFormatError("nu am găsit rândul VENITURI TOTALE")

    # Antetul: rândurile nevide dintre titlu și primul rând de date.
    width = max(len(r) for r in rows)
    header_rows = [
        r for r in rows[max(0, first - 12) : first] if any(v not in (None, "") for v in r)
    ]
    gdp_year: int | None = None
    gdp_value: Decimal | None = None

    def header_part(v: object) -> str | None:
        nonlocal gdp_year, gdp_value
        if v in (None, ""):
            return None
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            # Singurul număr din antet este PIB-ul folosit pentru „% din PIB”.
            gdp_value = to_decimal(v)
            return None
        text = str(v).strip()
        if m := GDP_YEAR_RE.match(text):
            gdp_year = int(m.group(1))
            return None
        if GDP_UNIT_RE.match(text):
            return None
        return text

    columns: dict[str, str] = {}
    col_index: dict[int, str] = {}
    for j in range(label_col + 1, width):
        parts = [p for r in header_rows if j < len(r) and (p := header_part(r[j])) is not None]
        label = re.sub(r"\s+", " ", " ".join(parts)).strip()
        label = re.sub(r"-\s+", "", label)  # cuvinte despărțite în antet: „Opera- tiuni”
        if not label:
            continue
        key = _column_key(label)
        if key in columns:
            key = f"{key}_{j}"
        columns[key] = label
        col_index[j] = key
    if "bgc_sume" not in columns:
        raise BgcFormatError(f"lipsește coloana „Buget general consolidat - Sume”: {columns}")

    lines: list[BgcLine] = []
    section = "venituri"
    seen: dict[str, int] = {}
    for r in rows[first:]:
        raw = r[label_col] if label_col < len(r) else None
        if not isinstance(raw, str) or not raw.strip():
            continue
        label = re.sub(r"\s+", " ", raw).strip()
        folded = ascii_fold(label)
        if folded.startswith("cheltuieli totale"):
            section = "cheltuieli"
        if folded.startswith("excedent"):
            section = "sold"
        base = f"{section}.{slug(label)[:80]}"
        seen[base] = seen.get(base, 0) + 1
        key = base if seen[base] == 1 else f"{base}_{seen[base]}"
        values = {k: to_decimal(r[j] if j < len(r) else None) for j, k in col_index.items()}
        lines.append(BgcLine(section, len(lines), label, key, values))
        if section == "sold":
            break
    if not any(line.section == "sold" for line in lines):
        raise BgcFormatError("lipsește rândul EXCEDENT/DEFICIT")
    return BgcTable(period[0], period[1], columns, lines, gdp_year, gdp_value)


def check(table: BgcTable, tolerance: Decimal = Decimal("1")) -> list[str]:
    """Verificări de consistență (semnale de calitate, în milioane lei)."""
    problems: list[str] = []
    venituri = table.get("venituri.venituri_totale")
    cheltuieli = table.get("cheltuieli.cheltuieli_totale")
    sold = next(line for line in table.lines if line.section == "sold").values.get("bgc_sume")
    if None not in (venituri, cheltuieli, sold):
        assert venituri is not None and cheltuieli is not None and sold is not None
        diff = abs((venituri - cheltuieli) - sold)
        if diff > tolerance:
            problems.append(f"venituri - cheltuieli diferă de sold cu {diff} mil. lei")
    if table.gdp_mil_lei:
        for key in ("venituri.venituri_totale", "cheltuieli.cheltuieli_totale"):
            line = next(x for x in table.lines if x.key == key)
            v, pct = line.values.get("bgc_sume"), line.values.get("bgc_pib")
            if v is not None and pct is not None:
                computed = v / table.gdp_mil_lei * 100
                if abs(computed - pct) > Decimal("0.01"):
                    problems.append(f"{key}: % din PIB {pct} ≠ calculat {computed:.4f}")
    return problems


WEB_PERIOD_KEYS_SECTIONS = ("venituri", "cheltuieli", "sold")


def web_snapshot(tables: list[tuple[BgcTable, dict]]) -> dict:
    """Instantaneu compact: pentru fiecare lună, toate rândurile (coloana BGC consolidat)."""
    periods = []
    for table, receipt in sorted(tables, key=lambda t: t[0].period_end):
        periods.append(
            {
                "end": table.period_end.isoformat(),
                "gdp": None
                if table.gdp_mil_lei is None
                else format(table.gdp_mil_lei.normalize(), "f"),
                "gdpYear": table.gdp_year,
                "url": receipt.get("url"),
                "sha256": receipt.get("sha256"),
                "fetchedAt": receipt.get("fetched_at"),
                "lines": [
                    [
                        line.key,
                        line.label,
                        None if (v := line.values.get("bgc_sume")) is None else str(v),
                        None if (p := line.values.get("bgc_pib")) is None else str(p),
                    ]
                    for line in table.lines
                ],
            }
        )
    return {"sourceId": SOURCE_ID, "unit": "milioane lei", "periods": periods}
