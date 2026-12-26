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
    # Numitorul, din același set: când există, valoarea publicată este ponderea în procente.
    total: tuple[tuple[str, str], ...] = ()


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
        "prc_hicp_ainr",
        (("unit", "RCH_A_AVG"), ("coicop18", "TOTAL")),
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
    Indicator(
        "privare",
        "saracie",
        "ilc_mdsd11",
        (
            ("unit", "PC"),
            ("age", "TOTAL"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "saracie_copii",
        "saracie",
        "ilc_peps01n",
        (
            ("unit", "PC"),
            ("age", "Y_LT18"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "saracie_varstnici",
        "saracie",
        "ilc_peps01n",
        (
            ("unit", "PC"),
            ("age", "Y_GE65"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "saracie_in_munca",
        "saracie",
        "ilc_iw01",
        (
            ("unit", "PC"),
            ("age", "Y_GE18"),
            ("sex", "T"),
            ("wstatus", "EMP"),
        ),
        "%",
    ),
    Indicator(
        "s80s20",
        "saracie",
        "ilc_di11",
        (
            ("age", "TOTAL"),
            ("sex", "T"),
            ("unit", "RAT"),
        ),
        "ori",
    ),
    Indicator("gini", "saracie", "ilc_di12", (("age", "TOTAL"),), "puncte"),
    Indicator(
        "incalzire",
        "saracie",
        "ilc_mdes01",
        (
            ("hhcomp", "TOTAL"),
            ("rskpovth", "TOTAL"),
            ("unit", "PC"),
        ),
        "%",
    ),
    Indicator(
        "povara_locuinta",
        "saracie",
        "ilc_lvho07a",
        (
            ("unit", "PC"),
            ("rskpovth", "TOTAL"),
            ("age", "TOTAL"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "speranta",
        "sanatate",
        "demo_mlexpec",
        (
            ("sex", "T"),
            ("age", "Y_LT1"),
            ("unit", "YR"),
        ),
        "ani",
    ),
    Indicator(
        "mort_infantila",
        "sanatate",
        "demo_minfind",
        (("indic_de", "INFMORRT"),),
        "la 1.000 de nașteri",
    ),
    Indicator(
        "medici",
        "sanatate",
        "hlth_rs_prs2",
        (
            ("med_spec", "PHYS"),
            ("wstatus", "PRACT"),
            ("unit", "P_HTHAB"),
        ),
        "la 100.000 de locuitori",
    ),
    Indicator(
        "paturi",
        "sanatate",
        "hlth_rs_bds1",
        (
            ("unit", "P_HTHAB"),
            ("facility", "HBEDT"),
            ("hlthcare", "TOTAL"),
        ),
        "la 100.000 de locuitori",
    ),
    Indicator(
        "nevoi_medicale",
        "sanatate",
        "hlth_silc_08",
        (
            ("unit", "PC"),
            ("quant_inc", "TOTAL"),
            ("age", "Y_GE16"),
            ("sex", "T"),
            ("reason", "TXP_TFAR_WLIST"),
        ),
        "%",
    ),
    Indicator(
        "din_buzunar",
        "sanatate",
        "hlth_sha11_hf",
        (
            ("unit", "PC_CHE"),
            ("icha11_hf", "HF3"),
        ),
        "%",
    ),
    Indicator(
        "studii_superioare",
        "educatie",
        "edat_lfse_03",
        (
            ("unit", "PC"),
            ("sex", "T"),
            ("age", "Y25-34"),
            ("isced11", "ED5-8"),
        ),
        "%",
    ),
    Indicator(
        "neet",
        "educatie",
        "edat_lfse_20",
        (
            ("unit", "PC"),
            ("sex", "T"),
            ("age", "Y15-29"),
            ("wstatus", "NEMP"),
            ("training", "NO_FE_NO_NFE"),
        ),
        "%",
    ),
    Indicator(
        "educatie_pib",
        "educatie",
        "gov_10a_exp",
        (
            ("unit", "PC_GDP"),
            ("sector", "S13"),
            ("na_item", "TE"),
            ("cofog99", "GF09"),
        ),
        "% din PIB",
    ),
    Indicator("dependenta_varstnici", "pensii", "demo_pjanind", (("indic_de", "OLDDEP1"),), "%"),
    Indicator(
        "speranta_65",
        "pensii",
        "demo_mlexpec",
        (
            ("sex", "T"),
            ("age", "Y65"),
            ("unit", "YR"),
        ),
        "ani",
    ),
    Indicator(
        "somaj",
        "economie",
        "une_rt_a",
        (
            ("unit", "PC_ACT"),
            ("age", "Y15-74"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "somaj_tineri",
        "economie",
        "une_rt_a",
        (
            ("unit", "PC_ACT"),
            ("age", "Y15-24"),
            ("sex", "T"),
        ),
        "%",
    ),
    Indicator(
        "ocupare",
        "economie",
        "lfsi_emp_a",
        (
            ("unit", "PC_POP"),
            ("age", "Y20-64"),
            ("sex", "T"),
            ("indic_em", "EMP_LFS"),
        ),
        "%",
    ),
    Indicator(
        "pret_nivel",
        "economie",
        "prc_ppp_ind",
        (
            ("na_item", "PLI_EU27_2020"),
            ("ppp_cat", "A01"),
        ),
        "(UE = 100)",
    ),
    Indicator(
        "pret_alimente",
        "economie",
        "prc_ppp_ind",
        (
            ("na_item", "PLI_EU27_2020"),
            ("ppp_cat", "A0101"),
        ),
        "(UE = 100)",
    ),
    Indicator(
        "dependenta_energie",
        "economie",
        "nrg_ind_id",
        (
            ("siec", "TOTAL"),
            ("unit", "PC"),
        ),
        "%",
    ),
    # Structura consumului gospodăriilor: toate cele 13 grupe, ca părțile să dea întregul.
    *(
        Indicator(
            f"cos_{code.lower()}",
            "saracie",
            "nama_10_cp18",
            (("unit", "PC_TOT"), ("coicop18", code)),
            "%",
        )
        for code in (f"CP{n:02d}" for n in range(1, 14))
    ),
    Indicator(
        "masina_transport",
        "mobilitate",
        "tran_hv_psmod",
        (
            ("unit", "PC"),
            ("vehicle", "CAR"),
        ),
        "%",
    ),
    Indicator(
        "autobuz_transport",
        "mobilitate",
        "tran_hv_psmod",
        (
            ("unit", "PC"),
            ("vehicle", "BUS_TOT"),
        ),
        "%",
    ),
    Indicator(
        "tren_transport",
        "mobilitate",
        "tran_hv_psmod",
        (
            ("unit", "PC"),
            ("vehicle", "TRN"),
        ),
        "%",
    ),
    Indicator(
        "fara_masina",
        "mobilitate",
        "ilc_mddu05",
        (
            ("hhcomp", "TOTAL"),
            ("rskpovth", "TOTAL"),
            ("unit", "PC"),
        ),
        "%",
    ),
    Indicator(
        "masini_vechi",
        "mobilitate",
        "road_eqs_carage",
        (
            ("unit", "NR"),
            ("age", "Y_GT20"),
        ),
        "%",
        total=(
            ("unit", "NR"),
            ("age", "TOTAL"),
        ),
    ),
    Indicator(
        "masini_electrice",
        "mobilitate",
        "road_eqs_carpda",
        (
            ("unit", "NR"),
            ("mot_nrg", "ELC"),
            ("leg_form", "TOTAL"),
        ),
        "%",
        total=(
            ("unit", "NR"),
            ("mot_nrg", "TOTAL"),
            ("leg_form", "TOTAL"),
        ),
    ),
)

BY_ID = {i.id: i for i in INDICATORS}


def build_url(ind: Indicator, filters: tuple[tuple[str, str], ...] | None = None) -> str:
    params: list[tuple[str, str]] = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", SINCE)]
    params += list(ind.filters if filters is None else filters)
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


def share(part: dict, total: dict) -> dict[str, dict[str, list]]:
    """Ponderea în procente, numai unde există și partea, și întregul."""
    out: dict[str, dict[str, list]] = {}
    for geo, years in part.items():
        for year, (value, flag) in years.items():
            whole = total.get(geo, {}).get(year, [None])[0]
            if value is None or whole is None or Decimal(whole) == 0:
                continue
            pct = (Decimal(value) * 100 / Decimal(whole)).quantize(Decimal("0.1"))
            out.setdefault(geo, {})[year] = [_text(pct), flag]
    if "RO" not in out:
        raise JsonStatError("pondere fără valori pentru România")
    return out


def entry(
    ind: Indicator,
    content: bytes | dict[str, Any],
    meta: dict,
    total: bytes | dict[str, Any] | None = None,
) -> dict:
    series = series_of(ind, content)
    if ind.total:
        if total is None:
            raise JsonStatError(f"{ind.id}: lipsește numitorul")
        series = share(series, series_of(ind, total))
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
