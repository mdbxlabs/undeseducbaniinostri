"""Verificare prin reproducere, pentru sursele fără o interogare pe celulă (docs/VERIFICARE.md).

ETL-ul rulează din nou, cu descărcare nouă de la sursa oficială, într-un fișier temporar.
Din instantaneul publicat se aleg la întâmplare (sămânță notată) valori, care se caută în
instantaneul reprodus după aceeași cale logică. Rândurile se identifică după conținut (`id`,
`end`, prima coloană), nu după poziție, ca o linie nouă să nu deplaseze comparația.

- identic: aceeași valoare (`Decimal` pentru numere);
- revizuit: valoare diferită, iar fișierul oficial s-a schimbat de la publicare sau nu are
  amprentă notată: datele trebuie reîmprospătate (gri), nu e o eroare dovedită;
- diferit: fișierul oficial e același, dar valoarea nu: eroare de citire sau de publicare;
- indisponibil: valoarea nu mai apare în reproducere (perioadă ieșită din fereastră, sursă căzută).
"""

from __future__ import annotations

import json
import random
from decimal import Decimal, InvalidOperation
from pathlib import Path

from . import Proba, Raport, la_fel, puncteaza

# Metadate care se schimbă la fiecare descărcare: nu sunt fapte de comparat.
VOLATILE = frozenset(
    {
        "fetchedAt",
        "fetched_at",
        "sha256",
        "fetch",
        "fetch_id",
        "fetches",
        "chitanta",
        "updated",
        "generatedAt",
    }
)
CHEI_RAND = ("id", "slug", "end", "code", "cui", "siruta", "key", "month", "year", "period")
ESANTION = 30


def _cheie_rand(el: object, i: int) -> str:
    if isinstance(el, dict):
        for k in CHEI_RAND:
            if k in el and isinstance(el[k], str | int):
                return f"{k}={el[k]}"
    if isinstance(el, list) and el and isinstance(el[0], str | int):
        return f"r={el[0]}"
    return f"#{i}"


def frunze(obj: object) -> dict[str, tuple[str, str | None, str | None]]:
    """Cale logică → (valoare, sha256 al celui mai apropiat strămoș, fetchedAt al lui)."""
    out: dict[str, tuple[str, str | None, str | None]] = {}

    def walk(o: object, cale: str, sha: str | None, la: str | None) -> None:
        if isinstance(o, dict):
            sha = o.get("sha256", sha) if isinstance(o.get("sha256"), str) else sha
            la = o.get("fetchedAt", la) if isinstance(o.get("fetchedAt"), str) else la
            for k, v in o.items():
                if k not in VOLATILE:
                    walk(v, f"{cale}.{k}", sha, la)
        elif isinstance(o, list):
            vazute: dict[str, int] = {}
            for i, el in enumerate(o):
                k = _cheie_rand(el, i)
                n = vazute.get(k, 0)
                vazute[k] = n + 1
                walk(el, f"{cale}[{k}{'~' + str(n) if n else ''}]", sha, la)
        elif o is not None:
            out[cale] = (str(o), sha, la)

    walk(obj, "$", None, None)
    return out


def _numeric(v: str) -> bool:
    try:
        Decimal(v)
    except InvalidOperation:
        return False
    return True


def compara(
    publicat: dict,
    reprodus: dict | None,
    raport: Raport,
    *,
    samanta: int,
    url_proba: str,
    esantion: int = ESANTION,
) -> Raport:
    """Completează raportul cu probe și îl punctează."""
    a = frunze(publicat)
    b = frunze(reprodus) if reprodus is not None else {}
    # Se compară doar căile prezente în ambele: reproducerea poate acoperi o fereastră mai
    # scurtă (ultimul an, ultimele luni). Scăderile de volum le prinde clasificarea de risc.
    comune = [c for c in a if c in b] if reprodus is not None else list(a)
    cifre = sorted(c for c in comune if _numeric(a[c][0]))
    texte = sorted(c for c in comune if not _numeric(a[c][0]))
    rnd = random.Random(samanta)
    alese = rnd.sample(cifre, min(esantion, len(cifre)))
    if len(alese) < esantion:
        alese += rnd.sample(texte, min(esantion - len(alese), len(texte)))

    for cale in alese:
        v, sha_a, _ = a[cale]
        if cale not in b:
            raport.probe.append(
                Proba(cale, url_proba, v, None, "indisponibil", detaliu="lipsește din reproducere")
            )
            continue
        w, sha_b, _ = b[cale]
        if la_fel(v, w):
            stare = "identic"
        elif sha_a and sha_b and sha_a == sha_b:
            stare = "diferit"
        else:
            stare = "revizuit"
        raport.probe.append(Proba(cale, url_proba, v, w, stare, fetch_sha256=sha_b))
    return puncteaza(raport)


def citeste(cale: Path) -> dict | None:
    try:
        return json.loads(cale.read_text("utf-8"))
    except (OSError, ValueError):
        return None
