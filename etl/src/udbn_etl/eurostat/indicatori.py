"""Indicatori sociali Eurostat: sărăcie, sănătate, educație, pensii.

Fiecare indicator e un set de date Eurostat cu filtre fixe, ca să rămână o singură serie
pe țară. Dacă după filtre mai rămâne o dimensiune cu mai multe valori (în afară de țară și
an), instantaneul e refuzat: nu alegem noi una la întâmplare. Valorile lipsă rămân lipsă,
nu zero; unitățile diferite nu se amestecă.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

SOURCE_ID = "eurostat-indicatori"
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
SINCE = "2000"


@dataclass(frozen=True)
class Indicator:
    id: str
    theme: str  # saracie | sanatate | educatie | pensii | economie | mobilitate
    dataset: str
    filters: tuple[tuple[str, str], ...]
    unit: str  # '%' sau '% din PIB': doar eticheta; valoarea rămâne cea din Eurostat


INDICATORS: tuple[Indicator, ...] = (
    Indicator(
        "arope",
        "saracie",
        "ilc_peps01n",
        (("unit", "PC"), ("age", "TOTAL"), ("sex", "T")),
        "%",
    ),
    Indicator(
        "risc_saracie",
        "saracie",
        "ilc_li02",
        (
            ("statinfo", "MED_EI"),
            ("unit", "PC"),
            ("rskpovth", "B_60"),
            ("age", "TOTAL"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "sanatate_cheltuieli",
        "sanatate",
        "hlth_sha11_hf",
        (("unit", "PC_GDP"), ("icha11_hf", "TOT_HF")),
        "% din PIB",
    ),
    Indicator(
        "parasire_scoala",
        "educatie",
        "edat_lfse_14",
        (("unit", "PC"), ("sex", "T"), ("wstatus", "POP"), ("age", "Y18-24")),
        "%",
    ),
    Indicator(
        "pensii_batranete",
        "pensii",
        "gov_10a_exp",
        (("unit", "PC_GDP"), ("sector", "S13"), ("na_item", "TE"), ("cofog99", "GF1002")),
        "% din PIB",
    ),
    Indicator(
        "pil_locuitor",
        "economie",
        "nama_10_pc",
        (("unit", "CP_PPS_EU27_2020_HAB"), ("na_item", "B1GQ")),
        "PPS",
    ),
    Indicator(
        "inflatie",
        "economie",
        "prc_hicp_aind",
        (("unit", "RCH_A_AVG"), ("coicop", "CP00")),
        "%",
    ),
    Indicator(
        "autostrazi_km",
        "mobilitate",
        "road_if_motorwa",
        (("tra_infr", "MWAY"), ("unit", "KM")),
        "km",
    ),
    Indicator(
        "decese_rutiere",
        "mobilitate",
        "sdg_11_40",
        (("tra_infr", "TOTAL"), ("unit", "RT")),
        "la 100.000 de locuitori",
    ),
    Indicator(
        "autoturisme",
        "mobilitate",
        "road_eqs_carhab",
        (("unit", "NR"),),
        "la 1.000 de locuitori",
    ),
)

BY_ID = {i.id: i for i in INDICATORS}


def build_url(ind: Indicator) -> str:
    params: list[tuple[str, str]] = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", SINCE)]
    params += list(ind.filters)
    params += [("geo", g) for g in GEOS]
    return f"{API_BASE}/{ind.dataset}?{urlencode(params)}"


def _text(v: Decimal | None) -> str | None:
    return None if v is None else format(v, "f")


def series_of(ind: Indicator, content: bytes | dict[str, Any]) -> dict[str, dict[str, list]]:
    """{țară: {an: [valoare text | None, marcaj | None]}} dintr-un răspuns JSON-stat."""
    doc = content if isinstance(content, dict) else json.loads(content)
    ids = doc.get("id", [])
    if "geo" not in ids or "time" not in ids:
        raise JsonStatError(f"{ind.id}: lipsesc dimensiunile geo/time")
    extra = {
        d: size
        for d, size in zip(ids, doc.get("size", []), strict=True)
        if d not in ("geo", "time") and size != 1
    }
    if extra:
        raise JsonStatError(f"{ind.id}: dimensiuni nefiltrate cu mai multe valori: {extra}")
    out: dict[str, dict[str, list]] = {}
    for obs in iter_observations(doc):
        if obs["value"] is None and obs["flag"] is None:
            continue
        out.setdefault(obs["geo"], {})[str(obs["time"])] = [_text(obs["value"]), obs["flag"]]
    if "RO" not in out:
        raise JsonStatError(f"{ind.id}: răspuns fără valori pentru România")
    return out


def entry(ind: Indicator, content: bytes | dict[str, Any], meta: dict) -> dict:
    series = series_of(ind, content)
    years = sorted({int(y) for s in series.values() for y in s})
    return {
        "id": ind.id,
        "theme": ind.theme,
        "dataset": ind.dataset,
        "unit": ind.unit,
        **meta,
        "years": years,
        "series": series,
    }
