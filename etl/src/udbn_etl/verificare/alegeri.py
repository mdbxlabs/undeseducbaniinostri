"""Verificarea rezultatelor alegerilor (Rezultate Vot) pe un eșantion, fără reproducerea completă.

Reproducerea unei tornate cere câteva mii de cereri (una pe UAT) și depășește limita de timp.
Verificatorul cere doar rezultatul național, câteva județe și câteva UAT-uri alese la întâmplare
(sămânță notată) și compară fiecare număr cu instantaneul publicat. Rezultatele finale nu se
revizuiesc, deci orice diferență e roșie.
"""

from __future__ import annotations

import json
import random
from collections.abc import Callable

from ..alegeri import rezultatevot as rv
from . import Proba, Raport, puncteaza

Fetch = Callable[[str], tuple[bytes | None, str | None]]
CAMPURI = ("eligible", "present", "valid", "null", "other")


def _celule(eticheta: str, url: str, pe_site: dict, oficial: dict | None, sha: str | None):
    for k in CAMPURI:
        yield (
            eticheta + "." + k,
            url,
            pe_site.get(k),
            None if oficial is None else oficial.get(k),
            sha,
        )
    for i, v in enumerate(pe_site.get("votes", [])):
        o = None if oficial is None else oficial["votes"][i]
        yield f"{eticheta}.votes[{i}]", url, v, o, sha


def verifica(
    snap: dict,
    fetch: Fetch,
    *,
    licenta: str,
    url_sursa: str,
    samanta: int,
    judete: int = 4,
    uat: int = 4,
    county_of: dict[str, str] | None = None,
) -> Raport:
    raport = Raport(
        source_id=rv.SOURCE_ID,
        licenta=licenta,
        url_sursa=url_sursa,
        samanta=samanta,
        instantaneu_sha256=None,
        instantaneu_fetched_at=snap.get("fetchedAt"),
    )
    alegere = snap["elections"][-1]
    eid, keep = alegere["id"], alegere["parties"]
    rnd = random.Random(samanta)

    def oficial(path: str) -> tuple[str, dict | None, str | None]:
        url = rv.BASE + path
        content, sha = fetch(url)
        if content is None:
            return url, None, sha
        return url, rv.compact(rv._counts(json.loads(content)), keep), sha

    tinte: list[tuple[str, str, dict]] = [
        ("national", f"/{eid}/result/national", alegere["national"])
    ]
    nume_judete = sorted(alegere["counties"])
    for nume in rnd.sample(nume_judete, min(judete, len(nume_judete))):
        c = alegere["counties"][nume]
        tinte.append((f"judet[{nume}]", f"/{eid}/result/national/{c['code']}", c))
    if county_of:
        coduri = sorted(s for s in alegere["uats"] if s in county_of)
        for siruta in rnd.sample(coduri, min(uat, len(coduri))):
            judet = alegere["counties"].get(county_of[siruta])
            if judet is None:
                continue
            tinte.append(
                (
                    f"uat[{siruta}]",
                    f"/{eid}/result/national/{judet['code']}/{siruta}",
                    alegere["uats"][siruta],
                )
            )

    for eticheta, path, pe_site in tinte:
        url, off, sha = oficial(path)
        for et, u, a, b, h in _celule(eticheta, url, pe_site, off, sha):
            if b is None:
                stare = "indisponibil"
            elif str(a) == str(b):
                stare = "identic"
            else:
                stare = "diferit"
            raport.probe.append(
                Proba(et, u, str(a), None if b is None else str(b), stare, fetch_sha256=h)  # type: ignore[arg-type]
            )
    return puncteaza(raport)
