"""TED: anunțurile de atribuire publicate de autoritățile din România (API v3, căutare).

Ce se poate spune corect din câmpurile căutării:
- valoarea anunțului (BT-161, `result-value-notice`) = valoarea contractelor atribuite prin
  anunț; valoarea maximă a acordurilor-cadru (BT-118, `framework-value-notice`) e altă
  măsură și nu se adună cu ea;
- câștigătorii anunțului (`winner-*`), fără suma fiecăruia: căutarea nu leagă loturile
  de câștigători, deci nu atribuim valoarea anunțului niciunui câștigător.

Numele și codurile părților vin ca liste separate: numele se repetă pe loturi, codurile
sunt unice, iar ordinea lor NU corespunde (verificat pe anunțuri reale: același CUI ar
primi nume diferite). Le legăm doar când anunțul are exact un nume și un cod; numele
unui CUI din anunțurile cu mai mulți câștigători vine din aceste perechi sigure.

Formularele eForms sunt obligatorii din 25 octombrie 2023; citim de la 2024 încolo, ca
toate anunțurile să aibă aceleași câmpuri.
"""

from __future__ import annotations

import calendar
import json
import re
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation

SOURCE_ID = "ted-ro"
URL = "https://api.ted.europa.eu/v3/notices/search"
NOTICE_TYPES = ("can-standard", "can-social", "can-desg", "can-tran")
FIELDS = [
    "publication-number",
    "publication-date",
    "notice-type",
    "procedure-type",
    "buyer-name",
    "buyer-identifier",
    "winner-name",
    "winner-identifier",
    "winner-country",
    "result-value-notice",
    "result-value-cur-notice",
    "framework-value-notice",
    "framework-value-cur-notice",
    "classification-cpv",
]
PAGE_SIZE = 250
MIN_INTERVAL = 1.0  # secunde între cereri
RETRY_WAITS = (15, 45, 120, 300)  # secunde, la 429 sau erori de server
FIRST_YEAR = 2024

# Corpul cererii → (răspunsul JSON, fetch_id): fetch_id e hash-ul paginii, cum apare în registru.
Fetch = Callable[[dict], tuple[dict, str]]


class TedError(RuntimeError):
    pass


def month_query(year: int, month: int) -> str:
    last = calendar.monthrange(year, month)[1]
    types = " ".join(NOTICE_TYPES)
    return (
        f"buyer-country=ROU AND notice-type IN ({types}) "
        f"AND publication-date>={year}{month:02d}01 "
        f"AND publication-date<={year}{month:02d}{last:02d}"
    )


def request_body(query: str, page: int) -> dict:
    return {
        "query": query,
        "fields": FIELDS,
        "limit": PAGE_SIZE,
        "page": page,
        "paginationMode": "PAGE_NUMBER",
        "scope": "ALL",
    }


CUI_RE = re.compile(r"^(?:RO)?\s*0*(\d{2,10})$", re.I)


def ro_cui(raw: str | None) -> str | None:
    """„RO 11080242” / „ro11080242” / „11080242” → „11080242”; altceva → None."""
    if not raw:
        return None
    m = CUI_RE.match(re.sub(r"[\s.\-]", "", raw.strip()))
    return m.group(1) if m else None


def _names(v: object) -> list[str]:
    """Numele vin pe limbi ({"ron": [...], "eng": [...]}); preferăm româna."""
    if isinstance(v, dict):
        for lang in ("ron", "eng"):
            if v.get(lang):
                return [str(x).strip() for x in v[lang]]
        for vals in v.values():
            return [str(x).strip() for x in vals]
        return []
    if isinstance(v, list):
        return [str(x).strip() for x in v]
    return [str(v).strip()] if v else []


def _list(v: object) -> list[str]:
    if v is None:
        return []
    if isinstance(v, list):
        return [str(x) for x in v]
    return [str(v)]


def _single(v: object, what: str, signals: list[str], pub: str) -> str | None:
    vals = list(dict.fromkeys(_list(v)))
    if len(vals) > 1:
        signals.append(f"{pub}: {what} are mai multe valori {vals}; lăsat gol")
        return None
    return vals[0] if vals else None


def _money(v: str | None, pub: str, signals: list[str]) -> str | None:
    if v is None:
        return None
    try:
        d = Decimal(v)
    except InvalidOperation:
        signals.append(f"{pub}: valoare ilizibilă {v!r}")
        return None
    if d < 0:
        signals.append(f"{pub}: valoare negativă {v}")
        return None
    s = format(d.quantize(Decimal("0.01")), "f")
    return s[:-3] if s.endswith(".00") else s


@dataclass
class Parties:
    """Părțile unui anunț, așa cum vin: nume unice (în ordinea apariției) și coduri."""

    names: list[str]
    ids: list[str]  # CUI normalizat pentru România, altfel codul brut
    all_ro: bool  # toate codurile sunt CUI românești


@dataclass
class Notice:
    pub: str
    date: str  # AAAA-LL-ZZ
    type: str
    procedure: str | None
    buyers: Parties
    winners: Parties
    value: str | None
    currency: str | None
    framework_value: str | None
    framework_currency: str | None
    cpv: list[str] = field(default_factory=list)
    # Chitanța paginii din registru (fetch_id); None dacă anunțul nu vine dintr-o descărcare.
    fetch_id: str | None = None


def _parties(names: list[str], ids: list[str], countries: list[str] | None) -> Parties:
    """Țările vin tot ca listă separată, deci un cod e tratat ca CUI doar dacă toate
    țările anunțului sunt România (sau țara lipsește, ca la cumpărători)."""
    uniq_names = list(dict.fromkeys(n for n in names if n))
    foreign = bool(set(countries or []) - {"ROU"})
    out_ids: list[str] = []
    all_ro = not foreign
    for raw in dict.fromkeys(ids):
        cui = None if foreign else ro_cui(raw)
        if cui is None:
            all_ro = False
        out_ids.append(cui or raw.strip())
    return Parties(names=uniq_names, ids=list(dict.fromkeys(out_ids)), all_ro=all_ro)


def parse_notice(n: dict, signals: list[str], fetch_id: str | None = None) -> Notice:
    pub = str(n["publication-number"])
    date = str(n.get("publication-date", ""))[:10]
    buyers = _parties(_names(n.get("buyer-name")), _list(n.get("buyer-identifier")), None)
    winners = _parties(
        _names(n.get("winner-name")),
        _list(n.get("winner-identifier")),
        _list(n.get("winner-country")) or None,
    )
    value = _money(_single(n.get("result-value-notice"), "valoarea", signals, pub), pub, signals)
    cur = _single(n.get("result-value-cur-notice"), "moneda", signals, pub)
    fvalue = _money(
        _single(n.get("framework-value-notice"), "valoarea acordului-cadru", signals, pub),
        pub,
        signals,
    )
    fcur = _single(n.get("framework-value-cur-notice"), "moneda acordului-cadru", signals, pub)
    if value is not None and cur is None:
        signals.append(f"{pub}: valoare fără monedă; lăsată goală")
        value = None
    if fvalue is not None and fcur is None:
        signals.append(f"{pub}: valoare de acord-cadru fără monedă; lăsată goală")
        fvalue = None
    return Notice(
        pub=pub,
        date=date,
        type=str(n.get("notice-type", "")),
        procedure=_single(n.get("procedure-type"), "procedura", signals, pub),
        buyers=buyers,
        winners=winners,
        value=value,
        currency=cur,
        framework_value=fvalue,
        framework_currency=fcur,
        cpv=sorted(set(_list(n.get("classification-cpv")))),
        fetch_id=fetch_id,
    )


def names_by_cui(notices: list[Notice], which: str) -> dict[str, str]:
    """CUI → nume, doar din anunțurile cu exact un nume și un CUI (pereche sigură).

    Același CUI poate apărea scris diferit; păstrăm forma cea mai frecventă.
    """
    seen: dict[str, Counter[str]] = defaultdict(Counter)
    for n in notices:
        p: Parties = getattr(n, which)
        if len(p.names) == 1 and len(p.ids) == 1 and p.all_ro:
            seen[p.ids[0]][p.names[0]] += 1
    return {cui: c.most_common(1)[0][0] for cui, c in seen.items()}


def resolve(p: Parties, known: dict[str, str]) -> tuple[list[tuple[str | None, str | None]], str]:
    """Lista finală de părți (CUI, nume) și cum a fost obținută.

    - „pereche”: un nume și un CUI;
    - „cui”: toate codurile sunt CUI românești, cel puțin la fel de multe ca numele: păstrăm
      CUI-urile (identitatea sigură), cu numele cunoscute din perechi sigure, altfel fără nume;
    - „nume”: altfel, doar numele, fără coduri.
    """
    if len(p.names) == 1 and len(p.ids) == 1 and p.all_ro:
        return [(p.ids[0], p.names[0])], "pereche"
    if p.ids and p.all_ro and len(p.ids) >= len(p.names):
        return [(cui, known.get(cui)) for cui in p.ids], "cui"
    return [(None, name) for name in p.names], "nume"


def fetch_month(fetch: Fetch, year: int, month: int) -> list[tuple[dict, str]]:
    """Toate anunțurile unei luni, pagină cu pagină, fiecare cu fetch_id-ul paginii din care vine.

    Numărul de anunțuri trebuie să bată cu totalul căutării, altfel luna e considerată căzută.
    """
    query = month_query(year, month)
    out: list[tuple[dict, str]] = []
    page = 1
    total = None
    while True:
        data, fetch_id = fetch(request_body(query, page))
        if "notices" not in data:
            raise TedError(f"{year}-{month:02d} p{page}: răspuns fără „notices”")
        total = int(data.get("totalNoticeCount", 0))
        out += [(n, fetch_id) for n in data["notices"]]
        if len(out) >= total or not data["notices"]:
            break
        page += 1
    if len(out) != total:
        raise TedError(f"{year}-{month:02d}: {len(out)} anunțuri citite, totalul spune {total}")
    return out


def parse_json(content: bytes) -> dict:
    # Sumele rămân exacte: niciun număr nu trece prin float.
    return json.loads(content, parse_float=Decimal)


def web_snapshot(
    notices: list[Notice], meta: dict, receipts: dict[str, dict] | None = None
) -> tuple[dict, Counter[str]]:
    """Format compact pentru site: tabele de părți, descărcările (chitanțe) și rânduri cu indici.

    `receipts` e fetch_id → {url, fetchedAt, status, license}, din registrul descărcărilor.
    Fiecare rând are indicele descărcării din care vine, ca fiecare cifră să aibă chitanță.
    """
    receipts = receipts or {}
    known = {"buyers": names_by_cui(notices, "buyers"), "winners": names_by_cui(notices, "winners")}
    tables: dict[str, dict[tuple[str | None, str], int]] = {"buyers": {}, "winners": {}}
    lists: dict[str, list[list[str | None]]] = {"buyers": [], "winners": []}
    stats: Counter[str] = Counter()

    def idx(which: str, cui: str | None, name: str | None) -> int:
        key = (cui, "") if cui else (None, (name or "").upper())
        table = tables[which]
        if key not in table:
            table[key] = len(lists[which])
            lists[which].append([cui, known[which].get(cui, name) if cui else name])
        return table[key]

    fetch_idx: dict[str, int] = {}
    fetches: list[dict] = []

    def fidx(fetch_id: str | None) -> int | None:
        if not fetch_id:
            return None
        if fetch_id not in fetch_idx:
            fetch_idx[fetch_id] = len(fetches)
            fetches.append({"id": fetch_id, **receipts.get(fetch_id, {})})
        return fetch_idx[fetch_id]

    rows = []
    seen: set[str] = set()
    for n in sorted(notices, key=lambda n: (n.date, n.pub)):
        if n.pub in seen:
            continue
        seen.add(n.pub)
        refs = {}
        for which in ("buyers", "winners"):
            parties, how = resolve(getattr(n, which), known[which])
            stats[f"{which}:{how}"] += 1
            refs[which] = [idx(which, c, nm) for c, nm in parties]
        rows.append(
            [
                n.pub,
                n.date,
                n.type,
                n.procedure,
                refs["buyers"],
                refs["winners"],
                n.value,
                n.currency,
                n.framework_value,
                n.framework_currency,
                sorted({c[:2] for c in n.cpv if len(c) >= 2}),
                fidx(n.fetch_id),
            ]
        )
    snap = {
        "sourceId": SOURCE_ID,
        **meta,
        "columns": [
            "pub",
            "date",
            "type",
            "procedure",
            "buyers",
            "winners",
            "value",
            "currency",
            "frameworkValue",
            "frameworkCurrency",
            "cpvDivisions",
            "fetch",
        ],
        "buyers": lists["buyers"],
        "winners": lists["winners"],
        "fetches": fetches,
        "notices": rows,
    }
    return snap, stats
