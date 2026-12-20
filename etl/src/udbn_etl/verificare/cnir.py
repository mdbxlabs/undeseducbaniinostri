"""Verificarea proiectelor CNIR pe un eșantion de pagini oficiale.

Se aleg la întâmplare (sămânță notată) proiecte cu lungime sau valoare pe site, se cere din nou
pagina fiecăruia de pe cnir.ro și se citesc lungimea lotului, valoarea contractului și stadiul
lucrărilor cu un parser separat de cel al ETL-ului (expresii simple pe textul paginii), apoi se
compară ca `Decimal`. Stadiul lucrărilor crește în timp: o valoare mai mare decât pe site e o
actualizare a sursei („revizuit”), nu o greșeală.
"""

from __future__ import annotations

import random
import re
from collections.abc import Callable
from decimal import Decimal
from html.parser import HTMLParser

from . import Proba, Raport, la_fel, puncteaza

Fetch = Callable[[str], tuple[bytes | None, str | None]]


class _Text(HTMLParser):
    """Textul vizibil al paginii: fără conținutul elementelor `script` și `style`."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs: object) -> None:
        if tag in ("script", "style"):
            self._skip += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style") and self._skip:
            self._skip -= 1

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self.parts.append(data)


def _text(page: str) -> str:
    p = _Text()
    p.feed(page)
    p.close()
    return re.sub(r"\s+", " ", " ".join(p.parts))


def _numar(s: str) -> str:
    return str(Decimal(s.replace(".", "").replace(",", ".")))


def citeste(page: str) -> dict[str, str | None]:
    """Lungimea (km), valoarea și stadiul (%) din textul paginii, fără structura HTML."""
    t = _text(page)
    out: dict[str, str | None] = {"lengthKm": None, "value": None, "progress": None}
    if m := re.search(r"Lungime Sec\S* ?/ ?LoT\s+([\d.,]+)\s*km", t, re.I):
        out["lengthKm"] = _numar(m.group(1))
    if m := re.search(r"Valoare contract\s+([\d.,]+)\s*(lei|ron|euro|eur)", t, re.I):
        out["value"] = _numar(m.group(1))
    if m := re.search(r"Stadiu lucr\S+ execu\S+\s*-\s*(\d{1,3})\s*%", t, re.I):
        out["progress"] = m.group(1)
    return out


def verifica(
    snap: dict,
    fetch: Fetch,
    *,
    licenta: str,
    url_sursa: str,
    samanta: int,
    n: int = 12,
) -> Raport:
    raport = Raport(
        source_id="cnir-proiecte",
        licenta=licenta,
        url_sursa=url_sursa,
        samanta=samanta,
        instantaneu_sha256=snap.get("sha256"),
        instantaneu_fetched_at=snap.get("fetchedAt"),
    )
    cu_cifre = [p for p in snap["projects"] if p.get("lengthKm") or p.get("value")]
    rnd = random.Random(samanta)
    for p in rnd.sample(cu_cifre, min(n, len(cu_cifre))):
        content, sha = fetch(p["link"])
        oficial = citeste(content.decode("utf-8", "replace")) if content is not None else None
        for camp in ("lengthKm", "value", "progress"):
            pe_site = p.get(camp)
            if pe_site is None:
                continue
            pe_site = str(pe_site)
            off = None if oficial is None else oficial[camp]
            if oficial is None:
                stare = "indisponibil"
            elif off is None:
                stare = "lipsa-oficial"
            elif la_fel(pe_site, off):
                stare = "identic"
            elif camp == "progress" and Decimal(off) > Decimal(pe_site):
                stare = "revizuit"
            else:
                stare = "diferit"
            raport.probe.append(
                Proba(
                    eticheta=f"$.projects[id={p['id']}].{camp}",
                    url=p["link"],
                    pe_site=pe_site,
                    oficial=off,
                    stare=stare,
                    fetch_sha256=sha,
                )
            )
    return puncteaza(raport)
