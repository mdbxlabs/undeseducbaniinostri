"""Fondurile europene ale politicii de coeziune 2014-2020, pe țară și fond.

Sursa: portalul de date deschise al Comisiei Europene (set 99js-gm52, CC0). Folosim doar
ultima perioadă de raportare a fiecărui program (`latest_period = 'Y'`) și agregăm pe
țară și fond, în euro. Trei măsuri diferite, care NU se adună între ele și nu se
transformă în procent: suma alocată din UE, planul financiar total (UE + național) și
cheltuielile eligibile declarate. Cheltuiala declarată poate depăși planul, deci nu
calculăm „rata de absorbție”. Valorile lipsă rămân lipsă, nu zero.
"""

from __future__ import annotations

import json
from decimal import Decimal, InvalidOperation
from typing import Any
from urllib.parse import quote

SOURCE_ID = "ue-coeziune"
DATASET = "99js-gm52"
BASE = f"https://cohesiondata.ec.europa.eu/resource/{DATASET}.json"
FUNDS = (
    "ERDF",
    "CF",
    "ESF",
    "YEI",
    "EAFRD",
    "EMFF",
    "IPAE",
)  # IPAE apare doar la cooperarea teritorială (TC)
WHERE = "latest_period='Y'"
MEASURES = ("eu_amount", "total_amount", "total_eligible_expenditure")


# 2021-2027: plăți UE pe program (serie pe ani). „year” e anul raportării, cumulativ; ultima
# raportare are `is_latest_period = 'Y'`. Alocarea și plata sunt ambele din bugetul UE.
DATASET_2021 = "pbbz-hmfu"


class CoeziuneError(ValueError):
    pass


def build_url_2021() -> str:
    select = (
        "ms,fund,max(year) as year,sum(actual_plan_eu_amt_latest_adop) as planned,"
        "sum(total_net_payments) as paid"
    )
    return (
        f"https://cohesiondata.ec.europa.eu/resource/{DATASET_2021}.json"
        f"?$select={quote(select, safe=',()')}"
        f"&$where={quote("is_latest_period='Y'")}"
        "&$group=ms,fund&$order=ms,fund&$limit=2000"
    )


def rows_2021(content: bytes | list[dict[str, Any]]) -> tuple[str, list[dict[str, Any]]]:
    """(anul raportării, [{ms, fund, planned, paid}])."""
    raw = content if isinstance(content, list) else json.loads(content)
    if not isinstance(raw, list) or not raw:
        raise CoeziuneError("răspuns gol sau neașteptat")
    out, ani = [], []
    for r in raw:
        if r.get("ms") is None or r.get("fund") is None:
            raise CoeziuneError(f"rând fără țară sau fond: {r!r}")
        ani.append(str(r.get("year") or ""))
        out.append(
            {
                "ms": r["ms"],
                "fund": r["fund"],
                "planned": _dec(r.get("planned")),
                "paid": _dec(r.get("paid")),
            }
        )
    if not any(r["ms"] == "RO" for r in out):
        raise CoeziuneError("răspuns fără valori pentru România")
    return max(ani), out


def build_url() -> str:
    select = (
        "ms,fund,sum(eu_amount) as eu_amount,sum(total_amount) as total_amount,"
        "sum(total_eligible_expenditure) as total_eligible_expenditure,"
        "max(reference_date) as reference_date"
    )
    return (
        f"{BASE}?$select={quote(select, safe=',()')}"
        f"&$where={quote(WHERE)}"
        "&$group=ms,fund&$order=ms,fund&$limit=2000"
    )


def _dec(v: Any) -> str | None:
    if v is None or v == "":
        return None
    try:
        d = Decimal(str(v))
    except InvalidOperation as exc:
        raise CoeziuneError(f"valoare numerică nevalidă: {v!r}") from exc
    if not d.is_finite():
        raise CoeziuneError(f"valoare nefinită: {v!r}")
    return format(d, "f")


def rows_of(content: bytes | list[dict[str, Any]]) -> list[dict[str, Any]]:
    """[{ms, fund, eu_amount, total_amount, total_eligible_expenditure, reference_date}]"""
    raw = content if isinstance(content, list) else json.loads(content)
    if not isinstance(raw, list) or not raw:
        raise CoeziuneError("răspuns gol sau neașteptat")
    out = []
    for r in raw:
        if r.get("ms") is None or r.get("fund") is None:
            raise CoeziuneError(f"rând fără țară sau fond: {r!r}")
        if r["fund"] not in FUNDS:
            raise CoeziuneError(f"fond necunoscut: {r['fund']!r}")
        out.append(
            {
                "ms": r["ms"],
                "fund": r["fund"],
                **{k: _dec(r.get(k)) for k in MEASURES},
                "referenceDate": (r.get("reference_date") or "")[:10] or None,
            }
        )
    if not any(r["ms"] == "RO" for r in out):
        raise CoeziuneError("răspuns fără valori pentru România")
    return out


def web_snapshot(content: bytes | list[dict[str, Any]], meta: dict) -> dict:
    rows = rows_of(content)
    return {
        "sourceId": SOURCE_ID,
        "dataset": DATASET,
        **meta,
        "currency": "EUR",
        "rows": rows,
    }
