"""Două completări din Eurostat: garanții și datorii ale firmelor de stat; cheltuiala pe elev.

Ambele au aceeași formă: serii `{cheie: {țară: {an: valoare}}}`. Datoriile entităților controlate
de stat din afara administrației publice (`gov_cl_liab`) și garanțiile (`gov_cl_guar`) nu fac
parte din datoria publică și nu se adună cu ea. Cheltuiala pe elev e în standarde de putere de
cumpărare, deci comparabilă între țări, nu în lei.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

_API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
SINCE = "2015"


def _url(dataset: str, params: list[tuple[str, str]]) -> str:
    base = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", SINCE)]
    return f"{_API}/{dataset}?{urlencode(base + params)}"


@dataclass(frozen=True)
class Serie:
    cheie: str
    url: str


def _garantii(na_item: str, unit: str) -> str:
    return _url("gov_cl_guar", [("sector", "S13"), ("na_item", na_item), ("unit", unit)])


def _datorii(na_item: str, unit: str) -> str:
    return _url(
        "gov_cl_liab",
        [("sector", "S13"), ("na_item", na_item), ("co_nco", "NCO"), ("unit", unit)],
    )


def _elev(nivel: str) -> str:
    return _url("educ_uoe_fine09", [("isced11", nivel), ("unit", "PPS")])


SETURI: dict[str, tuple[str, list[Serie]]] = {
    "datorii-firme": (
        "eurostat-datorii-contingente",
        [
            Serie("garantii_pib", _garantii("FGT", "PC_GDP")),
            Serie("garantii_lei", _garantii("FGT", "MIO_NAC")),
            Serie("datorii_pib", _datorii("TLGCE", "PC_GDP")),
            Serie("datorii_lei", _datorii("TLGCE", "MIO_NAC")),
            Serie("pierdere_pib", _datorii("LIOALM", "PC_GDP")),
        ],
    ),
    "elevi": (
        "eurostat-elevi",
        [
            Serie("primar", _elev("ED1")),
            Serie("gimnaziu", _elev("ED2")),
            Serie("liceu", _elev("ED3")),
            Serie("superior", _elev("ED5-8")),
        ],
    ),
}


def serie(content: bytes) -> dict[str, dict[str, str]]:
    """{țară: {an: valoare}}; o celulă cu două valori înseamnă filtre incomplete."""
    out: dict[str, dict[str, str]] = {}
    for o in iter_observations(json.loads(content)):
        if o["value"] is None:
            continue
        ani = out.setdefault(str(o["geo"]), {})
        if str(o["time"]) in ani:
            raise JsonStatError("mai multe valori pentru aceeași celulă: filtre incomplete")
        ani[str(o["time"])] = format(o["value"], "f")
    if "RO" not in out:
        raise JsonStatError("răspuns fără valori pentru România")
    return out


def web_snapshot(nume: str, raw: dict[str, bytes], meta: dict) -> dict:
    source_id, serii = SETURI[nume]
    return {
        "sourceId": source_id,
        **meta,
        "urls": {s.cheie: s.url for s in serii},
        "series": {s.cheie: serie(raw[s.cheie]) for s in serii},
    }
