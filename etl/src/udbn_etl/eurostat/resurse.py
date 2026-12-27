"""Resursele României: gaz, țiței, curent, lemn și aur (Eurostat).

Balanțe de energie, masa lemnoasă recoltată și comerțul exterior. Pentru aur există numai
comerțul: seturile folosite nu raportează producția. Anul în curs se omite.
"""

from __future__ import annotations

import json
from decimal import Decimal
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

SOURCE_ID = "eurostat-resurse"
_API = "https://ec.europa.eu/eurostat/api"
SINCE = "2015"
FLOWS = {"1": "import", "2": "export"}
BALANCE = {"IPRD": "productie", "GEP": "productie", "IMP": "import", "EXP": "export"}
GOODS = {"4403": "lemn_brut", "4407": "cherestea", "9403": "mobila", "7108": "aur"}
MIX = {
    "N900H": "nuclear",
    "RA100": "apa",
    "G3000": "gaz",
    "C0000X0350-0370": "carbune",
    "RA300": "vant",
    "RA420": "soare",
    "O4000XBIO": "petrol",
    "TOTAL": "total",
}
WOOD = {"RW": "total", "RW_FW": "foc"}


def _url(path: str, params: list[tuple[str, str]]) -> str:
    base = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", SINCE)]
    return f"{_API}/{path}?{urlencode(base + params)}"


def _stats(dataset: str, params: list[tuple[str, str]]) -> str:
    return _url(f"dissemination/statistics/1.0/data/{dataset}", [("geo", "RO"), *params])


def _balance(dataset: str, siec: str, unit: str, flows: tuple[str, ...]) -> str:
    return _stats(dataset, [("siec", siec), ("unit", unit), *[("nrg_bal", f) for f in flows]])


URLS = {
    "gaz": _balance("nrg_cb_gas", "G3000", "MIO_M3", ("IPRD", "IMP", "EXP")),
    "titei": _balance("nrg_cb_oil", "O4100_TOT", "THS_T", ("IPRD", "IMP", "EXP")),
    "curent": _balance("nrg_cb_e", "E7000", "GWH", ("GEP", "IMP", "EXP")),
    "mix": _stats(
        "nrg_bal_peh",
        [("unit", "GWH"), ("nrg_bal", "GEP"), *[("siec", s) for s in MIX]],
    ),
    "lemn": _stats(
        "for_remov",
        [("treespec", "TOTAL"), ("unit", "THS_M3"), ("bark", "UNBK")]
        + [("prod_wd", w) for w in WOOD],
    ),
    "comert": _url(
        "comext/dissemination/statistics/1.0/data/DS-045409",
        [("freq", "A"), ("reporter", "RO"), ("partner", "WORLD")]
        + [("product", p) for p in GOODS]
        + [("flow", f) for f in FLOWS]
        + [("indicators", "VALUE_IN_EUROS"), ("indicators", "QUANTITY_IN_100KG")],
    ),
}


def _obs(content: bytes, before: int) -> list[dict]:
    return [
        o
        for o in iter_observations(json.loads(content))
        if o["value"] is not None and int(o["time"]) < before
    ]


def _text(value: Decimal) -> str:
    return format(value, "f")


def table(content: bytes, dim: str, names: dict[str, str], before: int) -> dict:
    """{an: {nume: valoare}}; o celulă cu două valori înseamnă filtre incomplete."""
    out: dict[str, dict[str, str]] = {}
    for o in _obs(content, before):
        row = out.setdefault(str(o["time"]), {})
        name = names[str(o[dim])]
        if name in row:
            raise JsonStatError("mai multe valori pentru aceeași celulă: filtre incomplete")
        row[name] = _text(o["value"])
    if not out:
        raise JsonStatError("răspuns fără valori")
    return dict(sorted(out.items()))


def goods(content: bytes, before: int) -> dict:
    out: dict = {name: {} for name in GOODS.values()}
    for o in _obs(content, before):
        year = out[GOODS[str(o["product"])]].setdefault(str(o["time"]), {})
        flow = FLOWS[str(o["flow"])]
        if o["indicators"] == "VALUE_IN_EUROS":
            year[f"{flow}_eur"] = _text(o["value"].quantize(Decimal("1")))
        else:
            # sute de kilograme → tone, cu o zecimală: aurul se măsoară în cantități mici
            year[f"{flow}_tone"] = _text((o["value"] / 10).quantize(Decimal("0.1")))
    if not out["aur"]:
        raise JsonStatError("comerț fără valori pentru aur")
    return out


def web_snapshot(raw: dict[str, bytes], meta: dict, before: int) -> dict:
    return {
        "sourceId": SOURCE_ID,
        **meta,
        "urls": URLS,
        "energie": {
            name: table(raw[name], "nrg_bal", BALANCE, before)
            for name in ("gaz", "titei", "curent")
        },
        "mix": table(raw["mix"], "siec", MIX, before),
        "lemn": table(raw["lemn"], "prod_wd", WOOD, before),
        "comert": goods(raw["comert"], before),
    }
