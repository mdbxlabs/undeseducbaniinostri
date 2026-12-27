"""Achizițiile directe din SEAP (fără procedură de licitație), din setul „achizitii-publice-AAAA”.

Câte un fișier trimestrial „Achizitii directe T…”, de ordinul sutelor de mii de rânduri și al
sutelor de MB în XML, de aceea se citește în flux. Un rând e o achiziție directă; valoarea e
„valoarea achiziției (RON)” declarată în SEAP. Măsura nu se adună cu contractele din proceduri.

Instantaneul publică doar agregate. Persoanele fizice autorizate și întreprinderile individuale
intră în totaluri, dar nu în listele cu nume.
"""

from __future__ import annotations

import heapq
import io
import re
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import Decimal
from xml.etree import ElementTree as ET

from .contracte import (
    RANDURI_TRUNCHIERE,
    TRIMESTRE,
    SicapFormatError,
    cui,
    norm,
    suma,
    text,
    trimestru,
)

SOURCE_ID = "anap-achizitii-directe"

COLOANE = {
    "autoritate": "autoritate contractanta",
    "cui_autoritate": "cui autoritate contractanta",
    "numar": "numar achizitie directa",
    "publicare": "data publicare",
    "cpv": "cod cpv",
    "cpv_nume": "denumire cpv",
    "tip": "tip contract",
    "finalizare": "data finalizare",
    "valoare": "valoare achizitie (ron)",
    "castigator": "ofertant castigator",
    "cui_castigator": "cui ofertant castigator",
}
RESURSA_RE = re.compile(r"^\s*(?:raport\s+)?achizitii\s+directe\s+t\s*(iv|i{1,3}|[1-4])\b", re.I)
# Plafoanele legale ale achiziției directe sunt sub un milion de lei; peste dublu, valoarea
# declarată e aproape sigur greșită. Rămâne listată separat, în afara totalurilor.
PRAG_IMPROBABIL = Decimal(2_000_000)
TOP = 500
TOP_CPV = 30
TOP_MARI = 100
PERSOANA_RE = re.compile(
    r"\b(p\.?f\.?a|persoana fizica|intreprindere (individuala|familiala)|cabinet|birou individual"
    r"|expert)\b|\s(i\.?i|i\.?f)\.?$"
)

SS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
TABLE = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
OFFICE = "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"
TEXT = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"


def resurse_directe(package: dict) -> list[tuple[int, str]]:
    out: dict[int, str] = {}
    for r in package.get("resources", []):
        m = RESURSA_RE.match(r.get("name") or "")
        if m:
            out[TRIMESTRE[m.group(1).lower()]] = r["url"]
    return sorted(out.items())


def _coloana(ref: str) -> int:
    n = 0
    for c in ref:
        if not c.isalpha():
            break
        n = n * 26 + ord(c.upper()) - 64
    return n - 1


def _flux(z: zipfile.ZipFile, nume: str, tag: str) -> Iterator[ET.Element]:
    """Elementele `tag` pe rând, eliberate după folosire ca memoria să rămână constantă."""
    with z.open(nume) as f:
        parinti: list[ET.Element] = []
        for ev, el in ET.iterparse(f, events=("start", "end")):
            if ev == "start":
                parinti.append(el)
                continue
            parinti.pop()
            if el.tag == tag:
                yield el
                if parinti:
                    parinti[-1].remove(el)


def _xlsx(z: zipfile.ZipFile) -> Iterator[list[str]]:
    comune: list[str] = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in _flux(z, "xl/sharedStrings.xml", f"{SS}si"):
            comune.append("".join(t.text or "" for t in si.iter(f"{SS}t")))
    foaie = sorted(n for n in z.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n))[0]
    for row in _flux(z, foaie, f"{SS}row"):
        out: list[str] = []
        for c in row.findall(f"{SS}c"):
            i = _coloana(c.get("r", "")) if c.get("r") else len(out)
            out.extend([""] * (i - len(out)))
            tip = c.get("t")
            if tip == "inlineStr":
                v = "".join(t.text or "" for t in c.iter(f"{SS}t"))
            else:
                v = c.findtext(f"{SS}v") or ""
                if tip == "s" and v:
                    v = comune[int(v)]
            out.append(v)
        yield out


def _ods(z: zipfile.ZipFile) -> Iterator[list[str]]:
    for row in _flux(z, "content.xml", f"{TABLE}table-row"):
        out: list[str] = []
        for c in row:
            v = (
                c.get(f"{OFFICE}date-value")
                or c.get(f"{OFFICE}value")
                or "\n".join("".join(p.itertext()) for p in c.findall(f"{TEXT}p"))
            )
            # Celulele goale de la capăt vin ca o singură celulă repetată de mii de ori.
            n = int(c.get(f"{TABLE}number-columns-repeated", "1"))
            out.extend([v] * min(n, 64))
        yield out


def randuri(content: bytes) -> Iterator[list[str]]:
    """Rândurile primei foi, ca text, din xlsx sau ods (după conținut, nu după extensie)."""
    try:
        z = zipfile.ZipFile(io.BytesIO(content))
    except zipfile.BadZipFile as exc:
        raise SicapFormatError(f"fișierul nu se poate citi: {exc}") from exc
    names = z.namelist()
    if "xl/workbook.xml" in names:
        return _xlsx(z)
    if "content.xml" in names:
        return _ods(z)
    raise SicapFormatError("format necunoscut")


def data_iso(raw: str) -> str | None:
    """Data ISO sau numărul de serie Excel (zile de la 1899-12-30)."""
    m = re.match(r"(\d{4}-\d{2}-\d{2})", raw)
    if m:
        return m.group(1)
    if re.fullmatch(r"\d{5}(\.\d+)?", raw):
        return (date(1899, 12, 30) + timedelta(days=int(raw[:5]))).isoformat()
    return None


@dataclass
class Grup:
    nume: str
    numar: int = 0
    valoare: Decimal = Decimal(0)

    def adauga(self, v: Decimal) -> None:
        self.numar += 1
        self.valoare += v


@dataclass
class Agregat:
    an: str
    randuri: int = 0
    respinse: int = 0
    repetate: int = 0
    alt_an: int = 0
    fara_valoare: int = 0
    vazute: set[str] = field(default_factory=set)
    trimestre: dict[str, dict[str, Grup]] = field(default_factory=dict)
    autoritati: dict[str, Grup] = field(default_factory=dict)
    castigatori: dict[str, Grup] = field(default_factory=dict)
    persoane: set[str] = field(default_factory=set)
    coduri: dict[str, Grup] = field(default_factory=dict)
    mari: list[tuple[Decimal, str, dict]] = field(default_factory=list)
    improbabile: list[tuple[Decimal, str, dict]] = field(default_factory=list)
    numar_improbabile: int = 0

    def rand(self, r: dict[str, str]) -> None:
        self.randuri += 1
        ca = cui(r["cui_autoritate"])
        zi = data_iso(r["finalizare"]) or data_iso(r["publicare"])
        numar = r["numar"].strip()
        if ca is None or zi is None or not numar:
            self.respinse += 1
            return
        if numar in self.vazute:
            self.repetate += 1
            return
        self.vazute.add(numar)
        if not zi.startswith(self.an):
            self.alt_an += 1
            return
        v = suma(r["valoare"])
        if v is None:
            self.fara_valoare += 1
            return
        # Celulele numerice poartă zecimale binare fără sens („100.00000000001”): bani întregi.
        v = v.quantize(Decimal("0.01"))
        cc = cui(r["cui_castigator"])
        castigator = text(r["castigator"])
        persoana = bool(PERSOANA_RE.search(norm(castigator)))
        rand = {
            "autoritate": ca,
            "numeAutoritate": text(r["autoritate"]),
            "castigator": None if persoana else cc,
            "numeCastigator": None if persoana else castigator,
            "cpv": text(r["cpv_nume"]) or text(r["cpv"]),
            "data": zi,
            "numar": numar,
            "valoare": str(v),
        }
        if v > PRAG_IMPROBABIL:
            self.numar_improbabile += 1
            _pastreaza(self.improbabile, v, numar, rand)
            return
        tip = text(r["tip"]) or "Nespecificat"
        self.trimestre.setdefault(trimestru(zi), {}).setdefault(tip, Grup(tip)).adauga(v)
        self.autoritati.setdefault(ca, Grup(rand["numeAutoritate"])).adauga(v)
        if cc is not None:
            self.castigatori.setdefault(cc, Grup(castigator)).adauga(v)
            if persoana:
                self.persoane.add(cc)
        cod = text(r["cpv"])
        if cod:
            self.coduri.setdefault(cod, Grup(text(r["cpv_nume"]))).adauga(v)
        _pastreaza(self.mari, v, numar, rand)


def _pastreaza(h: list, v: Decimal, numar: str, rand: dict) -> None:
    if len(h) < TOP_MARI:
        heapq.heappush(h, (v, numar, rand))
    elif (v, numar) > h[0][:2]:
        heapq.heapreplace(h, (v, numar, rand))


def citeste(content: bytes, agregat: Agregat) -> int:
    rows = randuri(content)
    antet = [norm(c) for c in next(rows, [])]
    lipsa = [v for v in COLOANE.values() if v not in antet]
    if lipsa:
        raise SicapFormatError(f"lipsește coloana „{lipsa[0]}” din antet: {antet}")
    idx = {k: antet.index(v) for k, v in COLOANE.items()}
    n = 0
    for row in rows:
        if not any(row):
            continue
        agregat.rand({k: row[i] if i < len(row) else "" for k, i in idx.items()})
        n += 1
    return n


def _top(g: dict[str, Grup], n: int, cheie: str, fara: set[str] = frozenset()) -> list[dict]:
    sel = heapq.nlargest(
        n, ((x.valoare, k, x) for k, x in g.items() if k not in fara), key=lambda t: t[:2]
    )
    return [{cheie: k, "nume": x.nume, "numar": x.numar, "valoare": str(v)} for v, k, x in sel]


def _lista(h: list) -> list[dict]:
    return [r for _, _, r in sorted(h, key=lambda t: t[:2], reverse=True)]


def instantaneu(agregat: Agregat, fisiere: list[dict], fetched_at: str, lipsa: list[dict]) -> dict:
    totaluri = [g for t in agregat.trimestre.values() for g in t.values()]
    return {
        "sourceId": SOURCE_ID,
        "url": f"https://data.gov.ro/dataset/achizitii-publice-{agregat.an}",
        "fetchedAt": fetched_at,
        "measure": "valoarea achiziției directe (RON) declarată în SEAP",
        "year": agregat.an,
        "files": fisiere,
        "missingFiles": lipsa,
        "truncatedFiles": [f for f in fisiere if f.get("rows") in RANDURI_TRUNCHIERE],
        "rows": agregat.randuri,
        "repeatedRows": agregat.repetate,
        "rejectedRows": agregat.respinse,
        "otherYearRows": agregat.alt_an,
        "withoutValue": agregat.fara_valoare,
        "count": sum(g.numar for g in totaluri),
        "total": str(sum((g.valoare for g in totaluri), Decimal(0))),
        "quarters": {
            t: [
                {"tip": tip, "numar": g.numar, "valoare": str(g.valoare)}
                for tip, g in sorted(tipuri.items())
            ]
            for t, tipuri in sorted(agregat.trimestre.items())
        },
        "authorities": _top(agregat.autoritati, TOP, "cui"),
        "authorityCount": len(agregat.autoritati),
        "winners": _top(agregat.castigatori, TOP, "cui", agregat.persoane),
        "winnerCount": len(agregat.castigatori),
        "categories": _top(agregat.coduri, TOP_CPV, "cpv"),
        "largest": _lista(agregat.mari),
        "implausibleThreshold": str(PRAG_IMPROBABIL),
        "implausibleCount": agregat.numar_improbabile,
        "implausible": _lista(agregat.improbabile),
    }
