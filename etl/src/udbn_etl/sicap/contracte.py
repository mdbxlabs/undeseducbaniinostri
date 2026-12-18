"""Contractele atribuite prin SEAP/SICAP, din setul „achizitii-publice-AAAA” de pe data.gov.ro.

Setul e publicat de Autoritatea pentru Digitalizarea României (operatorul SEAP), sub CC BY 4.0,
câte un fișier „Contracte” pe trimestru. Un rând e un lot dintr-un contract; valoarea e
„valoarea atribuită (RON)” declarată în SEAP. Legenda machetei nu precizează dacă include TVA,
deci site-ul nu afirmă nici una, nici alta. Acoperă și procedurile sub pragurile UE,
pe care TED nu le are.

Trei capcane ale fișierelor, tratate aici:

1. Un fișier trimestrial ripublică și contracte vechi, când sunt actualizate (un contract CFR din
   2020 apare în „TIII 2026”). Contractul se păstrează o singură dată, după cheia (anunț de
   atribuire, lot, număr contract, tip încheiere), iar perioada e cea din „Data contract”.
2. Un contract cu mai mulți ofertanți asociați apare pe câte un rând pentru fiecare, cu valoarea
   întreagă. Pentru autoritate se numără o dată; fiecare partener îl primește, marcat „în asociere”.
3. „Cu acord cadru” poartă valoarea maximă a acordului, nu o cheltuială; comenzile reale sunt
   „Cu acord cadru subsecvent”. Cele trei măsuri (contract, subsecvent, acord-cadru) nu se adună.

Instantaneul nu publică rândurile, ci agregate pe trimestru, autoritate, câștigător și cele mai
mari contracte. Sumele sunt `Decimal`, scrise ca text; un contract fără valoare nu e 0, ci e
numărat separat.
"""

from __future__ import annotations

import io
import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

SOURCE_ID = "anap-sicap"
API = "https://data.gov.ro/api/3/action/package_show?id=achizitii-publice-{an}"

# Antetul machetei „Contracte”. „Data publicare” apare de două ori, deci coloanele se iau
# după poziția numelui unic, nu după toate numele.
COLOANE: dict[str, tuple[str, ...]] = {
    # Prima variantă: macheta din 2024 T4 încolo; a doua: macheta din 2024 T1-T3
    # (cu greșeala „incheiar prin” din original).
    "autoritate": ("autoritate contractanta",),
    "cui_autoritate": ("cui autoritate contractanta", "cui"),
    "procedura": ("tip procedura",),
    "tip_contract": ("tip contract",),
    "cpv": ("cod cpv",),
    "lot": ("numar lot",),
    "anunt": ("numar anunt atribuire",),
    "data_contract": ("data contract",),
    "numar_contract": ("numar contract",),
    "incheiat": ("incheiat prin", "incheiar prin"),
    "valoare": ("valoare contract (ron)",),
    "castigator": ("ofertant castigator", "ofertant"),
    "cui_castigator": ("cui ofertant castigator", "cui ofertant"),
}
# „Contracte TIII 2026”, „Contracte T IV 2025”, „Contracte publicate T I 2024”,
# „Raport Contracte publicate T II 2024”, „Contracte T IV”.
RESURSA_RE = re.compile(
    r"^\s*(?:raport\s+)?contracte\s+(?:publicate\s+)?t\s*(iv|i{1,3}|[1-4])\b", re.I
)
TRIMESTRE = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "1": 1, "2": 2, "3": 3, "4": 4}
MASURI = {
    "fara acord cadru": "contract",
    "cu acord cadru subsecvent": "subsecvent",
    "cu acord cadru": "acord-cadru",
}
TOP = 500
# Un singur lot peste acest prag e aproape sigur o greșeală de introducere în SEAP (cel mai mare
# contract real din date are 6,6 miliarde de lei; ROMATSA a declarat un lot de 125,9 miliarde).
# Valoarea nu se corectează și nu se șterge: rămâne în lista `improbable`, în afara totalurilor.
PRAG_IMPROBABIL = Decimal(20_000_000_000)
# Exporturile vechi se opresc la limita formatului xls; fișierul e atunci incomplet.
RANDURI_TRUNCHIERE = (64999, 65535)


class SicapFormatError(ValueError):
    pass


def norm(text: object) -> str:
    t = unicodedata.normalize("NFKD", str(text or ""))
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r"\s+", " ", t).strip()


def text(raw: object) -> str:
    """Celula ca text. Un număr întreg citit ca float (4453144.0) devine „4453144”."""
    if raw is None:
        return ""
    if isinstance(raw, float) and raw.is_integer():
        return str(int(raw))
    return str(raw).strip()


def cui(raw: object) -> str | None:
    """„RO 13588469” → „13588469”; altceva decât cifre → None."""
    t = re.sub(r"^\s*ro\s*", "", text(raw), flags=re.I).strip()
    return t if re.fullmatch(r"\d{2,10}", t) else None


def suma(raw: object) -> Decimal | None:
    if raw is None or raw == "":
        return None
    try:
        d = Decimal(str(raw).replace(" ", ""))
    except InvalidOperation:
        return None
    # Fără `normalize()`: ar scrie 3577156660 ca „3.57715666E+9”.
    return d.quantize(Decimal(1)) if d == d.to_integral() else d


def masura(raw: object) -> str | None:
    return MASURI.get(norm(raw))


def resurse_contracte(package: dict) -> list[tuple[int, str]]:
    """(trimestru, adresa de descărcare) pentru fișierele „Contracte T…” ale unui an."""
    out: dict[int, str] = {}
    for r in package.get("resources", []):
        m = RESURSA_RE.match(r.get("name") or "")
        if m:
            out[TRIMESTRE[m.group(1).lower()]] = r["url"]
    return sorted(out.items())


def _data(raw: object) -> str | None:
    if isinstance(raw, datetime):
        return raw.date().isoformat()
    if isinstance(raw, date):
        return raw.isoformat()
    m = re.match(r"(\d{4}-\d{2}-\d{2})", str(raw or ""))
    return m.group(1) if m else None


def trimestru(data_iso: str) -> str:
    return f"{data_iso[:4]}-T{(int(data_iso[5:7]) - 1) // 3 + 1}"


@dataclass
class Contract:
    autoritate: str
    nume_autoritate: str
    masura: str
    tip: str
    procedura: str
    cpv: str
    data: str
    anunt: str
    valoare: Decimal | None
    castigatori: dict[str, str] = field(default_factory=dict)


@dataclass
class Agregat:
    """Contractele unice din toate fișierele citite."""

    contracte: dict[tuple, Contract] = field(default_factory=dict)
    randuri: int = 0
    respinse: int = 0
    repetate: int = 0

    def rand(self, r: dict) -> None:
        self.randuri += 1
        ca, m, d = cui(r["cui_autoritate"]), masura(r["incheiat"]), _data(r["data_contract"])
        if ca is None or m is None or d is None:
            self.respinse += 1
            return
        cheie = (text(r["anunt"]), text(r["lot"]), text(r["numar_contract"]), m, ca)
        c = self.contracte.get(cheie)
        if c is None:
            c = Contract(
                autoritate=ca,
                nume_autoritate=str(r["autoritate"] or "").strip(),
                masura=m,
                tip=str(r["tip_contract"] or "Nespecificat").strip(),
                procedura=str(r["procedura"] or "").strip(),
                cpv=str(r["cpv"] or "").strip(),
                data=d,
                anunt=cheie[0],
                valoare=suma(r["valoare"]),
            )
            self.contracte[cheie] = c
        else:
            self.repetate += 1
        cc = cui(r["cui_castigator"])
        if cc is not None:
            c.castigatori.setdefault(cc, str(r["castigator"] or "").strip())


def citeste(content: bytes, agregat: Agregat) -> int:
    """Adaugă rândurile unui fișier „Contracte” la agregat; întoarce numărul de rânduri.

    Fișierele vin în trei formate (xlsx, xls în 2024, ods în T2 2026); calamine le citește pe
    toate, după conținut, nu după extensia din nume.
    """
    import python_calamine

    try:
        wb = python_calamine.CalamineWorkbook.from_filelike(io.BytesIO(content))
        rows = iter(wb.get_sheet_by_index(0).to_python())
    except Exception as exc:  # format necunoscut sau fișier stricat
        raise SicapFormatError(f"fișierul nu se poate citi: {exc}") from exc
    antet = [norm(c) for c in next(rows, ())]
    idx: dict[str, int] = {}
    for cheie, variante in COLOANE.items():
        gasit = next((v for v in variante if v in antet), None)
        if gasit is None:
            raise SicapFormatError(f"lipsește coloana „{variante[0]}” din antet: {antet}")
        idx[cheie] = antet.index(gasit)
    n = 0
    for row in rows:
        if not row or all(c is None for c in row):
            continue
        agregat.rand({k: _gol(row[i]) if i < len(row) else None for k, i in idx.items()})
        n += 1
    return n


def _gol(v: object) -> object:
    """Calamine întoarce „” pentru celulele goale; aici înseamnă lipsă, nu text."""
    return None if v == "" else v


def _suma(cs: list[Contract]) -> dict:
    vals = [c.valoare for c in cs if c.valoare is not None]
    return {
        "contracte": len(cs),
        "valoare": str(sum(vals, Decimal(0))),
        "faraValoare": len(cs) - len(vals),
    }


def instantaneu(
    agregat: Agregat,
    fisiere: list[dict],
    fetched_at: str,
    de_la: str,
    lipsa: list[dict] | None = None,
) -> dict:
    """Agregatele pentru site. Doar contractele cu data de la `de_la` (AAAA-LL-ZZ) încolo."""
    toate = [c for c in agregat.contracte.values() if c.data >= de_la]
    vechi = len(agregat.contracte) - len(toate)
    improbabile = sorted(
        (c for c in toate if c.valoare is not None and c.valoare > PRAG_IMPROBABIL),
        key=lambda c: c.valoare,  # type: ignore[arg-type, return-value]
        reverse=True,
    )
    cs = [c for c in toate if not (c.valoare is not None and c.valoare > PRAG_IMPROBABIL)]

    pe_trimestru: dict[str, dict[str, dict[str, list[Contract]]]] = defaultdict(
        lambda: defaultdict(lambda: defaultdict(list))
    )
    autoritati: dict[str, dict[str, list[Contract]]] = defaultdict(lambda: defaultdict(list))
    nume_aut: dict[str, str] = {}
    castigatori: dict[str, dict[str, list[Contract]]] = defaultdict(lambda: defaultdict(list))
    nume_cast: dict[str, str] = {}
    asociere: dict[str, int] = defaultdict(int)
    for c in cs:
        pe_trimestru[trimestru(c.data)][c.masura][c.tip].append(c)
        autoritati[c.autoritate][c.masura].append(c)
        nume_aut[c.autoritate] = c.nume_autoritate
        for cc, nume in c.castigatori.items():
            castigatori[cc][c.masura].append(c)
            nume_cast[cc] = nume
            if len(c.castigatori) > 1:
                asociere[cc] += 1

    def grup(g: dict[str, list[Contract]]) -> dict:
        return {m: _suma(g.get(m, [])) for m in ("contract", "subsecvent", "acord-cadru")}

    def cheltuit(g: dict[str, list[Contract]]) -> Decimal:
        return sum(
            (
                c.valoare
                for m in ("contract", "subsecvent")
                for c in g.get(m, [])
                if c.valoare is not None
            ),
            Decimal(0),
        )

    def lista(
        d: dict[str, dict[str, list[Contract]]], nume: dict[str, str], extra=None
    ) -> list[dict]:
        sel = sorted(d.items(), key=lambda kv: cheltuit(kv[1]), reverse=True)[: TOP * 2]
        out = []
        for k, g in sel:
            x = {"cui": k, "nume": nume[k], **grup(g)}
            if extra is not None:
                x["inAsociere"] = extra.get(k, 0)
            out.append(x)
        return out

    mari = sorted(
        (c for c in cs if c.masura != "acord-cadru" and c.valoare is not None),
        key=lambda c: c.valoare,  # type: ignore[arg-type, return-value]
        reverse=True,
    )[:TOP]
    return {
        "sourceId": SOURCE_ID,
        "url": "https://data.gov.ro/dataset/achizitii-publice-2026",
        "fetchedAt": fetched_at,
        "measure": "valoarea atribuită (RON) declarată în SEAP; TVA nespecificat în machetă",
        "since": de_la,
        "files": fisiere,
        "missingFiles": lipsa or [],
        "truncatedFiles": [f for f in fisiere if f.get("rows") in RANDURI_TRUNCHIERE],
        "rows": agregat.randuri,
        "repeatedRows": agregat.repetate,
        "rejectedRows": agregat.respinse,
        "contracts": len(cs),
        "olderContracts": vechi,
        "quarters": {
            t: {
                m: [{"tip": tip, **_suma(lst)} for tip, lst in sorted(tipuri.items())]
                for m, tipuri in sorted(ms.items())
            }
            for t, ms in sorted(pe_trimestru.items())
        },
        "authorities": lista(autoritati, nume_aut),
        "authorityCount": len(autoritati),
        "winners": lista(castigatori, nume_cast, asociere),
        "winnerCount": len(castigatori),
        "implausibleThreshold": str(PRAG_IMPROBABIL),
        "implausible": [
            {
                "autoritate": c.autoritate,
                "numeAutoritate": c.nume_autoritate,
                "masura": c.masura,
                "data": c.data,
                "anunt": c.anunt,
                "cpv": c.cpv,
                "valoare": str(c.valoare),
            }
            for c in improbabile
        ],
        "largest": [
            {
                "autoritate": c.autoritate,
                "numeAutoritate": c.nume_autoritate,
                "castigatori": sorted(c.castigatori),
                "masura": c.masura,
                "tip": c.tip,
                "procedura": c.procedura,
                "cpv": c.cpv,
                "data": c.data,
                "anunt": c.anunt,
                "valoare": str(c.valoare),
            }
            for c in mari
        ],
    }
