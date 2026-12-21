"""Senatul României: fișa fiecărei inițiative legislative (L-număr/an), prin URL direct.

Pagina publică `legis/lista.aspx?nr_cls=L{n}&an_cls={an}` arată fișa actului fără
postback. Citim câmpurile fișei și pașii procedurii, exact cum sunt scriși; tot ce
derivăm (număr de lege, voturi, adoptare tacită) are regulă explicită și test.

Politețe: o cerere pe secundă; ne oprim după un șir de numere inexistente.
"""

from __future__ import annotations

import html as htmllib
import re
from dataclasses import dataclass, field

SOURCE_ID = "senat-legis"
URL = "https://www.senat.ro/legis/lista.aspx?nr_cls=L{n}&an_cls={year}"
MIN_INTERVAL = 1.0
STOP_AFTER_MISSING = 25
# Crește când se schimbă regulile din web_row: fișele finale salvate cu altă versiune
# se recitesc, ca să nu păstrăm valori calculate cu o regulă veche.
ROW_VERSION = 2


def _text(fragment: str) -> str:
    t = re.sub(r"<input[^>]*>", " ", fragment)
    t = re.sub(r"<br\s*/?>", "\n", t, flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    t = htmllib.unescape(t).replace("\xa0", " ")
    lines = [re.sub(r"[ \t]+", " ", x).strip() for x in t.split("\n")]
    return "\n".join(x for x in lines if x)


def _one_line(fragment: str) -> str:
    return re.sub(r"\s+", " ", _text(fragment)).strip()


@dataclass
class Event:
    date: str  # AAAA-LL-ZZ
    chamber: str  # SE (Senat), CD (Camera Deputaților), PA (promulgare), …
    text: str
    documents: list[str] = field(default_factory=list)


@dataclass
class Bill:
    id: str  # L1/2025
    number: int
    year: int
    title: str
    fields: dict[str, str]
    events: list[Event]

    @property
    def initiators(self) -> str:
        return self.fields.get("Inițiatori", "")

    @property
    def kind(self) -> str:
        return self.fields.get("Tip inițiativă", "")

    @property
    def stage(self) -> str:
        return self.fields.get("Stadiu", "")

    @property
    def cdep(self) -> str | None:
        v = self.fields.get("Număr de înregistrare Camera Deputaților", "").strip()
        return v or None

    @property
    def urgent(self) -> bool | None:
        v = self.fields.get("Procedura de urgență", "").strip().lower()
        return {"da": True, "nu": False}.get(v)

    @property
    def first_chamber(self) -> str:
        return self.fields.get("Prima cameră", "")

    @property
    def character(self) -> str | None:
        v = self.fields.get("Caracterul legii", "").strip()
        return None if v in ("", "-") else v


HEADER_RE = re.compile(
    r"<h4>\s*<a[^>]*href='/legis/lista\.aspx\?nr_cls=L(\d+)&an_cls=(\d{4})'[^>]*>\s*"
    r"L\d+/\d{4}\s*</a>\s*</h4>\s*<p>(.*?)</p>",
    re.S | re.I,
)
FIELD_RE = re.compile(r"<tr>\s*<td>([^<]{2,80}?):\s*</td>\s*<td>(.*?)</td>\s*</tr>", re.S)
EVENT_RE = re.compile(r"<tr class='([A-Z]{2,3})-row'>(.*?)</tr>", re.S)
EVENT_DATE_RE = re.compile(r"<td>\s*(\d{2})-(\d{2})-(\d{4})\s*</td>(.*)", re.S)
DOC_RE = re.compile(r"<a[^>]*href=\"([^\"]+\.PDF)[^\"]*\"", re.I)


def parse_sheet(html: str, number: int, year: int) -> Bill | None:
    """Fișa pentru L{number}/{year}; None dacă pagina arată altceva (număr inexistent)."""
    m = HEADER_RE.search(html)
    if not m or int(m.group(1)) != number or int(m.group(2)) != year:
        return None
    title = _one_line(m.group(3))
    rest = html[m.end() :]
    fields: dict[str, str] = {}
    proc_at = rest.find("legislative-procedure-table")
    head = rest if proc_at < 0 else rest[:proc_at]
    for label, value in FIELD_RE.findall(head):
        fields.setdefault(_one_line(label), _one_line(value))
    events: list[Event] = []
    if proc_at >= 0:
        for chamber, row in EVENT_RE.findall(rest[proc_at:]):
            dm = EVENT_DATE_RE.search(row)
            if not dm:
                continue
            d, mo, y, body = dm.groups()
            text = _text(body)
            # Primul rând e acțiunea; restul sunt etichetele documentelor atașate.
            first = text.split("\n")[0] if text else ""
            summary = " ".join(
                x for x in text.split("\n") if x not in ("SE", "CD", "PA", chamber)
            ).strip()
            events.append(
                Event(
                    date=f"{y}-{mo}-{d}",
                    chamber=chamber,
                    text=summary or first,
                    documents=sorted(set(DOC_RE.findall(row))),
                )
            )
    return Bill(
        id=f"L{number}/{year}",
        number=number,
        year=year,
        title=title,
        fields=fields,
        events=events,
    )


LAW_RE = re.compile(r"Legea\s+nr\.\s*(\d+)\s*/\s*(\d{2})[./](\d{2})[./](\d{4})", re.I)
VOTE_RE = re.compile(
    r"pentru\s*=\s*(\d+)\s*,\s*contra\s*=\s*(\d+)\s*,\s*ab[țţt]ineri\s*=\s*(\d+)", re.I
)
OUG_RE = re.compile(
    r"aprobarea\s+Ordonan[țţ]ei\s+(de\s+urgen[țţ][aăã]\s+)?a\s+Guvernului\s+nr\.\s*(\d+)\s*/\s*(\d{4})",
    re.I,
)


def law(bill: Bill) -> dict | None:
    """Legea rezultată, din câmpul Stadiu („A devenit Legea nr.165/23.10.2025 …”)."""
    m = LAW_RE.search(bill.stage)
    if not m:
        return None
    n, d, mo, y = m.groups()
    return {"number": int(n), "date": f"{y}-{mo}-{d}"}


def votes(bill: Bill) -> list[dict]:
    """Voturile finale consemnate în pașii procedurii (pentru / contra / abțineri)."""
    out = []
    for e in bill.events:
        for p, c, a in VOTE_RE.findall(e.text):
            out.append(
                {
                    "date": e.date,
                    "chamber": e.chamber,
                    "for": int(p),
                    "against": int(c),
                    "abstain": int(a),
                }
            )
    return out


TACIT_RE = re.compile(r"\b(adoptat[ăa]?|considerat[ăa]?\s+adoptat[ăa]?)\s+(prin\s+)?tacit", re.I)
DEADLINE_RE = re.compile(r"se\s+împlinește\s+la\s+data\s+de\s+(\d{2})\.(\d{2})\.(\d{4})", re.I)


def tacit(bill: Bill) -> bool:
    """Adoptare tacită (art. 75 din Constituție), doar când un pas o spune ca faptă.

    Fișele pomenesc des „termenul de adoptare tacită” (cerere de prelungire, calculul
    termenului); acelea nu sunt adoptări și nu se numără.
    """
    return any(
        TACIT_RE.search(e.text) and not re.search(r"termen", e.text, re.I) for e in bill.events
    )


def tacit_deadline(bill: Bill) -> str | None:
    """Data la care se împlinește termenul de adoptare tacită, din câmpul „Termen adoptare”."""
    m = DEADLINE_RE.search(bill.fields.get("Termen adoptare", ""))
    if not m:
        return None
    d, mo, y = m.groups()
    return f"{y}-{mo}-{d}"


def approves_ordinance(bill: Bill) -> dict | None:
    m = OUG_RE.search(bill.title)
    if not m:
        return None
    return {"emergency": bool(m.group(1)), "number": int(m.group(2)), "year": int(m.group(3))}


def initiator_type(bill: Bill) -> str:
    """guvern | parlamentari | cetateni | altul — din textul câmpului Inițiatori."""
    t = bill.initiators.lower()
    if "guvernul" in t:
        return "guvern"
    if "cetățeni" in t or "cetateni" in t:
        return "cetateni"
    if re.search(r"\b(senator|deputat)\b", t):
        return "parlamentari"
    return "altul"


FINAL_RE = re.compile(r"A devenit Legea|respins|clasat|arhivat|retras", re.I)


def is_final(stage: str) -> bool:
    """Stadii după care fișa nu se mai schimbă (lege publicată, respinsă, clasată…)."""
    return bool(FINAL_RE.search(stage))


def web_row(bill: Bill) -> dict:
    first = bill.events[0].date if bill.events else None
    lw = law(bill)
    return {
        "v": ROW_VERSION,
        "id": bill.id,
        "cdep": bill.cdep,
        "title": bill.title,
        "kind": bill.kind,
        "initiator": initiator_type(bill),
        "initiators": bill.initiators,
        "firstChamber": bill.first_chamber,
        "urgent": bill.urgent,
        "character": bill.character,
        "stage": bill.stage,
        "registered": first,
        "law": lw,
        "ordinance": approves_ordinance(bill),
        "tacit": tacit(bill),
        "tacitDeadline": tacit_deadline(bill),
        "votes": votes(bill),
        "events": len(bill.events),
    }
