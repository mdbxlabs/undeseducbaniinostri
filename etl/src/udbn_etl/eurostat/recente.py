"""Cele mai recente cifre Eurostat: serii lunare și trimestriale, pentru România și comparație.

Fiecare serie are filtre fixe (o singură serie pe țară); dacă rămâne o dimensiune cu mai
multe valori, instantaneul e refuzat. Păstrăm data „updated” a Eurostat și ultima
perioadă cu valoare, ca site-ul să spună cât de proaspete sunt cifrele. Valorile lipsă
rămân lipsă, nu zero; seriile cu unități diferite nu se amestecă.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlencode

from .indicatori import API_BASE, GEOS, series_of
from .jsonstat import JsonStatError

SOURCE_ID = "eurostat-recente"


@dataclass(frozen=True)
class Series:
    id: str
    dataset: str
    freq: str  # lunar | trimestrial
    since: str
    filters: tuple[tuple[str, str], ...]
    unit: str


SERIES: tuple[Series, ...] = (
    Series(
        "inflatie_lunara",
        "prc_hicp_minr",
        "lunar",
        "2023-01",
        (("unit", "RCH_A"), ("coicop18", "TOTAL")),
        "%",
    ),
    Series(
        "somaj_lunar",
        "une_rt_m",
        "lunar",
        "2023-01",
        (("unit", "PC_ACT"), ("s_adj", "SA"), ("age", "TOTAL"), ("sex", "T")),
        "%",
    ),
    Series(
        "pib_trimestrial",
        "namq_10_gdp",
        "trimestrial",
        "2023-Q1",
        (("unit", "CLV_PCH_SM"), ("s_adj", "SCA"), ("na_item", "B1GQ")),
        "%",
    ),
    Series(
        "salarii_pe_ora",
        "lc_lci_r2_q",
        "trimestrial",
        "2023-Q1",
        (("unit", "PCH_SM"), ("s_adj", "NSA"), ("nace_r2", "B-S"), ("lcstruct", "D11")),
        "%",
    ),
)

BY_ID = {s.id: s for s in SERIES}


def build_url(s: Series) -> str:
    params: list[tuple[str, str]] = [
        ("format", "JSON"),
        ("lang", "EN"),
        ("sinceTimePeriod", s.since),
    ]
    params += list(s.filters)
    params += [("geo", g) for g in GEOS]
    return f"{API_BASE}/{s.dataset}?{urlencode(params)}"


def _periods(series: dict[str, dict[str, list]]) -> list[str]:
    # Perioadele AAAA-LL și AAAA-Qn se sortează corect ca text.
    return sorted({p for s in series.values() for p in s})


def entry(s: Series, content: bytes | dict[str, Any], meta: dict) -> dict:
    doc = content if isinstance(content, dict) else json.loads(content)
    series = series_of(s, doc)  # type: ignore[arg-type]
    periods = _periods(series)
    ro = series["RO"]
    with_value = [p for p in periods if ro.get(p, [None])[0] is not None]
    if not with_value:
        raise JsonStatError(f"{s.id}: România nu are nicio valoare")
    return {
        "id": s.id,
        "dataset": s.dataset,
        "freq": s.freq,
        "unit": s.unit,
        **meta,
        "updated": doc.get("updated"),
        "periods": periods,
        "lastPeriod": with_value[-1],
        "series": series,
    }
