"""Referințe către presa românească, clasificate pe temele site-ului.

Nu copiem textul articolelor, descrierile, imaginile sau logourile. Un articol intră în date
doar dacă politica publicației (`packages/registry/politici.json`) permite descărcarea,
clasificarea și afișarea. Titlul se păstrează doar când politica îl autorizează explicit
(`allowedFields` conține `title`) și nu depășește `TITLE_LIMIT` de caractere; altfel articolul
se arată ca legătură neutră, iar titlul original nu se stochează.

Nu judecăm știrile. Clasificarea pe teme e după cuvinte din titlu, prin reguli simple și
verificabile, nu printr-un model; când titlul sugerează o acuzație sau o procedură penală,
asocierea se abține (`risc reputațional`), nu se publică.
"""

from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime

from defusedxml import ElementTree as ET

from .. import politici

SOURCE_ID = "presa-rss"
# Implicit scurt; politica fiecărei publicații poate preciza `retentionDays`. Alegere tehnică,
# nu un prag legal.
KEEP_DAYS = 7
MAX_ITEMS = 500
# Limita prudențială, numărată cu spații și punctuație. Nu e o dovadă de legalitate: titlul
# se afișează doar dacă politica îl autorizează și el încape în limită.
TITLE_LIMIT = 120


@dataclass(frozen=True)
class Feed:
    id: str
    name: str
    url: str

    @property
    def resource_id(self) -> str:
        """Id-ul resursei în `politici.json`."""
        return f"presa-{self.id}"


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


# Titluri care sugerează acuzații, anchete sau proceduri penale: asocierea cu o temă a site-ului
# s-ar putea citi ca o insinuare. Mai bine nu publicăm asocierea decât să punem un avertisment.
_RISC = re.compile(
    r"(?<![a-z0-9])(?:"
    r"corupti\w*|mit(a|ei|uit\w*)|spalare\w*|frauda\w*|fraudat\w*|inselaciun\w*|furt\w*|"
    r"delapidar\w*|abuz in serviciu|evaziun\w*|dosar(ul|e)? penal\w*|inculpa\w*|condamna\w*|"
    r"arest\w*|retinut\w*|perchezit\w*|dna|diicot|ancheta\w*|anchetat\w*|suspect\w*|"
    r"invinuit\w*|trafic de influenta|santaj\w*|ucis\w*|crima\w*|viol(ul)?"
    r")(?![a-z0-9])"
)


@dataclass(frozen=True)
class Classification:
    themes: list[str]
    abstained: bool = False
    reason: str | None = None


def classify_title(title: str) -> Classification:
    """Temele unui titlu, sau abținere dacă titlul sugerează o acuzație."""
    t = _IDIOMS.sub(" ", plain(title))
    themes = [topic for topic, rx in _PATTERNS.items() if rx.search(t)]
    if themes and _RISC.search(t):
        return Classification([], True, "risc reputațional")
    return Classification(themes)


def topics_of(title: str) -> list[str]:
    return classify_title(title).themes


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


def _item_id(link: str) -> str:
    return hashlib.sha256(link.encode()).hexdigest()[:16]


def parse_feed(feed: Feed, content: bytes, *, now: datetime | None = None) -> list[dict]:
    """Articolele unui flux RSS 2.0 sau Atom, ca referințe publice (`PublicNewsItem`).

    Se citesc doar titlul, legătura și data; descrierea, conținutul, imaginile și atașamentele
    sunt ignorate. Titlul original se păstrează doar dacă politica publicației îl autorizează.
    Fără permisiunile `classify` și `display` ale resursei nu se întoarce nimic.
    """
    resource = politici.resource(feed.resource_id)
    if resource is None:
        return []
    if not politici.authorize(resource, "classify").ok:
        return []
    if not politici.authorize(resource, "display").ok:
        return []
    title_ok = politici.authorize(resource, "display", fields=["title"]).ok and (
        "title" in resource.allowedFields
    )
    classified_at = (now or datetime.now(UTC)).isoformat(timespec="minutes")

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
        link = link.strip()
        date = _date(
            _text(it.find("pubDate"))
            or _text(it.find("a:published", ns))
            or _text(it.find("a:updated", ns))
        )
        title = re.sub(r"\s+", " ", title).strip()
        if not title or not link.startswith("https://"):
            continue
        cls = classify_title(title)
        if not cls.themes:
            continue
        if title_ok and len(title) <= TITLE_LIMIT:
            mode, text = "authorized_title", title
        else:
            mode, text = "neutral_link", f"Citește articolul la {feed.name}"
        out.append(
            {
                "id": _item_id(link),
                "sourceId": feed.resource_id,
                "publisher": feed.name,
                "url": link,
                "publishedAt": date,
                "displayMode": mode,
                "displayText": text,
                "themes": cls.themes,
                "classificationMethod": "rule",
                "classifiedAt": classified_at,
            }
        )
    return out


def merge(previous: list[dict], fresh: list[dict], now: datetime) -> list[dict]:
    """Referințele noi peste cele păstrate (același id = aceeași referință).

    Se elimină cele mai vechi decât retenția publicației (implicit KEEP_DAYS zile), cele a căror
    publicație nu mai e autorizată pentru afișare și cele fără temă. Temele se recalculează din
    titlu pentru referințele cu titlu autorizat, ca o regulă corectată să se aplice întregii liste;
    cele cu legătură neutră își păstrează temele de la clasificare (titlul nu e stocat).
    """
    by_id = {x["id"]: x for x in previous}
    for x in fresh:
        by_id[x["id"]] = {**by_id.get(x["id"], {}), **x}
    kept: list[dict] = []
    for x in by_id.values():
        res = politici.resource(x.get("sourceId", ""))
        if res is None or not politici.authorize(res, "display").ok:
            continue
        days = res.retentionDays or KEEP_DAYS
        cutoff = (now - timedelta(days=days)).isoformat(timespec="minutes")
        if (x.get("publishedAt") or "") < cutoff:
            continue
        if x.get("displayMode") == "authorized_title":
            x = {**x, "themes": classify_title(x["displayText"]).themes}
        if x.get("themes"):
            kept.append(x)
    kept.sort(key=lambda x: (x.get("publishedAt") or "", x["id"]), reverse=True)
    return kept[:MAX_ITEMS]


def web_snapshot(items: list[dict], feeds: dict[str, dict], fetched_at: str) -> dict:
    return {
        "sourceId": SOURCE_ID,
        "fetchedAt": fetched_at,
        "keepDays": KEEP_DAYS,
        "titleLimit": TITLE_LIMIT,
        "feeds": feeds,
        "themes": list(TOPICS),
        "items": items,
    }
