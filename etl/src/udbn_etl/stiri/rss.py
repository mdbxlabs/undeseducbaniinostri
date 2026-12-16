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

# Tema → fragmente de cuvinte (fără diacritice, litere mici), potrivite la început de cuvânt.
TOPICS: dict[str, tuple[str, ...]] = {
    "buget": ("buget", "deficit", "rectificar", "cheltuieli publice", "cheltuielile statului"),
    "datorie": ("datori", "imprumut", "titluri de stat", "obligatiuni", "rating"),
    "taxe": ("tva", "impozit", "taxe", "taxa ", "accize", "anaf", "fiscal"),
    "fonduri-ue": ("pnrr", "fonduri europene", "fonduri ue", "fondurile europene", "coeziune"),
    "achizitii": ("licitati", "achizitii publice", "achizitie publica", "sicap", "contract de"),
    "drumuri": ("autostra", "cnair", "drum expres", "drumul expres", "drumuri expres", "centura"),
    "carburanti": ("benzin", "motorin", "carburant", "pretul la pompa", "preturile la pompa"),
    "pensii": ("pensi",),
    "sanatate": ("spital", "sanatat", "cnas", "medicament"),
    "educatie": ("scoal", "scoli", "educati", "profesor", "elevi", "bacalaureat"),
    "inflatie": ("inflati", "preturi", "scumpir", "ieftinir"),
    "legi": ("lege", "legii", "ordonant", "parlament", "senat", "camera deputatilor", "ccr"),
    "localitati": ("primari", "consiliul local", "consiliul judetean", "primarul"),
}


def plain(s: str) -> str:
    t = unicodedata.normalize("NFKD", s.replace("ş", "ș").replace("ţ", "ț"))
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", t).strip().lower()


def topics_of(title: str) -> list[str]:
    t = f" {plain(title)} "
    out = []
    for topic, words in TOPICS.items():
        if any(re.search(r"(?<![a-z])" + re.escape(w), t) for w in words):
            out.append(topic)
    return out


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
    vechi de KEEP_DAYS zile și doar cele cu cel puțin o temă; cele mai noi primele."""
    cutoff = (now - timedelta(days=KEEP_DAYS)).isoformat(timespec="minutes")
    by_id = {x["id"]: x for x in previous}
    for x in fresh:
        by_id[x["id"]] = {**by_id.get(x["id"], {}), **x}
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
