"""Pipeline: bugete locale pe UAT (toți anii disponibili) + populație + legături."""

from __future__ import annotations

import html as htmllib
import re
import sys
from decimal import Decimal
from urllib.parse import urljoin

from ..ledger import Ledger
from . import legare, populatie, uat

FILE_LINK_RE = re.compile(
    r'href="([^"]*venituri_si_cheltuieli_uat/[^"]+\.xlsx)"[^>]*>(.*?)</a', re.I | re.S
)
YEAR_RE = re.compile(r"Anul\s+(\d{4})")
OLD_HOST = re.compile(r"^https?://(www\.)?dpfbl\.mdrap\.ro", re.I)
NEW_HOST = "https://dpfbl.mdlpa.ro"

# Rândurile păstrate în instantaneul pentru site (în lei).
WEB_KEYS = [
    "venituri.total",
    "venituri.49.90",  # venituri proprii
    "venituri.04.02.01",  # cote defalcate din impozitul pe venit
    "venituri.11.02.06",  # TVA pentru echilibrare
    "venituri.42.02",  # subvenții de la bugetul de stat
    "venituri.45.02",  # bani UE (plăți efectuate)
    "venituri.48.02",  # bani UE (cadrul financiar 2021-2027)
    "economic.total",
    "economic.10",
    "economic.20",
    "economic.30",
    "economic.57",
    "economic.70",
    "functional.50.02",
    "functional.59.02",
    "functional.65.02",
    "functional.66.02",
    "functional.67.02",
    "functional.68.02",
    "functional.70.02",
    "functional.74.02",
    "functional.80.02",
    "functional.81.02",
    "functional.83.02",
    "functional.84.02",
    "functional.87.02",
]


def list_files(html: str, base: str) -> list[tuple[int, str]]:
    out: dict[int, str] = {}
    for href, text in FILE_LINK_RE.findall(html):
        m = YEAR_RE.search(htmllib.unescape(re.sub(r"<[^>]+>", " ", text)))
        if not m:
            continue
        url = OLD_HOST.sub(NEW_HOST, urljoin(base, htmllib.unescape(href)))
        out.setdefault(int(m.group(1)), url)
    return sorted(out.items())


def _money(v: Decimal | None) -> str | None:
    if v is None:
        return None
    s = format(v.quantize(Decimal("0.01")), "f")
    return s[:-3] if s.endswith(".00") else s


SMALL_WORDS = {"de", "din", "la", "pe", "cu", "si", "al", "lui", "sub"}


def display_name(raw: str) -> str:
    """„MUNICIPIUL BAIA DE ARIES” → „Baia de Aries”; „CHISINEU-CRIS” → „Chisineu-Cris”."""
    n = re.sub(r"\s+", " ", raw).strip()
    n = re.sub(r"^(MUNICIPIUL|ORAS(UL)?|COMUNA|BUCURESTI)\s+", "", n, flags=re.I)
    n = re.sub(r"\s*-\s*", "-", n.lower())
    words = re.split(r"([ -])", n)
    out = []
    for i, w in enumerate(words):
        out.append(w if (w in SMALL_WORDS and i > 0) or not w.isalpha() else w.capitalize())
    return "".join(out)


BUCHAREST_SIRUTA = "179132"  # municipiul București în TEMPO (sectoarele nu au serii anuale)


def population_by_year(
    ent: dict, tempo: dict[str, dict[str, int]], years: list[str]
) -> dict[str, int] | None:
    """Populația la 1 ianuarie a fiecărui an bugetar, din INS TEMPO; doar ani existenți."""
    if ent["kind"] == "judet":
        return None
    key = BUCHAREST_SIRUTA if ent["id"].startswith("PMB-") else ent["siruta"]
    series = tempo.get(key or "")
    if not series:
        return None
    out = {y: int(series[y]) for y in years if series.get(y)}
    return out or None


def run(
    ledger: Ledger, years: set[int] | None, log=print, tempo: dict | None = None
) -> tuple[dict, list[str], int]:
    """Întoarce (instantaneu pentru site, semnale, număr de erori).

    `tempo`: ieșirea comenzii populatie-tempo (cu `sha256`), pentru populația pe ani.
    Unde lipsește, rămâne populația din fișierul MDLPA, iar site-ul spune asta.
    """
    signals: list[str] = []
    errors = 0

    pop_receipt, pop_page = ledger.fetch(populatie.SOURCE_ID, populatie.PAGE_URL, suffix=".html")
    if pop_page is None:
        raise RuntimeError(f"pagina populației: {pop_receipt.error}")
    candidates = sorted(
        (int(y), OLD_HOST.sub(NEW_HOST, urljoin(populatie.PAGE_URL, htmllib.unescape(h))))
        for h, y in populatie.FILE_RE.findall(pop_page.decode("utf-8", "replace"))
    )
    if not candidates:
        raise RuntimeError("nu am găsit fișierul PDOM_SIRUTA*.xlsx")
    pop_url = candidates[-1][1]
    pop_file_receipt, pop_content = ledger.fetch(populatie.SOURCE_ID, pop_url, suffix=".xlsx")
    if pop_content is None:
        raise RuntimeError(f"populație: {pop_file_receipt.error}")
    pop_year, localities = populatie.parse(pop_content)
    log(f"populație {pop_year}: {len(localities)} UAT-uri")

    page_receipt, page = ledger.fetch(uat.SOURCE_ID, uat.LISTING_URL, suffix=".html")
    if page is None:
        raise RuntimeError(f"pagina bugetelor locale: {page_receipt.error}")
    files = list_files(page.decode("utf-8", "replace"), uat.LISTING_URL)
    if years:
        files = [(y, u) for y, u in files if y in years]
    log(f"{len(files)} fișiere anuale: {[y for y, _ in files]}")

    files = sorted(files)  # anii vechi (cu SIRUTA) întâi
    entities: dict[str, dict] = {}
    # nume din sursă → id, pentru UAT-urile nelegate la populație într-un an
    source_names: dict[tuple[str, str, str], str] = {}
    by_year: dict[str, dict[str, list[str | None]]] = {}
    files_meta: dict[str, dict] = {}
    for year, url in files:
        receipt, content = ledger.fetch(uat.SOURCE_ID, url, suffix=".xlsx")
        if content is None:
            log(f"EROARE descărcare {year}: {receipt.error}")
            errors += 1
            continue
        try:
            wb = uat.parse(content)
        except uat.UatFormatError as exc:
            log(f"EROARE format {year}: {exc}")
            errors += 1
            continue
        if wb.year != year:
            signals.append(f"{url}: fișierul spune anul {wb.year}, linkul {year}")
        problems = uat.check(wb)
        signals += [f"{year}: {p}" for p in problems + wb.signals]
        records = wb.records()
        res = legare.link(records, localities)
        signals += [f"{year}: {s}" for s in res.signals]
        signals += [f"{year}: UAT nelegat: {r.name} ({r.county})" for r in res.unmatched]
        rows: dict[str, list[str | None]] = {}
        for r in records:
            loc = res.links.get(id(r))
            if r.kind == "judet":
                uid = f"CJ-{r.county}"
                name, kind, siruta, pop = f"Consiliul Județean {r.county}", "judet", None, None
            elif loc is not None:
                uid = loc.siruta or f"PMB-{loc.county}"
                name, kind, siruta, pop = (
                    display_name(loc.name),
                    loc.kind,
                    loc.siruta or None,
                    loc.population,
                )
            elif (key := (r.county, r.kind, legare.skeleton(r.name))) in source_names:
                uid = source_names[key]
                signals.append(f"{year}: {r.name} ({r.county}) legat prin numele din alt an")
                name, kind, siruta, pop = "", r.kind, None, None
            else:
                uid = f"CUI-{r.cui}" if r.cui else f"SIR-{r.siruta}"
                name, kind, siruta, pop = display_name(r.name), r.kind, r.siruta, None
            if r.kind != "judet":
                source_names.setdefault((r.county, r.kind, legare.skeleton(r.name)), uid)
            ent = entities.setdefault(
                uid,
                {
                    "id": uid,
                    "name": name,
                    "county": r.county,
                    "kind": kind,
                    "siruta": siruta,
                    "cui": None,
                    "population": pop,
                },
            )
            if r.cui:
                ent["cui"] = r.cui
            if uid in rows:
                signals.append(f"{year}: două rânduri pentru {uid} ({r.name})")
                continue
            rows[uid] = [_money(r.values.get(k)) for k in WEB_KEYS]
        by_year[str(year)] = rows
        files_meta[str(year)] = {
            "url": url,
            "sha256": receipt.sha256,
            "fetchedAt": receipt.fetched_at,
            "layout": wb.layout,
            "period": f"{wb.year}-{wb.month:02d}",
        }
        log(f"{year}: {len(rows)} rânduri, {len(problems)} probleme, {len(res.unmatched)} nelegate")

    by_year_meta = None
    if tempo:
        series = tempo.get("population", {})
        budget_years = sorted(by_year)
        missing = []
        linked = 0
        for ent in entities.values():
            pby = population_by_year(ent, series, budget_years)
            if pby:
                ent["populationByYear"] = pby
                linked += 1
            elif ent["kind"] != "judet":
                missing.append(ent["id"])
        if missing:
            signals.append(f"fără populație pe ani (INS TEMPO): {', '.join(sorted(missing))}")
        by_year_meta = {
            "sourceId": "insse-tempo",
            "matrix": tempo.get("matrix", "POP107D"),
            "reference": tempo.get("reference"),
            "fetchedAt": tempo.get("fetchedAt"),
            "sha256": tempo["sha256"],
        }
        log(f"populație pe ani: {linked} entități, {len(missing)} fără")

    snapshot = {
        "sourceId": uat.SOURCE_ID,
        "unit": "lei",
        "keys": WEB_KEYS,
        "population": {
            "year": pop_year,
            "url": pop_url,
            "sha256": pop_file_receipt.sha256,
            "sourceId": populatie.SOURCE_ID,
            "byYear": by_year_meta,
        },
        "files": files_meta,
        "entities": sorted(entities.values(), key=lambda e: (e["county"], e["kind"], e["name"])),
        "years": by_year,
        "signals": signals,
    }
    if not by_year:
        print("niciun an citit", file=sys.stderr)
    return snapshot, signals, errors
