"""Veniturile și cheltuielile bugetelor locale pe UAT (MDLPA, DPFBL — „Anexa 24”).

Un fișier Excel pe an, cu foi „Detaliere pe consiliu, municipii, orașe și comune”
pentru: venituri, cheltuieli pe titluri (natură economică), cheltuieli pe capitole
(funcții). Fiecare rând de UAT începe cu codul fiscal al primăriei: „4331031 - ORAS ZLATNA”,
același CUI ca în lista entităților publice a MF. Valorile sunt în lei.
"""

from __future__ import annotations

import io
import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass, field
from decimal import Decimal

SOURCE_ID = "mdlpa-bugete-locale-uat"
LISTING_URL = "https://dpfbl.mdlpa.ro/sit_ven_si_chelt_uat.html"
ROW_RE = re.compile(r"^\s*(\d{2,10})\s*-\s*(.+?)\s*$")
PERIOD_RE = re.compile(r"Perioada:\s*([A-Z]{3})-(\d{4})", re.I)
CENT = Decimal("0.01")

SECTIONS = {
    "a. consiliu judetean": "judet",
    "a. consiliul judetean": "judet",
    "b. total municipii": "municipii",
    "c. total orase": "orase",
    "d. total comune": "comune",
}


class UatFormatError(ValueError):
    pass


def fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text).strip().lower()


def county_name(raw: str) -> str:
    """Nume de județ comparabil între formate: „BISTRIŢA-NĂSĂUD” → „Bistrita Nasaud”."""
    n = re.sub(r"[\s-]+", " ", fold(raw)).strip()
    if n in ("municipiul bucuresti", "bucuresti", "mun.bucuresti", "mun bucuresti"):
        return "Bucuresti"
    return n.title()


def uat_type(name: str) -> str:
    n = fold(name)
    n = re.sub(r"^primaria (comunei|orasului|municipiului)", r"\1", n)
    n = (
        n.replace("comunei", "comuna")
        .replace("orasului", "oras")
        .replace("municipiului", "municipiul")
    )
    for prefix, kind in (
        ("municipiul", "municipiu"),
        ("oras", "oras"),
        ("comuna", "comuna"),
        ("sectorul", "sector"),
    ):
        if n.startswith(prefix):
            return kind
    return "necunoscut"


def to_lei(v: object) -> Decimal | None:
    if v is None:
        return None
    if isinstance(v, str):
        s = v.strip()
        if s in ("", "X", "x", "-"):
            return None  # „X” = nu se aplică acestui tip de UAT
        try:
            return Decimal(s.replace(" ", "")).quantize(CENT)
        except ArithmeticError as exc:
            raise UatFormatError(f"nu e număr: {v!r}") from exc
    if isinstance(v, bool):
        raise UatFormatError(f"valoare neașteptată: {v!r}")
    if isinstance(v, (int, float)):
        return Decimal(repr(v)).quantize(CENT)
    raise UatFormatError(f"valoare neașteptată: {v!r}")


@dataclass
class UatRow:
    county: str
    section: str  # judet | municipii | orase | comune
    cui: str | None  # formatul „pe foi” (2025+): CUI-ul primăriei
    name: str
    kind: str  # municipiu | oras | comuna | sector | judet
    values: dict[str, Decimal | None] = field(default_factory=dict)
    siruta: str | None = None  # formatul „pe județe” (până în 2024): codul SIRUTA


@dataclass
class Sheet:
    kind: str  # venituri | economic | functional
    columns: dict[str, str]  # cheie → etichetă
    rows: list[UatRow]
    totals: dict[tuple[str, str], dict[str, Decimal | None]]  # (județ, secțiune|total) → valori


@dataclass
class Workbook:
    year: int
    month: int
    sheets: dict[str, Sheet]
    layout: str = "pe-foi"  # pe-foi | pe-judete
    signals: list[str] = field(default_factory=list)  # observații despre fișierul sursă

    def records(self) -> list[UatRow]:
        """Un rând per UAT, cu chei „venituri.*”, „economic.*”, „functional.*”."""
        merged: dict[tuple[str, str | None, str | None, str], UatRow] = {}
        for kind, sheet in self.sheets.items():
            for r in sheet.rows:
                key = (r.county, r.cui, r.siruta, r.name)
                target = merged.setdefault(
                    key, UatRow(r.county, r.section, r.cui, r.name, r.kind, {}, r.siruta)
                )
                for k, v in r.values.items():
                    target.values[f"{kind}.{k}"] = v
        return list(merged.values())


MONTHS = {
    m: i
    for i, m in enumerate(
        ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"], 1
    )
}
MONTHS.update({"IAN": 1, "MAI": 5, "IUN": 6, "IUL": 7, "NOI": 11})


def _sheet_kind(header_text: str, codes: list[str]) -> str | None:
    h = fold(header_text)
    if "venituri totale" in h:
        return "venituri"
    if "cheltuieli totale" in h and "10" in codes:
        return "economic"
    if "cheltuieli totale" in h and "50.02" in codes:
        return "functional"
    return None


def _parse_sheet(rows: list[list[object]]) -> tuple[Sheet | None, tuple[int, int] | None]:
    period = None
    for r in rows[:12]:
        for v in r:
            if isinstance(v, str) and (m := PERIOD_RE.search(v)):
                period = (int(m.group(2)), MONTHS.get(m.group(1).upper(), 0))
    # doar foile „Detaliere” au rânduri care încep cu CUI
    if not any(isinstance(r[0], str) and ROW_RE.match(r[0]) for r in rows if r):
        return None, period

    head_idx = next(
        (
            i
            for i, r in enumerate(rows)
            if isinstance(r[0], str) and fold(r[0]).startswith("denumirea")
        ),
        None,
    )
    if head_idx is None:
        raise UatFormatError("lipsește antetul „DENUMIREA UNITATILOR...”")
    # rândul cu numerotarea coloanelor („A”, 1, 2...) încheie antetul
    num_idx = next(
        i
        for i in range(head_idx, head_idx + 8)
        if isinstance(rows[i][0], str) and rows[i][0].strip() == "A"
    )
    code_row = rows[num_idx - 1]
    width = max(len(r) for r in rows[head_idx : num_idx + 1])
    columns: dict[str, str] = {}
    col_index: dict[int, str] = {}
    for j in range(1, width):
        label = " ".join(
            str(rows[i][j]).strip()
            for i in range(head_idx, num_idx - 1)
            if j < len(rows[i]) and rows[i][j] not in (None, "")
        )
        label = (
            re.sub(r"\s+", " ", label).replace("Din care: ", "").replace("din care: ", "").strip()
        )
        code = str(code_row[j]).strip() if j < len(code_row) and code_row[j] is not None else ""
        if not label and not code:
            continue
        key = code or ("total" if j == 1 else re.sub(r"[^a-z0-9]+", "_", fold(label)).strip("_"))
        if key in columns:
            raise UatFormatError(f"coloană duplicată: {key}")
        columns[key] = label
        col_index[j] = key
    first_label = columns[col_index[1]] if 1 in col_index else ""
    kind = _sheet_kind(first_label, list(columns))
    if kind is None:
        raise UatFormatError(f"tip de foaie necunoscut: {first_label!r}")
    if col_index.get(1) != "total" and kind != "venituri":
        raise UatFormatError("prima coloană ar trebui să fie totalul")
    if kind == "venituri":
        col_index[1] = "total"
        columns["total"] = columns.pop(code_row[1].strip()) if code_row[1] else first_label

    # Primul județ apare deasupra antetului.
    county = None
    for r in rows[: num_idx + 1]:
        if r and isinstance(r[0], str) and fold(r[0]).startswith("judetul:"):
            county = county_name(r[0].split(":", 1)[1])
    section = None
    out: list[UatRow] = []
    totals: dict[tuple[str, str], dict[str, Decimal | None]] = {}
    for r in rows[num_idx + 1 :]:
        if not r or not isinstance(r[0], str) or not r[0].strip():
            continue
        label = r[0].strip()
        f = fold(label)

        def values_of(row: list[object] = r) -> dict[str, Decimal | None]:
            return {k: to_lei(row[j] if j < len(row) else None) for j, k in col_index.items()}

        if f.startswith("judetul:"):
            county = county_name(label.split(":", 1)[1])
            section = None
            continue
        if county is None:
            continue
        if f.startswith("total judet"):
            totals[(county, "total")] = values_of()
            continue
        if f in SECTIONS:
            section = SECTIONS[f]
            values = values_of()
            totals[(county, section)] = values
            if section == "judet":
                out.append(
                    UatRow(county, "judet", None, f"Consiliul Județean {county}", "judet", values)
                )
            continue
        if m := ROW_RE.match(label):
            if section is None:
                raise UatFormatError(f"rând de UAT în afara unei secțiuni: {label}")
            name = m.group(2)
            out.append(UatRow(county, section, m.group(1), name, uat_type(name), values_of()))
    return Sheet(kind, columns, out, totals), period


PERIOD_DATE_RE = re.compile(r"Perioada:\s*(\d{2})\.(\d{2})\.(\d{4})", re.I)
COUNTY_RE = re.compile(r"^jude[tţț]ul\s*:?\s*(.+)$", re.I)

# Codurile de clasificație bugetară așteptate și un cuvânt din eticheta fiecăruia.
# Șablonul se schimbă de la un an la altul (coloane adăugate sau scoase), iar codurile
# scrise în fișier sunt uneori greșite; de aceea identificăm blocurile după etichete,
# folosim codurile în interiorul blocului și verificăm fiecare cod față de etichetă.
LABEL_HINTS: dict[tuple[str, str], str] = {
    ("venituri", "49.90"): "proprii",
    ("venituri", "04.02.01"): "cote defalcate",
    ("venituri", "11.02.05"): "drumuri",
    ("venituri", "11.02.06"): "echilibr",
    ("venituri", "42.02"): "subventii",
    ("economic", "10"): "personal",
    ("economic", "20"): "bunuri",
    ("economic", "30"): "dobanzi",
    ("economic", "57"): "asistent",
    ("economic", "70"): "capital",
    ("functional", "50.02"): "servicii publice generale",
    ("functional", "65.02"): "nvatamant",
    ("functional", "66.02"): "sanatate",
    ("functional", "84.02"): "transport",
}
REQUIRED = [
    ("venituri", "total"),
    ("venituri", "49.90"),
    ("economic", "total"),
    ("economic", "10"),
    ("economic", "70"),
    ("functional", "65.02"),
]
CODE_RE = re.compile(r"^\d{2}(\.\d{2}){1,2}$")


def _code(raw: object) -> str:
    if raw is None:
        return ""
    if isinstance(raw, float) and raw.is_integer():
        raw = int(raw)
    return str(raw).strip()


def _layout_b_columns(
    header_rows: list[list[object]], code_row: list[object], num_row: list[object]
) -> tuple[dict[int, tuple[str, str]], list[str]]:
    """Formatul „pe județe”: blocuri după etichete, coduri în interiorul blocurilor."""
    width = max(len(r) for r in [*header_rows, code_row, num_row])
    cols: list[tuple[int, str, str]] = []
    for j in range(1, width):
        label = fold(" ".join(str(r[j]) for r in header_rows if j < len(r) and r[j] is not None))
        label = re.sub(r"\s+", " ", label).replace("d i n c a r e", "din care").strip()
        code = _code(code_row[j] if j < len(code_row) else None)
        if label or code:
            cols.append((j, code, label))

    def first(pred) -> int | None:
        return next((j for j, _, lab in cols if pred(lab)), None)

    j_rev = first(lambda lab: "venituri" in lab and "totale" in lab)
    j_exp = first(lambda lab: "cheltuieli" in lab and "totale" in lab)
    j_fun = first(lambda lab: "servicii publice generale" in lab)
    if None in (j_rev, j_exp, j_fun) or not (j_rev < j_exp < j_fun):  # type: ignore[operator]
        raise UatFormatError("nu am găsit blocurile venituri / cheltuieli / funcții")

    out: dict[int, tuple[str, str]] = {}
    notes: list[str] = []
    for j, code, label in cols:
        if j < j_rev:  # type: ignore[operator]
            continue
        if j == j_rev:
            out[j] = ("venituri", "total")
            continue
        if j == j_exp:
            out[j] = ("economic", "total")
            continue
        block = "venituri" if j < j_exp else "economic" if j < j_fun else "functional"  # type: ignore[operator]
        key = code
        if block == "venituri" and "venituri proprii" in label:
            if code != "49.90":
                notes.append(f"coloana „venituri proprii”: codul scris „{code}”, așteptat „49.90”")
            key = "49.90"
        elif "alte venituri" in label:
            key = "alte_venituri"
        elif block == "functional" and "alte cheltuieli" in label and not code:
            key = "alte"
        elif not CODE_RE.match(code) and not (block == "economic" and code.isdigit()):
            notes.append(f"coloana {j} ({label[:40]!r}): cod lipsă sau invalid „{code}”, ignorată")
            continue
        hint = LABEL_HINTS.get((block, key))
        if hint and hint not in label:
            raise UatFormatError(f"{block}.{key}: eticheta nu pare „{hint}”: {label[:60]!r}")
        if (block, key) in out.values():
            raise UatFormatError(f"cod duplicat în blocul {block}: {key}")
        out[j] = (block, key)
    missing = [f"{b}.{k}" for b, k in REQUIRED if (b, k) not in out.values()]
    if missing:
        raise UatFormatError(f"lipsesc coloanele: {missing}")
    return out, notes


def _parse_layout_b(wb: object) -> Workbook:
    sheets = {k: Sheet(k, {}, [], {}) for k in ("venituri", "economic", "functional")}
    signals: list[str] = []
    seen_siruta: set[str] = set()
    period = None
    for ws in wb.worksheets:  # type: ignore[attr-defined]
        if not str(ws.title).strip().isdigit() or not hasattr(ws, "iter_rows"):
            continue  # foile „total TARA”, „total COMUNE”, grafice
        rows = [list(r) for r in ws.iter_rows(values_only=True)]
        county = None
        for r in rows[:6]:
            for v in r:
                if isinstance(v, str) and (m := COUNTY_RE.match(v.strip())):
                    county = county_name(m.group(1))
                elif isinstance(v, str) and fold(v).strip() == "municipiul bucuresti":
                    county = "Bucuresti"
                if isinstance(v, str) and (m := PERIOD_DATE_RE.search(v)):
                    period = (int(m.group(3)), int(m.group(2)))
        if county is None:
            raise UatFormatError(f"foaia {ws.title}: lipsește județul")
        num_idx = next(
            (
                i
                for i, r in enumerate(rows[:30])
                if r and isinstance(r[0], str) and r[0].strip() == "A"
            ),
            None,
        )
        if num_idx is None:
            raise UatFormatError(f"foaia {ws.title}: lipsește rândul de numerotare")
        head_idx = next(
            i
            for i, r in enumerate(rows[:30])
            if r and isinstance(r[0], str) and fold(r[0]).startswith("denumirea")
        )
        cols, notes = _layout_b_columns(
            rows[head_idx : num_idx - 1], rows[num_idx - 1], rows[num_idx]
        )
        signals.extend(f"foaia {ws.title} ({county}): {n}" for n in notes)

        def split(
            r: list[object], cols: dict[int, tuple[str, str]] = cols
        ) -> dict[str, dict[str, Decimal | None]]:
            out: dict[str, dict[str, Decimal | None]] = {k: {} for k in sheets}
            for j, (kind, key) in cols.items():
                out[kind][key] = to_lei(r[j] if j < len(r) else None)
            out["functional"]["total"] = out["economic"]["total"]
            return out

        section = None
        for r in rows[num_idx + 1 :]:
            if not r:
                continue
            label = r[0].strip() if isinstance(r[0], str) else ""
            f = re.sub(r"\s+", " ", fold(label))
            if f.startswith("total judet"):
                for kind, vals in split(r).items():
                    sheets[kind].totals[(county, "total")] = vals
                continue
            if f in SECTIONS:
                section = SECTIONS[f]
                parts = split(r)
                for kind, vals in parts.items():
                    sheets[kind].totals[(county, section)] = vals
                    if section == "judet" and county != "Bucuresti":
                        sheets[kind].rows.append(
                            UatRow(
                                county, "judet", None, f"Consiliul Județean {county}", "judet", vals
                            )
                        )
                continue
            siruta = r[1] if len(r) > 1 else None
            name = r[2] if len(r) > 2 else None
            if siruta in (None, "") or not isinstance(name, str) or not name.strip():
                continue  # rânduri goale de completare
            if section is None:
                raise UatFormatError(f"foaia {ws.title}: UAT în afara unei secțiuni")
            sir = str(int(siruta)) if isinstance(siruta, (int, float)) else str(siruta).strip()
            if not sir.isdigit():
                raise UatFormatError(f"SIRUTA invalid: {siruta!r}")
            parts = split(r)
            if all(v in (None, Decimal(0)) for vals in parts.values() for v in vals.values()):
                # rânduri rămase din șablon, cu toate valorile zero
                signals.append(
                    f"foaia {ws.title} ({county}): rând gol ignorat: {sir} {name.strip()}"
                )
                continue
            if sir in seen_siruta:
                raise UatFormatError(f"SIRUTA {sir} apare de două ori cu valori ({county})")
            seen_siruta.add(sir)
            clean = re.sub(r"\s+", " ", name).strip()
            kind_guess = {"municipii": "municipiu", "orase": "oras", "comune": "comuna"}[section]
            if re.match(r"^sector(ul)?\s*\d", fold(clean)):
                kind_guess = "sector"
            for kind, vals in split(r).items():
                sheets[kind].rows.append(
                    UatRow(county, section, None, clean, kind_guess, vals, sir)
                )
    if period is None:
        raise UatFormatError("lipsește perioada („Perioada: 31.12.2024”)")
    if not sheets["economic"].rows:
        raise UatFormatError("niciun UAT găsit")
    return Workbook(period[0], period[1], sheets, "pe-judete", signals)


def parse(content: bytes) -> Workbook:
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    names = [str(n).strip() for n in wb.sheetnames]
    if "total TARA" in names or sum(n.isdigit() for n in names) >= 40:
        return _parse_layout_b(wb)
    sheets: dict[str, Sheet] = {}
    period = None
    for ws in wb.worksheets:
        rows = [list(r) for r in ws.iter_rows(values_only=True)]
        sheet, p = _parse_sheet(rows)
        period = period or p
        if sheet is None:
            continue
        if sheet.kind in sheets:
            raise UatFormatError(f"două foi de tip {sheet.kind}")
        sheets[sheet.kind] = sheet
    if period is None:
        raise UatFormatError("lipsește perioada („Perioada: DEC-2025”)")
    missing = {"venituri", "economic", "functional"} - set(sheets)
    if missing:
        raise UatFormatError(f"lipsesc foile: {sorted(missing)}")
    return Workbook(period[0], period[1], sheets)


def check(wb: Workbook, tolerance_per_row: Decimal = Decimal("1")) -> list[str]:
    """Sumele pe secțiuni și pe județ se închid; totalurile foilor de cheltuieli coincid."""
    problems: list[str] = []
    for sheet in wb.sheets.values():
        by_section: dict[tuple[str, str], list[UatRow]] = defaultdict(list)
        for row in sheet.rows:
            if row.section != "judet":
                by_section[(row.county, row.section)].append(row)
        for (county, section), rows in by_section.items():
            expected = sheet.totals.get((county, section), {}).get("total")
            got = sum((r.values.get("total") or Decimal(0)) for r in rows)
            if expected is not None and abs(got - expected) > tolerance_per_row * len(rows):
                problems.append(
                    f"{sheet.kind} {county}/{section}: suma UAT {got} ≠ total {expected}"
                )
        for county in {c for c, _ in sheet.totals}:
            total = sheet.totals.get((county, "total"), {}).get("total")
            parts = [
                sheet.totals.get((county, s), {}).get("total")
                for s in ("judet", "municipii", "orase", "comune")
            ]
            got = sum((p or Decimal(0)) for p in parts)
            if total is not None and abs(got - total) > Decimal(4):
                problems.append(f"{sheet.kind} {county}: A+B+C+D = {got} ≠ {total}")
    econ = {
        (r.county, r.cui, r.siruta, r.name): r.values.get("total")
        for r in wb.sheets["economic"].rows
    }
    for r in wb.sheets["functional"].rows:
        e = econ.get((r.county, r.cui, r.siruta, r.name))
        f = r.values.get("total")
        if e is not None and f is not None and abs(e - f) > Decimal(1):
            problems.append(f"{r.county}/{r.name}: total pe titluri {e} ≠ total pe capitole {f}")
    return problems
