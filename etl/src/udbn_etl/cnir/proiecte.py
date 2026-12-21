"""Proiectele Companiei Naționale de Investiții Rutiere (CNIR), din site-ul oficial cnir.ro.

Lista vine din API-ul public WordPress al site-ului (`/wp-json/wp/v2/proiecte`): titlu, stare,
adresă, segment, termen, traseul GeoJSON. Lungimea lotului, valoarea contractului și antreprenorul
apar doar pe pagina fiecărui proiect, în fișele „etichetă / valoare”; se citesc de acolo.

Titlurile oficiale amestecă litere chirilice și grecești cu aspect latin (de exemplu „A”
chirilic, U+0410, în „Autostrada”, sau „o” grecesc, U+03BF). Textul se normalizează la literele
latine echivalente înainte de orice căutare, ca „A8” să fie găsit oriunde.

Sumele: „785.215.709,98 lei fără TVA” devine `785215709.98`, cu moneda și mențiunea TVA păstrate
separat. O sumă care nu se poate citi exact rămâne lipsă (`None`), nu zero. Valoarea contractului
semnat („Valoare contract”) și valoarea estimată a unei licitații încă neatribuite („Valoarea
estimata a contractului”) sunt măsuri diferite: se păstrează în câmpuri separate și nu se adună.
"""

from __future__ import annotations

import html
import json
import re
from decimal import Decimal, InvalidOperation
from typing import Any

SOURCE_ID = "cnir-proiecte"
URL_LIST = "https://www.cnir.ro/wp-json/wp/v2/proiecte?per_page=100"
URL_HOME = "https://www.cnir.ro/proiecte/"
MIN_PROJECTS = 10

# Litere chirilice și grecești folosite în locul celor latine cu același aspect.
_LOOKALIKE = str.maketrans(
    {
        "\u0410": "A", "\u0430": "a", "\u0412": "B", "\u0415": "E", "\u0435": "e", "\u041a": "K",
        "\u041c": "M", "\u041d": "H", "\u041e": "O", "\u043e": "o", "\u0420": "P", "\u0440": "p",
        "\u0421": "C", "\u0441": "c", "\u0422": "T", "\u0425": "X", "\u0445": "x", "\u0443": "y",
        "\u0406": "I", "\u0456": "i", "\u0391": "A", "\u0392": "B", "\u0395": "E", "\u039a": "K",
        "\u039c": "M", "\u039d": "N", "\u039f": "O", "\u03bf": "o", "\u03a1": "P", "\u03a4": "T",
        "\u03a7": "X",
    }
)  # fmt: skip

_REF = re.compile(r"\b(A\d{1,2})\b")
_CARD = re.compile(r'project-label">\s*([^<]+?)\s*</span>\s*<p[^>]*>(.*?)</p>', re.S | re.I)
_PROGRESS = re.compile(r"Stadiu lucr[ăa]ri execu[țţt]ie\s*-\s*(\d{1,3})\s*%", re.I)
_KM = re.compile(r"^\s*([\d.]+(?:,\d+)?)\s*km\b", re.I)
_MONEY = re.compile(r"^\s*([\d.]+(?:,\d{1,2})?)\s*(lei|ron|euro|eur)\b\s*(.*)$", re.I)


class CnirError(ValueError):
    """Lista sau o pagină de proiect nu are forma așteptată."""


def latin(text: str) -> str:
    """Text curat: entități HTML decodate, litere asemănătoare înlocuite, spații normalizate."""
    t = html.unescape(text).translate(_LOOKALIKE)
    return re.sub(r"\s+", " ", t).strip()


def ro_decimal(text: str) -> str | None:
    """„1.234.567,89” → „1234567.89”; `None` dacă nu e un număr scris exact."""
    t = text.strip()
    if not re.fullmatch(r"\d{1,3}(\.\d{3})*(,\d+)?|\d+(,\d+)?", t):
        return None
    t = t.replace(".", "").replace(",", ".")
    try:
        return str(Decimal(t))
    except InvalidOperation:
        return None


def kind_of(title: str) -> str:
    t = title.lower()
    if t.startswith("supervizare"):
        return "supervizare"
    if t.startswith("proiectare și execuție") or t.startswith("proiectare si executie"):
        return "proiectare_executie"
    return "studiu"


def ref_of(title: str) -> str | None:
    """Autostrada din titlu (A0, A3, A8…), doar dacă e scrisă explicit."""
    m = _REF.search(title)
    return m.group(1) if m else None


def cards(page_html: str) -> dict[str, str]:
    """Fișele „etichetă / valoare” de pe pagina unui proiect."""
    out: dict[str, str] = {}
    for label, value in _CARD.findall(page_html):
        text = latin(re.sub(r"<[^>]+>", " ", value))
        out[latin(label).lower()] = text
    return out


def _money(text: str | None) -> tuple[str | None, str | None, str | None]:
    """(sumă, monedă, TVA) dintr-un text ca „785.215.709,98 lei fără TVA”."""
    if not text or not (m := _MONEY.match(text)):
        return None, None, None
    amount = ro_decimal(m.group(1))
    if amount is None:
        return None, None, None
    currency = "RON" if m.group(2).lower() in ("lei", "ron") else "EUR"
    rest = m.group(3).lower()
    vat = (
        "fara_tva"
        if "fără tva" in rest or "fara tva" in rest
        else ("cu_tva" if "tva" in rest else None)
    )
    return amount, currency, vat


def parse_page(page_html: str) -> dict[str, Any]:
    c = cards(page_html)

    def pick(*keys: str) -> str | None:
        for k, v in c.items():
            if any(k.startswith(x) for x in keys):
                return v or None
        return None

    status = pick("status")
    length_text = pick("lungime")
    # Măsuri diferite: contractul semnat și valoarea estimată a unei licitații.
    value_text = pick("valoare contract")
    estimate_text = pick("valoarea estimat", "valoare estimat")
    km = None
    if length_text and (m := _KM.match(length_text)):
        km = ro_decimal(m.group(1))
    amount, currency, vat = _money(value_text)
    estimate, estimate_currency, estimate_vat = _money(estimate_text)
    progress = None
    if status and (m := _PROGRESS.search(status)):
        p = int(m.group(1))
        progress = p if 0 <= p <= 100 else None
    return {
        "statusPage": status,
        "progress": progress,
        "lengthKm": km,
        "lengthText": length_text,
        "value": amount,
        "currency": currency,
        "vat": vat,
        "valueText": value_text,
        "estimatedValue": estimate,
        "estimatedCurrency": estimate_currency,
        "estimatedVat": estimate_vat,
        "estimatedText": estimate_text,
        "contractor": pick("antreprenor", "supervizor", "consultant", "prestator"),
        "term": pick("termen", "durat"),
    }


def parse_list(content: bytes) -> list[dict[str, Any]]:
    try:
        items = json.loads(content)
    except json.JSONDecodeError as e:
        raise CnirError(f"lista de proiecte nu e JSON: {e}") from e
    if not isinstance(items, list) or len(items) < MIN_PROJECTS:
        raise CnirError(f"lista are {len(items) if isinstance(items, list) else 0} proiecte")
    out = []
    for it in items:
        title = latin(it.get("title", {}).get("rendered", ""))
        link = it.get("link") or ""
        if not title or not link.startswith("https://www.cnir.ro/"):
            raise CnirError(f"proiect fără titlu sau adresă oficială: {it.get('id')}")
        out.append(
            {
                "id": str(it["id"]),
                "title": title,
                "link": link,
                "kind": kind_of(title),
                "ref": ref_of(title),
                "status": latin(it.get("status") or "") or None,
                "deadline": latin(it.get("deadline") or "") or None,
                "segment": [int(s) for s in it.get("segment") or []],
                "geojson": it.get("geojson") or None,
                "modified": it.get("modified"),
            }
        )
    return out
