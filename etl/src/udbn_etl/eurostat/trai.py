"""Costul traiului: bunurile de primă necesitate (Eurostat).

Pentru fiecare: variația prețului (lunar, România și UE), nivelul prețurilor față de UE,
comerțul exterior acolo unde bunul are un cod vamal, plus energia casei. Nimic nu se estimează:
ce lipsește într-un set rămâne null.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from decimal import Decimal
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

SOURCE_ID = "eurostat-trai"
_API = "https://ec.europa.eu/eurostat/api"
GEOS = {"RO": "ro", "EU27_2020": "ue"}
FLOWS = {"1": "import", "2": "export"}
TRADE_SINCE = "2021"
DEPENDENCY = {
    "TOTAL": "total",
    "G3000": "gaz",
    "O4000XBIO": "petrol",
    "C0000X0350-0370": "carbune",
}


@dataclass(frozen=True)
class Item:
    id: str
    group: str  # mancare | casa | sanatate | transport
    coicop: str
    ppp: str | None = None
    hs: str | None = None


ITEMS = (
    Item("paine", "mancare", "CP01113", "A01010101", "1905"),
    Item("carne", "mancare", "CP0112", "A01010102", "02"),
    Item("lapte", "mancare", "CP01141", "A01010104", "0401"),
    Item("oua", "mancare", "CP01148", None, "0407"),
    Item("ulei", "mancare", "CP01151", "A01010105", "1512"),
    Item("legume", "mancare", "CP0117", "A01010107", "07"),
    Item("fructe", "mancare", "CP0116", "A01010106", "08"),
    Item("zahar", "mancare", "CP01181", "A01010108", "1701"),
    Item("chirie", "casa", "CP041"),
    Item("apa", "casa", "CP0441"),
    Item("curent", "casa", "CP0451", "A010405"),
    Item("gaz", "casa", "CP0452"),
    Item("lemne", "casa", "CP0454", None, "4401"),
    Item("medicamente", "sanatate", "CP061", "A0106", "3004"),
    Item("carburanti", "transport", "CP0722", None, "2710"),
)


def _url(path: str, params: list[tuple[str, str]]) -> str:
    return f"{_API}/{path}?{urlencode([('format', 'JSON'), ('lang', 'EN'), *params])}"


def _stats(dataset: str, params: list[tuple[str, str]]) -> str:
    return _url(f"dissemination/statistics/1.0/data/{dataset}", params)


_GEO = [("geo", g) for g in GEOS]
_COICOP = [("coicop18", i.coicop) for i in ITEMS]

URLS = {
    "indice": _stats(
        "prc_hicp_minr", [("unit", "I25"), ("sinceTimePeriod", "2021-01"), *_GEO, *_COICOP]
    ),
    "anual": _stats(
        "prc_hicp_minr", [("unit", "RCH_A"), ("sinceTimePeriod", "2025-01"), *_GEO, *_COICOP]
    ),
    "nivel": _stats(
        "prc_ppp_ind_1",
        [("indic_ppp", "PLI_EU27_2020"), ("geo", "RO"), ("sinceTimePeriod", "2022")]
        + [("ppp_cat18", i.ppp) for i in ITEMS if i.ppp],
    ),
    "comert": _url(
        "comext/dissemination/statistics/1.0/data/DS-045409",
        [("freq", "A"), ("reporter", "RO"), ("partner", "WORLD")]
        + [("sinceTimePeriod", TRADE_SINCE)]
        + [("product", i.hs) for i in ITEMS if i.hs]
        + [("flow", f) for f in FLOWS]
        + [("indicators", "VALUE_IN_EUROS"), ("indicators", "QUANTITY_IN_100KG")],
    ),
    "dependenta": _stats(
        "nrg_ind_id",
        [("geo", "RO"), ("sinceTimePeriod", "2020")] + [("siec", s) for s in DEPENDENCY],
    ),
    "pret_curent": _stats(
        "nrg_pc_204",
        [
            ("tax", "I_TAX"),
            ("currency", "EUR"),
            ("nrg_cons", "KWH2500-4999"),
            ("sinceTimePeriod", "2024-S1"),
            *_GEO,
        ],
    ),
    "pret_gaz": _stats(
        "nrg_pc_202",
        [
            ("tax", "I_TAX"),
            ("currency", "EUR"),
            ("unit", "KWH"),
            ("nrg_cons", "GJ20-199"),
            ("sinceTimePeriod", "2024-S1"),
            *_GEO,
        ],
    ),
}


def _obs(content: bytes) -> list[dict]:
    return [o for o in iter_observations(json.loads(content)) if o["value"] is not None]


def _text(value: Decimal) -> str:
    return format(value, "f")


def _by(content: bytes, *dims: str) -> dict[tuple[str, ...], dict[str, Decimal]]:
    """{(coduri): {perioadă: valoare}}; două valori pentru aceeași celulă înseamnă filtre lipsă."""
    out: dict[tuple[str, ...], dict[str, Decimal]] = {}
    for o in _obs(content):
        series = out.setdefault(tuple(str(o[d]) for d in dims), {})
        period = str(o["time"])
        if period in series:
            raise JsonStatError("mai multe valori pentru aceeași perioadă: filtre incomplete")
        series[period] = o["value"]
    if not out:
        raise JsonStatError("răspuns fără valori")
    return out


def price(item: Item, index: dict, yearly: dict) -> dict:
    """Ultima lună a României; UE se citește pentru aceeași lună."""
    ro = index.get(("RO", item.coicop))
    if not ro:
        raise JsonStatError(f"{item.id}: fără indice pentru România")
    month = max(ro)
    base = f"2021-{month[5:]}"
    out: dict = {"month": month}
    for geo, key in GEOS.items():
        series = index.get((geo, item.coicop), {})
        since = None
        if month in series and series.get(base):
            since = _text(((series[month] / series[base] - 1) * 100).quantize(Decimal("0.1")))
        annual = yearly.get((geo, item.coicop), {}).get(month)
        out[key] = {"annual": None if annual is None else _text(annual), "since2021": since}
    return out


def trade(content: bytes, before: int) -> dict[str, dict]:
    """Ultimul an încheiat, pe fiecare cod vamal; tonele vin din sute de kilograme."""
    cells: dict[tuple[str, str], dict[str, dict[str, str]]] = {}
    for o in _obs(content):
        year = str(o["time"])
        if int(year) >= before:
            continue
        flow = FLOWS[str(o["flow"])]
        entry = cells.setdefault((str(o["product"]), year), {}).setdefault(flow, {})
        if o["indicators"] == "VALUE_IN_EUROS":
            entry["eur"] = _text(o["value"].quantize(Decimal("1")))
        else:
            entry["tone"] = _text((o["value"] / 10).quantize(Decimal("1")))
    out: dict[str, dict] = {}
    for (product, year), flows in sorted(cells.items()):
        if all(set(flows.get(f, {})) == {"eur", "tone"} for f in FLOWS.values()):
            out[product] = {"year": year, **flows}
    return out


def energy(raw: dict[str, bytes]) -> dict:
    dependency = _by(raw["dependenta"], "siec")
    year = max(dependency[("TOTAL",)])
    household = {}
    for name, key in (("curent", "pret_curent"), ("gaz", "pret_gaz")):
        series = _by(raw[key], "geo")
        period = max(series[("RO",)])
        eu = series.get(("EU27_2020",), {}).get(period)
        household[name] = {
            "period": period,
            "ro": _text(series[("RO",)][period]),
            "ue": None if eu is None else _text(eu),
        }
    return {
        "dependency": {
            "year": year,
            **{
                name: _text(dependency[(code,)][year].quantize(Decimal("0.1")))
                for code, name in DEPENDENCY.items()
                if year in dependency.get((code,), {})
            },
        },
        "household": household,
    }


def web_snapshot(raw: dict[str, bytes], meta: dict, before: int) -> dict:
    index = _by(raw["indice"], "geo", "coicop18")
    yearly = _by(raw["anual"], "geo", "coicop18")
    levels = _by(raw["nivel"], "ppp_cat18")
    goods = trade(raw["comert"], before)
    items = []
    for item in ITEMS:
        level = levels.get((item.ppp,)) if item.ppp else None
        items.append(
            {
                "id": item.id,
                "group": item.group,
                "price": price(item, index, yearly),
                "level": {"year": max(level), "value": _text(level[max(level)])} if level else None,
                "trade": goods.get(item.hs) if item.hs else None,
            }
        )
    return {
        "sourceId": SOURCE_ID,
        **meta,
        "urls": URLS,
        "items": items,
        "energy": energy(raw),
    }
