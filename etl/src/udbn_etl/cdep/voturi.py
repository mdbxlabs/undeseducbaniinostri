"""Camera Deputaților: voturile electronice, cu votul fiecărui deputat prezent.

Pagina nominală a unui vot (`evot2015.nominal?idv=N`) listează deputații prezenți, cu grupul și
votul lor (DA, NU, AB sau „-”), și are în antet totalurile oficiale. Citim ambele și le comparăm:
un vot a cărui listă nominală nu dă totalurile din antet este respins și notat, nu publicat.

Nu stocăm votul fiecărui deputat la fiecare vot (ar fi aproape un milion de celule): păstrăm
rezumatul fiecărui vot, pe grupuri, și totalurile cumulate ale fiecărui deputat. Absența de la un
vot nu se deduce: un deputat care lipsește din listă nu este „absent”, doar nu figurează ca prezent.
"""

from __future__ import annotations

import html as htmllib
import re
from datetime import datetime

SOURCE_ID = "cdep-voturi"
BASE = "https://www.cdep.ro/ords/pls/steno/"
URL_ZI = BASE + "evot2015.data?idl=1"
URL_VOT = BASE + "evot2015.nominal?idv={idv}&idl=1"
# Prima ședință a legislaturii 2024 (depunerea jurământului): voturile anterioare nu se citesc.
SINCE = "2024-12-20"
OPTIUNI = ("da", "nu", "ab", "nevot")
COD = {"DA": "da", "NU": "nu", "AB": "ab", "-": "nevot"}

LUNI = {
    "ianuarie": 1,
    "februarie": 2,
    "martie": 3,
    "aprilie": 4,
    "mai": 5,
    "iunie": 6,
    "iulie": 7,
    "august": 8,
    "septembrie": 9,
    "octombrie": 10,
    "noiembrie": 11,
    "decembrie": 12,
}

_DATA = re.compile(
    r"<h1[^>]*>[^<]*?(\d{1,2})\s+([a-zăâîșşțţ]+)\s+(\d{4})\s*,\s*ora\s*(\d{1,2}):(\d{2})\s*</h1>",
    re.I,
)
_SUBIECT = re.compile(r"Subiect vot:</td>\s*<td>(.*?)</td>", re.S)
_RAND = re.compile(
    r'<tr[^>]*>\s*<td[^>]*>\d+\.</td>\s*<td><a href="[^"]*idm=(\d+)[^"]*">([^<]*)</a></td>\s*'
    r"<td[^>]*>([^<]*)</td>\s*<td[^>]*>\s*(DA|NU|AB|-)\s*</td>",
)
_ANTET = {
    "present": re.compile(r"- Prezenti:</td>\s*<td[^>]*><b>(\d+)</td>"),
    "da": re.compile(r"- Pentru \(DA\):</td>\s*<td[^>]*><b>(\d+)</td>"),
    "nu": re.compile(r"- Contra \(NU\):</td>\s*<td[^>]*><b>(\d+)</td>"),
    "ab": re.compile(r"- Abtineri \(AB\):</td>\s*<td[^>]*><b>(\d+)</td>"),
    "nevot": re.compile(r"- Nu au votat \(-\):</td>\s*<td[^>]*><b>(\d+)</td>"),
}
_LINK_VOT = re.compile(r"evot2015\.nominal\?idv=(\d+)")


class VotFormatError(ValueError):
    """Pagina unui vot nu are forma așteptată sau lista nu dă totalurile din antet."""


def _text(value: str) -> str:
    t = re.sub(r"<[^>]+>", " ", value)
    return re.sub(r"\s+", " ", htmllib.unescape(t).replace("\xa0", " ")).strip()


def grup(eticheta: str) -> str:
    """„PSD(afiliat)” rămâne în grupul PSD; nota nu schimbă grupul."""
    return re.sub(r"\(.*?\)", "", _text(eticheta)).strip()


def ultimul_id(html_zi: str) -> int | None:
    ids = [int(x) for x in _LINK_VOT.findall(html_zi)]
    return max(ids) if ids else None


def citeste_vot(html: str, idv: int) -> dict | None:
    """Votul `idv`; None când pagina nu are un vot (id sărit); eroare dacă lista nu dă antetul."""
    d = _DATA.search(html)
    if d is None:
        return None
    luna = LUNI.get(d.group(2).lower().replace("ş", "ș").replace("ţ", "ț"))
    if luna is None:
        raise VotFormatError(f"vot {idv}: lună necunoscută „{d.group(2)}”")
    la = datetime(int(d.group(3)), luna, int(d.group(1)), int(d.group(4)), int(d.group(5)))
    subiect = _SUBIECT.search(html)
    randuri = _RAND.findall(html)
    antet = {k: _ANTET[k].search(html) for k in _ANTET}
    if subiect is None or any(v is None for v in antet.values()):
        raise VotFormatError(f"vot {idv}: lipsește subiectul sau antetul cu totaluri")
    oficial = {k: int(v.group(1)) for k, v in antet.items() if v is not None}
    grupuri: dict[str, dict[str, int]] = {}
    deputati: list[tuple[str, str, str, str]] = []
    total = {o: 0 for o in OPTIUNI}
    for idm, nume, g, cod in randuri:
        opt = COD[cod]
        total[opt] += 1
        cheie = grup(g)
        gr = grupuri.setdefault(cheie, {o: 0 for o in OPTIUNI})
        gr[opt] += 1
        deputati.append((idm, _text(nume), cheie, opt))
    nominal = {"present": len(randuri), **total}
    if nominal != oficial:
        raise VotFormatError(f"vot {idv}: lista nominală {nominal} ≠ antet {oficial}")
    return {
        "id": str(idv),
        "at": la.isoformat(timespec="minutes"),
        "subject": _text(subiect.group(1)),
        **oficial,
        "groups": dict(sorted(grupuri.items())),
        "_deputies": deputati,
    }


def adauga_in_totaluri(deputati: dict[str, dict], vot: dict) -> None:
    for idm, nume, g, opt in vot["_deputies"]:
        d = deputati.setdefault(
            idm, {"id": idm, "name": nume, "group": g, "listed": 0, **{o: 0 for o in OPTIUNI}}
        )
        d["name"], d["group"] = nume, g
        d["listed"] += 1
        d[opt] += 1


def instantaneu(
    voturi: list[dict],
    deputati: dict[str, dict],
    *,
    fetched_at: str,
    since: str,
    sarite: list[int],
    respinse: list[dict],
) -> dict:
    """Instantaneul pentru site. Invariant: prezențele nominale = prezențele din antete."""
    curate = [{k: v for k, v in x.items() if not k.startswith("_")} for x in voturi]
    suma_deputati = sum(d["listed"] for d in deputati.values())
    suma_voturi = sum(x["present"] for x in curate)
    if suma_deputati != suma_voturi:
        raise VotFormatError(
            f"prezențe nominale {suma_deputati} ≠ prezențe în antete {suma_voturi}"
        )
    return {
        "sourceId": SOURCE_ID,
        "url": URL_ZI,
        "fetchedAt": fetched_at,
        "since": since,
        "lastId": max((int(x["id"]) for x in curate), default=None),
        "votes": sorted(curate, key=lambda x: int(x["id"])),
        "deputies": sorted(deputati.values(), key=lambda d: int(d["id"])),
        "skippedIds": sorted(sarite),
        "rejected": respinse,
    }
