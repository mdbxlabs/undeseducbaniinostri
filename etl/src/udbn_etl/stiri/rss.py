"""Titlurile presei românești din fluxurile RSS publice, clasificate pe temele site-ului.

Păstrăm doar titlul, legătura, data și publicația: nu copiem textul articolelor. Nu judecăm
știrile; le punem alături de datele oficiale pe aceeași temă, ca cititorul să compare singur.
Clasificarea pe teme e după cuvinte din titlu (reguli simple, verificabile), nu după un model.
"""

from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime

from defusedxml import ElementTree as ET

SOURCE_ID = "presa-rss"
KEEP_DAYS = 60
MAX_ITEMS = 2000


@dataclass(frozen=True)
class Feed:
    id: str
    name: str
    url: str


FEEDS: tuple[Feed, ...] = (
    Feed("realitatea", "Realitatea.net", "https://www.realitatea.net/rss"),
    Feed("digi24", "Digi24", "https://www.digi24.ro/rss"),
    Feed("hotnews", "HotNews", "https://hotnews.ro/feed"),
    Feed("g4media", "G4Media", "https://www.g4media.ro/feed"),
    Feed("zf", "Ziarul Financiar", "https://www.zf.ro/rss"),
    Feed("economica", "Economica.net", "https://www.economica.net/feed"),
    Feed("profit", "Profit.ro", "https://www.profit.ro/rss"),
    Feed("libertatea", "Libertatea", "https://www.libertatea.ro/rss"),
    Feed("recorder", "Recorder", "https://recorder.ro/feed/"),
)

# Tema → expresii regulate peste titlul normalizat (fără diacritice, litere mici, punctuația
# înlocuită cu spațiu), potrivite pe cuvinte întregi. Formele sunt scrise explicit: „pensi”
# ar prinde și „un pensionar rus”, „senat” orice știre despre un senator, „datori” și
# „datorită”. O temă se dă doar când titlul vorbește despre politica publică respectivă.
TOPICS: dict[str, tuple[str, ...]] = {
    "buget": (
        r"buget\w*",
        r"deficit\w*",
        r"rectificar\w*",
        r"cheltuieli(le)? (publice|statului)",
    ),
    "datorie": (
        r"datori(a|ei|ile|ilor|i) (public(a|e)|tarii|romaniei|statului|externa|externe)",
        r"imprumut\w*",
        r"titluri(le)? de stat",
        r"obligatiuni\w*",
        r"rating\w*",
    ),
    "taxe": (
        r"tva\w*",
        r"impozit\w*",
        r"tax(a|e|ele|ei|elor)",
        r"accize\w*",
        r"anaf",
        r"fiscal\w*",
    ),
    "fonduri-ue": (
        r"pnrr",
        r"fonduri(le|lor)? (europene|ue)",
        r"coeziune\w*",
    ),
    "achizitii": (
        r"licitati\w*",
        r"achizitii(le|lor)? publice",
        r"achizitie publica",
        r"sicap",
        r"seap",
        r"contract(ul|e|ele)? de (lucrari|servicii|furnizare|achizitie)",
    ),
    "drumuri": (
        r"autostra\w*",
        r"cnair",
        r"drum(ul|uri|urile|urilor)? expres\w*",
        r"(centura|centurii|varianta|variantei) ocolitoare",
    ),
    "carburanti": (
        r"benzin\w*",
        r"motorin\w*",
        r"carburant\w*",
        r"pret(ul|urile) la pompa",
    ),
    "pensii": (
        r"pensii(le|lor)?",
        r"pensia",
        r"pensiei",
        r"pensionari(i|lor)?",
        r"pensionare(a|ii)?",
        r"punct(ul)? de pensie",
    ),
    "sanatate": (
        r"spital\w*",
        r"sanatat\w*",
        r"cnas",
        r"medicament\w*",
    ),
    "educatie": (
        r"scoal\w*",
        r"scoli\w*",
        r"educati\w*",
        r"profesor\w*",
        r"elev(i|ii|ilor)",
        r"bacalaureat\w*",
    ),
    "inflatie": (
        r"inflati\w*",
        r"preturi(le|lor)?",
        r"scumpir\w*",
        r"ieftinir\w*",
    ),
    "legi": (
        r"lege(a)?",
        r"legii",
        r"legi(le|lor)?",
        r"legislati\w*",
        r"proiect(ul|e|ele)? de lege",
        r"ordonant\w*",
        r"oug",
        r"ccr",
        r"curtea constitutionala",
        r"promulga\w*",
        r"(parlamentul|senatul|camera deputatilor) a (adoptat|votat|aprobat|respins)",
    ),
    "localitati": (
        r"primar(ul|ului|ii|ilor)",
        r"primari(a|ei|ile|ilor)",
        r"consiliul(ui)? (local|judetean)",
        r"cgmb",
    ),
}

_PATTERNS: dict[str, re.Pattern[str]] = {
    topic: re.compile(r"(?<![a-z0-9])(?:" + "|".join(words) + r")(?![a-z0-9])")
    for topic, words in TOPICS.items()
}


def plain(s: str) -> str:
    t = unicodedata.normalize("NFKD", s.replace("ş", "ș").replace("ţ", "ț"))
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


# Expresii fixe care conțin cuvintele unei teme fără să fie despre ea.
_IDIOMS = re.compile(r"(?<![a-z0-9])(in )?afara legii(?![a-z0-9])")


def topics_of(title: str) -> list[str]:
    t = _IDIOMS.sub(" ", plain(title))
    return [topic for topic, rx in _PATTERNS.items() if rx.search(t)]


def _date(raw: str | None) -> str | None:
    if not raw:
        return None
    raw = raw.strip()
    try:
        d = parsedate_to_datetime(raw)
    except (TypeError, ValueError, IndexError):
        try:
            d = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except ValueError:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=UTC)
    return d.astimezone(UTC).isoformat(timespec="minutes")


def _text(el) -> str:
    return "".join(el.itertext()).strip() if el is not None else ""


def parse_feed(feed: Feed, content: bytes) -> list[dict]:
    """Articolele unui flux RSS 2.0 sau Atom: titlu, legătură, dată. Fără conținut."""
    root = ET.fromstring(content)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    out: list[dict] = []
    items = root.findall("./channel/item") or root.findall("a:entry", ns)
    for it in items:
        title = _text(it.find("title")) or _text(it.find("a:title", ns))
        link = _text(it.find("link"))
        if not link:
            le = it.find("a:link", ns)
            link = le.get("href", "") if le is not None else ""
        date = _date(
            _text(it.find("pubDate"))
            or _text(it.find("a:published", ns))
            or _text(it.find("a:updated", ns))
        )
        title = re.sub(r"\s+", " ", title).strip()
        if not title or not link.startswith(("http://", "https://")):
            continue
        out.append(
            {
                "id": hashlib.sha256(link.encode()).hexdigest()[:16],
                "feed": feed.id,
                "title": title[:300],
                "url": link,
                "date": date,
                "topics": topics_of(title),
            }
        )
    return out


def merge(previous: list[dict], fresh: list[dict], now: datetime) -> list[dict]:
    """Articolele noi peste cele deja păstrate (același id = același articol), fără cele mai
    vechi de KEEP_DAYS zile și doar cele cu cel puțin o temă; cele mai noi primele.
    Temele se recalculează din titlu și pentru cele păstrate, ca o regulă corectată să se
    aplice imediat întregii liste, nu doar titlurilor noi."""
    cutoff = (now - timedelta(days=KEEP_DAYS)).isoformat(timespec="minutes")
    by_id = {x["id"]: x for x in previous}
    for x in fresh:
        by_id[x["id"]] = {**by_id.get(x["id"], {}), **x}
    for k, x in by_id.items():
        if "title" in x:
            by_id[k] = {**x, "topics": topics_of(x["title"])}
    kept = [x for x in by_id.values() if x["topics"] and (x["date"] or "") >= cutoff]
    kept.sort(key=lambda x: (x["date"] or "", x["id"]), reverse=True)
    return kept[:MAX_ITEMS]


def web_snapshot(items: list[dict], feeds: dict[str, dict], fetched_at: str) -> dict:
    return {
        "sourceId": SOURCE_ID,
        "fetchedAt": fetched_at,
        "keepDays": KEEP_DAYS,
        "feeds": feeds,
        "topics": list(TOPICS),
        "items": items,
    }
