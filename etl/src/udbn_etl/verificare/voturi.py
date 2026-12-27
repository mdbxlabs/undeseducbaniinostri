"""Verificarea voturilor Camerei pe un eșantion, fără reproducerea completă.

Reproducerea tuturor voturilor ar cere câteva mii de cereri. Verificatorul cere din nou paginile
nominale ale câtorva voturi alese la întâmplare (sămânță notată) și compară fiecare număr din
rezumat, inclusiv pe grupuri, cu instantaneul publicat. Voturile consemnate nu se revizuiesc,
deci orice diferență e roșie.
"""

from __future__ import annotations

import random
from collections.abc import Callable

from ..cdep import voturi as cv
from . import Proba, Raport, puncteaza

Fetch = Callable[[str], tuple[bytes | None, str | None]]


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
        source_id=cv.SOURCE_ID,
        licenta=licenta,
        url_sursa=url_sursa,
        samanta=samanta,
        instantaneu_sha256=None,
        instantaneu_fetched_at=snap.get("fetchedAt"),
    )
    voturi = snap["votes"]
    rnd = random.Random(samanta)
    for vot in rnd.sample(voturi, min(n, len(voturi))):
        url = cv.URL_VOT.format(idv=vot["id"])
        content, sha = fetch(url)
        oficial = None
        if content is not None:
            try:
                oficial = cv.citeste_vot(content.decode("utf-8", errors="replace"), int(vot["id"]))
            except cv.VotFormatError:
                oficial = None
        base = f"$.votes[id={vot['id']}]"
        celule: list[tuple[str, object, object]] = [
            (f"{base}.{k}", vot[k], None if oficial is None else oficial[k])
            for k in ("present", *cv.OPTIUNI, "cast")
            if k in vot
        ]
        for g, nr in vot["groups"].items():
            for k in cv.OPTIUNI:
                off = None if oficial is None else oficial["groups"].get(g, {}).get(k, 0)
                celule.append((f"{base}.groups.{g}.{k}", nr[k], off))
        for et, a, b in celule:
            if b is None:
                stare = "indisponibil"
            elif str(a) == str(b):
                stare = "identic"
            else:
                stare = "diferit"
            raport.probe.append(
                Proba(et, url, str(a), None if b is None else str(b), stare, fetch_sha256=sha)  # type: ignore[arg-type]
            )
    return puncteaza(raport)
