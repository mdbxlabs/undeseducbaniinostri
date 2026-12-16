"""Datoria publică, deficitul și dobânzile (Eurostat gov_10dd_edpt1, notificarea EDP).

GD = datoria brută consolidată a administrației publice; B9 = capacitate (+) /
necesar (-) de finanțare, adică surplusul sau deficitul; D41PAY = dobânzile plătite.
Sunt măsuri diferite: un stoc (datoria) și două fluxuri anuale; nu se adună.
"""

from __future__ import annotations

import json
from decimal import Decimal
from typing import Any
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

SOURCE_ID = "eurostat-datorie"
DATASET = "gov_10dd_edpt1"
API_BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
# România, media UE și toate statele membre: cititorul alege cu cine compară.
GEOS = (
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
ITEMS = ("GD", "B9", "D41PAY")
UNITS = ("PC_GDP", "MIO_NAC")
REQUIRED_DIMS = {"unit", "sector", "na_item", "geo", "time"}


def build_url() -> str:
    params: list[tuple[str, str]] = [("format", "JSON"), ("lang", "EN"), ("sector", "S13")]
    params += [("geo", g) for g in GEOS]
    params += [("na_item", i) for i in ITEMS]
    params += [("unit", u) for u in UNITS]
    return f"{API_BASE}/{DATASET}?{urlencode(params)}"


def _money(v: Decimal | None) -> str | None:
    return None if v is None else format(v, "f")


def web_snapshot(content: bytes | dict[str, Any], meta: dict) -> dict:
    doc = content if isinstance(content, dict) else json.loads(content)
    missing = REQUIRED_DIMS - set(doc.get("id", []))
    if missing:
        raise JsonStatError(f"lipsesc dimensiunile {sorted(missing)}")
    series: dict[str, dict[str, dict[str, dict[str, list[str | None]]]]] = {}
    years: set[int] = set()
    n = 0
    for obs in iter_observations(doc):
        if obs["value"] is None and obs["flag"] is None:
            continue
        y = int(obs["time"])
        years.add(y)
        cell = series.setdefault(obs["geo"], {}).setdefault(obs["na_item"], {})
        cell.setdefault(obs["unit"], {})[str(y)] = [_money(obs["value"]), obs["flag"]]
        n += 1
    if n == 0 or "RO" not in series:
        raise JsonStatError("răspuns fără valori pentru România")
    return {
        "sourceId": SOURCE_ID,
        "dataset": DATASET,
        **meta,
        "years": sorted(years),
        "series": series,
    }
