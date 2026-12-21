"""INS TEMPO-Online: același flux ca interfața oficială (selecție → interogare → CSV).

1. GET  /tempo-ins/matrix/{cod}         descrierea tabelului (dimensiuni, opțiuni)
2. POST /tempo-ins/matrix/{cod}         selecția → rezultat cu `encodedQuery`
3. POST /tempo-ins/pivot                `encodedQuery` → CSV

Limitele interfeței: cel mult 30.000 de celule și 500 de opțiuni pe dimensiune.
Le respectăm: interogăm județ cu județ.
"""

from __future__ import annotations

import csv
import io
import json
import re
from collections.abc import Callable
from dataclasses import dataclass

BASE = "http://statistici.insse.ro:8077/tempo-ins"
MAX_CELLS = 30_000
MAX_OPTIONS = 500

Post = Callable[[str, dict], bytes]


class TempoError(RuntimeError):
    pass


def _opt(o: dict) -> dict:
    return {k: o[k] for k in ("label", "nomItemId", "offset", "parentId")}


@dataclass
class Matrix:
    code: str
    raw: dict

    @property
    def dims(self) -> list[dict]:
        return self.raw["dimensionsMap"]

    def options(self, dim: int) -> list[dict]:
        return self.dims[dim]["options"]


def build_selection(selected: list[list[dict]]) -> list[list[dict]]:
    cells = 1
    for i, opts in enumerate(selected):
        if not opts:
            raise TempoError(f"dimensiunea {i + 1} nu are nicio opțiune selectată")
        if len(opts) > MAX_OPTIONS:
            raise TempoError(f"dimensiunea {i + 1}: {len(opts)} opțiuni > {MAX_OPTIONS}")
        cells *= len(opts)
    if cells > MAX_CELLS:
        raise TempoError(f"{cells} celule > {MAX_CELLS}")
    return [[_opt(o) for o in opts] for opts in selected]


def query_csv(post: Post, m: Matrix, selected: list[list[dict]]) -> str:
    body = {
        "language": "ro",
        "arr": build_selection(selected),
        "matrixName": m.raw["matrixName"],
        "matrixDetails": m.raw["details"],
    }
    first = post(f"{BASE}/matrix/{m.code}", body)
    try:
        result = json.loads(first)
    except json.JSONDecodeError as exc:
        raise TempoError(f"răspuns neașteptat la selecție: {first[:200]!r}") from exc
    if isinstance(result, str):  # serverul trimite uneori JSON încapsulat ca text
        result = json.loads(result)
    enc = result.get("encodedQuery")
    if not enc:
        raise TempoError(f"lipsește encodedQuery: {str(result)[:200]}")
    d = m.raw["details"]
    second = post(
        f"{BASE}/pivot",
        {
            "language": "ro",
            "encQuery": enc,
            "matCode": m.code,
            "matMaxDim": d["matMaxDim"],
            "matUMSpec": d["matUMSpec"],
            "matRegJ": d["matRegJ"],
        },
    )
    return second.decode("utf-8-sig", "replace")


def parse_csv(text: str) -> list[dict[str, str]]:
    """CSV-ul TEMPO: antet cu numele dimensiunilor, ultima coloană „Valoare”."""
    rows = list(csv.reader(io.StringIO(text)))
    rows = [r for r in rows if any(c.strip() for c in r)]
    if not rows or rows[0][-1].strip().lower() != "valoare":
        raise TempoError(f"CSV neașteptat: {text[:200]!r}")
    header = [h.strip() for h in rows[0]]
    return [dict(zip(header, (c.strip() for c in r), strict=False)) for r in rows[1:]]


SIRUTA_LABEL = re.compile(r"^(\d+)\s+(.+)$")
YEAR_LABEL = re.compile(r"(\d{4})")


def population_by_locality(
    get_json: Callable[[str], dict], post: Post, years: list[int], code: str = "POP107D"
) -> tuple[dict[str, dict[int, int]], list[str]]:
    """Populația după domiciliu la 1 ianuarie, pe localitate (SIRUTA) și an."""
    m = Matrix(code, get_json(f"{BASE}/matrix/{code}"))
    names = [fold_dim(d["label"]) for d in m.dims]
    try:
        i_age = next(i for i, n in enumerate(names) if "varst" in n)
        i_sex = next(i for i, n in enumerate(names) if "sex" in n)
        i_county = next(i for i, n in enumerate(names) if "judet" in n)
        i_loc = next(i for i, n in enumerate(names) if "localit" in n)
        i_year = next(i for i, n in enumerate(names) if n.startswith("ani") or "perioad" in n)
    except StopIteration as exc:
        raise TempoError(f"dimensiuni neașteptate: {names}") from exc
    year_opts = [
        o
        for o in m.options(i_year)
        if (yy := YEAR_LABEL.search(o["label"])) and int(yy.group(1)) in years
    ]
    out: dict[str, dict[int, int]] = {}
    notes: list[str] = []
    for county in m.options(i_county):
        if county["label"].strip().upper() == "TOTAL":
            continue
        locs = [o for o in m.options(i_loc) if o["parentId"] == county["nomItemId"]]
        selected: list[list[dict]] = []
        for i in range(len(m.dims)):
            if i in (i_age, i_sex):
                selected.append([m.options(i)[0]])  # Total
            elif i == i_county:
                selected.append([county])
            elif i == i_loc:
                selected.append(locs)
            elif i == i_year:
                selected.append(year_opts)
            else:
                selected.append(m.options(i)[:1])  # unitatea de măsură
        rows = parse_csv(query_csv(post, m, selected))
        loc_col = next(k for k in rows[0] if "localit" in fold_dim(k)) if rows else None
        year_col = next(k for k in rows[0] if fold_dim(k).startswith("ani")) if rows else None
        for r in rows:
            sm = SIRUTA_LABEL.match(r.get(loc_col or "", ""))
            ym = YEAR_LABEL.search(r.get(year_col or "", ""))
            if not sm or not ym:
                continue
            v = r["Valoare"].replace(" ", "")
            if not v.isdigit():
                notes.append(f"{sm.group(1)} {ym.group(1)}: valoare lipsă „{v}”")
                continue
            out.setdefault(sm.group(1), {})[int(ym.group(1))] = int(v)
    return out, notes


def fold_dim(s: str) -> str:
    import unicodedata

    s = unicodedata.normalize("NFKD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).strip().lower()
