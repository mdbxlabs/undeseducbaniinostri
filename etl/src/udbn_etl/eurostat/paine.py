"""Lanțul grâu → făină → pâine (Eurostat): producție, comerț exterior și indici de preț.

Se publică numai ce spun seturile: cât grâu s-a recoltat, cât a ieșit și a intrat în țară
(tone și euro) și cum s-au schimbat prețurile la fermier, în industria alimentară și în magazin.
Nu există aici contracte, stocuri sau adaosuri ale firmelor. Anul în curs se omite (incomplet).
"""

from __future__ import annotations

import json
from decimal import Decimal
from urllib.parse import urlencode

from .jsonstat import JsonStatError, iter_observations

SOURCE_ID = "eurostat-paine"
_API = "https://ec.europa.eu/eurostat/api"
SINCE = "2015"
PRODUCTS = {"1001": "grau", "1101": "faina", "1905": "panificatie"}
FLOWS = {"1": "import", "2": "export"}
INDICATORS = {"VALUE_IN_EUROS": "eur", "QUANTITY_IN_100KG": "tone"}


def _url(path: str, params: list[tuple[str, str]]) -> str:
    base = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", SINCE)]
    return f"{_API}/{path}?{urlencode(base + params)}"


def _stats(dataset: str, **filters: str) -> str:
    return _url(f"dissemination/statistics/1.0/data/{dataset}", list(filters.items()))


URLS = {
    "productie": _stats("apro_cpsh1", geo="RO", crops="C1110", strucpro="HPRD_HUMD_EU_THS_T"),
    "comert": _url(
        "comext/dissemination/statistics/1.0/data/DS-045409",
        [("freq", "A"), ("reporter", "RO"), ("partner", "WORLD")]
        + [("product", p) for p in PRODUCTS]
        + [("flow", f) for f in FLOWS]
        + [("indicators", i) for i in INDICATORS],
    ),
    "pret_ferma": _stats("apri_pi_outa", geo="RO", am_item="AM011000", p_adj="NI", unit="I20"),
    "pret_industrie": _stats("sts_inpp_a", geo="RO", nace_r2="C10", unit="I21"),
    "pret_magazin": _stats("prc_hicp_ainr", geo="RO", coicop18="CP01113", unit="INX_A_AVG"),
}


def _obs(content: bytes, before: int) -> list[dict]:
    doc = json.loads(content)
    return [o for o in iter_observations(doc) if o["value"] is not None and int(o["time"]) < before]


def serie(content: bytes, before: int) -> dict[str, str]:
    """{an: valoare} dintr-un răspuns în care singura dimensiune variabilă e timpul."""
    out: dict[str, str] = {}
    for o in _obs(content, before):
        if str(o["time"]) in out:
            raise JsonStatError("mai multe valori pentru același an: filtrele sunt incomplete")
        out[str(o["time"])] = format(o["value"], "f")
    if not out:
        raise JsonStatError("răspuns fără valori")
    return out


def comert(content: bytes, before: int) -> dict:
    out: dict = {p: {f: {} for f in FLOWS.values()} for p in PRODUCTS.values()}
    for o in _obs(content, before):
        name = INDICATORS[o["indicators"]]
        value: Decimal = o["value"]
        if name == "tone":
            value = value / 10
        an = out[PRODUCTS[o["product"]]][FLOWS[str(o["flow"])]].setdefault(str(o["time"]), {})
        an[name] = format(value.quantize(Decimal("1")), "f")
    if not out["grau"]["export"]:
        raise JsonStatError("comerț fără export de grâu")
    return out


def web_snapshot(raw: dict[str, bytes], meta: dict, before: int) -> dict:
    return {
        "sourceId": SOURCE_ID,
        **meta,
        "urls": URLS,
        "productieMiiTone": serie(raw["productie"], before),
        "comert": comert(raw["comert"], before),
        "preturi": {
            k.removeprefix("pret_"): serie(raw[k], before)
            for k in ("pret_ferma", "pret_industrie", "pret_magazin")
        },
    }
