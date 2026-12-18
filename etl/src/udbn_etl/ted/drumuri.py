"""Contractele de drumuri și autostrăzi ale companiei naționale de drumuri (CNAIR, fostă CNADNR)
din setul TED CSV al Uniunii Europene (anunțuri de atribuire, câte un fișier pe an).

Sursa: https://data.europa.eu/data/datasets/ted-csv. Fiecare rând al fișierului e o atribuire
(un lot câștigat de un ofertant). Păstrăm doar autoritatea de drumuri din România și codurile CPV
de lucrări de drumuri și poduri, proiectare și supraveghere.

Ce nu face: nu leagă contractele de tronsoane (asta cere verificarea unui om) și nu spune cât
s-a plătit efectiv: valoarea e cea de la atribuire, convertită în euro de Oficiul pentru
Publicații. Anii fără fișier apar ca „lipsă”, niciodată ca zero.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
import zipfile
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

SOURCE_ID = "ted-csv"
DATASET_URL = "https://data.europa.eu/api/hub/search/datasets/ted-csv"
FIRST_YEAR = 2008

# Numele sub care a apărut compania de drumuri, fără diacritice și cu litere mari.
BUYER_MARKERS = (
    "INFRASTRUCTURII RUTIERE",
    "AUTOSTRAZI SI DRUMURI NATIONALE",
    "INVESTITII RUTIERE",
    "CNAIR",
    "CNADNR",
)
BUYER_IDS = {"16054368"}  # CUI-ul CNAIR (fost CNADNR)

CPV_PREFIXES = {
    "45233": "lucrari",  # drumuri, autostrăzi
    "45221": "lucrari",  # poduri, tuneluri
    "71311": "servicii",  # consultanță în inginerie civilă
    "71320": "servicii",  # proiectare
    "71322": "servicii",  # proiectare de drumuri și poduri
    "71520": "servicii",  # supravegherea lucrărilor
}

COLUMNS = {
    "id": ("ID_NOTICE_CAN",),
    "url": ("TED_NOTICE_URL",),
    "year": ("YEAR",),
    "date": ("DT_DISPATCH", "DT_AWARD"),
    "country": ("ISO_COUNTRY_CODE",),
    "buyer": ("CAE_NAME",),
    "buyer_id": ("CAE_NATIONALID",),
    "cpv": ("CPV",),
    "lot": ("LOT_NUMBER",),
    "title": ("TITLE",),
    "offers": ("NUMBER_OFFERS",),
    "value": ("AWARD_VALUE_EURO",),
    "winner": ("WIN_NAME",),
    "winner_id": ("WIN_NATIONALID",),
    "cancelled": ("CANCELLED",),
    "framework": ("B_FRA_AGREEMENT",),
}
REQUIRED = ("id", "country", "buyer", "cpv", "value", "winner")


class DrumuriError(ValueError):
    pass


def plain(s: str | None) -> str:
    """Text fără diacritice, cu litere mari și spații simple (pentru comparații)."""
    if not s:
        return ""
    t = unicodedata.normalize("NFKD", s.replace("ş", "ș").replace("ţ", "ț"))
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", t).strip().upper()


def is_road_buyer(name: str | None, national_id: str | None) -> bool:
    digits = re.sub(r"\D", "", national_id or "")
    if digits in BUYER_IDS:
        return True
    n = plain(name).replace(".", "")
    return any(m in n for m in BUYER_MARKERS)


def category(cpv: str | None) -> str | None:
    c = re.sub(r"\D", "", cpv or "")
    for prefix, cat in CPV_PREFIXES.items():
        if c.startswith(prefix):
            return cat
    return None


def motorway_kind(cpv: str | None, title: str | None) -> str | None:
    """„autostrada”, „drum-expres” sau None, după codul CPV sau titlu (semnal, nu clasificare
    oficială: un om confirmă legătura cu un tronson)."""
    c = re.sub(r"\D", "", cpv or "")
    t = plain(title)
    if c.startswith("4523311") or "AUTOSTRAD" in t:
        return "autostrada"
    if "DRUM EXPRES" in t or "DRUMUL EXPRES" in t:
        return "drum-expres"
    return None


def money(raw: str | None) -> str | None:
    """Valoare în euro ca text exact; goală, negativă sau ilizibilă devine None (nu zero)."""
    if raw is None or not raw.strip():
        return None
    try:
        v = Decimal(raw.strip().replace(" ", ""))
    except InvalidOperation:
        return None
    if v <= 0:
        return None
    return format(v.quantize(Decimal("0.01")), "f")


def count(raw: str | None) -> int | None:
    if raw is None or not raw.strip().isdigit():
        return None
    return int(raw.strip())


@dataclass
class Award:
    notice: str
    year: int
    date: str | None
    lot: str | None
    title: str
    cpv: str
    category: str
    kind: str | None
    winner: str | None
    winner_id: str | None
    value_eur: str | None
    offers: int | None
    framework: bool
    url: str | None


def _resolve(header: list[str]) -> dict[str, str]:
    have = {h.strip().upper(): h for h in header}
    out: dict[str, str] = {}
    for key, names in COLUMNS.items():
        for n in names:
            if n in have:
                out[key] = have[n]
                break
    missing = [k for k in REQUIRED if k not in out]
    if missing:
        raise DrumuriError(f"coloane lipsă: {', '.join(missing)} (antet: {', '.join(header[:60])})")
    return out


def _date(raw: str | None) -> str | None:
    """DT_DISPATCH vine ca ZZ/LL/AA sau AAAA-LL-ZZ; altfel None."""
    if not raw:
        return None
    s = raw.strip()
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{2,4})", s)
    if m:
        d, mo, y = m.groups()
        y = f"20{y}" if len(y) == 2 else y
        return f"{y}-{mo}-{d}"
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", s)
    return m.group(0) if m else None


def read_awards(content: bytes, year: int) -> tuple[list[Award], list[str], dict[str, int]]:
    """Atribuirile de drumuri dintr-un fișier anual (zip cu un CSV). Întoarce și antetul și
    câteva numărători, ca jurnalul să arate ce s-a citit."""
    try:
        zf = zipfile.ZipFile(io.BytesIO(content))
    except zipfile.BadZipFile as exc:
        raise DrumuriError(f"{year}: arhiva nu e zip ({exc})") from exc
    names = [n for n in zf.namelist() if n.lower().endswith(".csv")]
    if not names:
        raise DrumuriError(f"{year}: arhiva nu conține niciun CSV")
    out: list[Award] = []
    stats = {"rows": 0, "ro": 0, "buyer": 0, "kept": 0}
    header: list[str] = []
    for name in names:
        with zf.open(name) as fh:
            text = io.TextIOWrapper(fh, encoding="utf-8", errors="replace", newline="")
            sample = text.readline()
            delim = ";" if sample.count(";") > sample.count(",") else ","
            reader = csv.reader(io.StringIO(sample), delimiter=delim)
            header = next(reader)
            cols = _resolve(header)
            dr = csv.DictReader(text, fieldnames=header, delimiter=delim)
            for row in dr:
                stats["rows"] += 1
                if (row.get(cols["country"]) or "").strip().upper() != "RO":
                    continue
                stats["ro"] += 1
                if not is_road_buyer(row.get(cols["buyer"]), row.get(cols.get("buyer_id", ""))):
                    continue
                stats["buyer"] += 1
                if (row.get(cols.get("cancelled", ""), "") or "").strip() == "1":
                    continue
                cpv = re.sub(r"\D", "", row.get(cols["cpv"]) or "")
                cat = category(cpv)
                if cat is None:
                    continue
                title = (row.get(cols.get("title", "")) or "").strip()
                y_raw = (row.get(cols.get("year", "")) or "").strip()
                out.append(
                    Award(
                        notice=(row.get(cols["id"]) or "").strip(),
                        year=int(y_raw) if y_raw.isdigit() else year,
                        date=_date(row.get(cols.get("date", ""))),
                        lot=(row.get(cols.get("lot", "")) or "").strip() or None,
                        title=title,
                        cpv=cpv,
                        category=cat,
                        kind=motorway_kind(cpv, title),
                        winner=(row.get(cols["winner"]) or "").strip() or None,
                        winner_id=re.sub(r"\D", "", row.get(cols.get("winner_id", "")) or "")
                        or None,
                        value_eur=money(row.get(cols["value"])),
                        offers=count(row.get(cols.get("offers", ""))),
                        framework=(row.get(cols.get("framework", "")) or "").strip().upper()
                        in ("Y", "1", "TRUE"),
                        url=(row.get(cols.get("url", "")) or "").strip() or None,
                    )
                )
                stats["kept"] += 1
    return out, header, stats


def year_files(catalog: dict) -> dict[int, str]:
    """Anul → adresa fișierului anual de atribuiri din catalogul data.europa.eu (fără
    variantele marcate „deprecated” și fără fișierele pe mai mulți ani)."""
    result = catalog.get("result", catalog)
    out: dict[int, str] = {}
    for d in result.get("distributions", []):
        title = (d.get("title") or {}).get("en") or ""
        if "deprecated" in title.lower():
            continue
        m = re.fullmatch(r"TED - Contract award notices (\d{4})", title.strip())
        if not m:
            continue
        urls = d.get("download_url") or d.get("access_url") or []
        url = urls[0] if isinstance(urls, list) and urls else urls
        if isinstance(url, str) and url:
            out[int(m.group(1))] = url
    return dict(sorted(out.items()))


def web_snapshot(awards: list[Award], years: dict[int, dict], meta: dict) -> dict:
    """Format compact pentru site: câștigătorii într-un tabel, rândurile cu indici."""
    winners: dict[tuple[str | None, str], int] = {}
    wl: list[list[str | None]] = []

    def widx(a: Award) -> int | None:
        if not a.winner and not a.winner_id:
            return None
        key = (a.winner_id, "") if a.winner_id else (None, plain(a.winner))
        if key not in winners:
            winners[key] = len(wl)
            wl.append([a.winner_id, a.winner])
        return winners[key]

    seen: set[tuple] = set()
    rows = []
    for a in sorted(awards, key=lambda a: (a.year, a.date or "", a.notice, a.lot or "")):
        k = (a.notice, a.lot, a.winner_id or plain(a.winner), a.value_eur)
        if k in seen:
            continue
        seen.add(k)
        rows.append(
            [
                a.notice,
                a.year,
                a.date,
                a.lot,
                a.title,
                a.cpv,
                a.category,
                a.kind,
                widx(a),
                a.value_eur,
                a.offers,
                a.framework,
                a.url,
            ]
        )
    return {
        "sourceId": SOURCE_ID,
        **meta,
        "currency": "EUR",
        "years": {str(y): v for y, v in sorted(years.items())},
        "winners": wl,
        "columns": [
            "notice",
            "year",
            "date",
            "lot",
            "title",
            "cpv",
            "category",
            "kind",
            "winner",
            "valueEur",
            "offers",
            "framework",
            "url",
        ],
        "rows": rows,
    }
