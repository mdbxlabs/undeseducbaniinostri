"""Kilometrii de autostradă pe regiunile de dezvoltare ale României (NUTS 2), din Eurostat
tran_r_net. Valorile sunt raportate de România la Eurostat; un an lipsă rămâne lipsă."""

from __future__ import annotations

from typing import Any
from urllib.parse import urlencode

from .indicatori import API_BASE, Indicator, series_of

SOURCE_ID = "eurostat-indicatori"
DATASET = "tran_r_net"
REGIONS = ("RO11", "RO12", "RO21", "RO22", "RO31", "RO32", "RO41", "RO42")
SINCE = "2005"
IND = Indicator(
    "autostrazi_regiuni", "mobilitate", DATASET, (("tra_infr", "MWAY"), ("unit", "KM")), "km"
)


def build_url() -> str:
    params = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", SINCE), *IND.filters]
    params += [("geo", g) for g in ("RO", *REGIONS)]
    return f"{API_BASE}/{DATASET}?{urlencode(params)}"


def web_snapshot(content: bytes | dict[str, Any], meta: dict) -> dict:
    series = series_of(IND, content)
    missing = [r for r in REGIONS if r not in series]
    if len(missing) == len(REGIONS):
        raise ValueError("răspuns fără nicio regiune")
    years = sorted({int(y) for s in series.values() for y in s})
    return {
        "sourceId": SOURCE_ID,
        "dataset": DATASET,
        **meta,
        "unit": "km",
        "years": years,
        "series": {g: series[g] for g in ("RO", *REGIONS) if g in series},
    }
