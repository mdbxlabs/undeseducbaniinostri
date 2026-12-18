"""Camera Deputaților: componența pe grupuri parlamentare și lista deputaților.

Două pagini oficiale de pe cdep.ro:
- lista alfabetică a deputaților în funcție, cu circumscripția, grupul și data intrării, urmată
  de lista celor al căror mandat a încetat înainte de terminarea legislaturii;
- pagina grupurilor parlamentare, cu numărul oficial de membri al fiecărui grup.

Mandatele nu se calculează din voturi și nu se deduc: citim numărul oficial al fiecărui grup și
îl comparăm cu numărătoarea din lista nominală. Dacă diferă, rularea eșuează și nu publică.
"""

from __future__ import annotations

import html as htmllib
import re
from datetime import UTC, datetime

SOURCE_ID = "cdep-componenta"
URL_LISTA = "https://www.cdep.ro/ords/pls/parlam/structura2015.de?idl=1"
URL_GRUPURI = "https://www.cdep.ro/ords/pls/parlam/structura2015.gp?idl=1"
LEGISLATURA = "2024"

_RAND = re.compile(r"<tr[^>]*>\s*<td[^>]*>(\d+)\.</td>(.*?)</tr>", re.S)
_NUME = re.compile(r'structura2015\.mp\?idm=(\d+)[^"]*"[^>]*>([^<]+)</a>')
_CIRC = re.compile(r">\s*(\d+)\s*/\s*([^<]+?)\s*</a>")
_GRUP = re.compile(
    r"structura2015\.gp\?idg=(\d+)[^\"]*\"[^>]*>\s*([^<]*?)\s*(?:<br\s*/?>\s*([^<]*?))?\s*</a>"
)
_DATA = re.compile(r"<td nowrap>\s*(\d{1,2})\.(\d{2})\.(\d{4})\s*</td>")
_CARD = re.compile(
    r'href="[^"]*structura2015\.gp\?[^"]*idg=(\d+)[^"]*"[^>]*aria-label="([^"]*?) - (\d+) membri"'
)
_SEPARATOR = "Deputati care si-au"


class CdepFormatError(ValueError):
    """Pagina nu mai are forma așteptată; nu publicăm cifre ghicite."""


def _text(value: str) -> str:
    return re.sub(r"\s+", " ", htmllib.unescape(value).replace("\xa0", " ")).strip()


def _data(rand: str) -> str | None:
    m = _DATA.search(rand)
    return f"{m.group(3)}-{m.group(2)}-{int(m.group(1)):02d}" if m else None


def _rand(rand: str, *, incetat: bool) -> dict:
    nume = _NUME.search(rand)
    grup = _GRUP.search(rand)
    if not nume or not grup:
        raise CdepFormatError("rând de deputat fără nume sau fără grup")
    circ = _CIRC.search(rand)
    out: dict = {
        "id": nume.group(1),
        "name": _text(nume.group(2)),
        # Minoritățile naționale nu au circumscripție județeană: null, nu 0 sau „Minorități”.
        "circumscription": (
            {"number": int(circ.group(1)), "name": _text(circ.group(2))} if circ else None
        ),
        "groupId": grup.group(1),
        # Textul din pagină după numele grupului („afiliat”), exact cum apare; nu îl interpretăm.
        "groupNote": _text(grup.group(3) or "") or None,
    }
    data = _data(rand)
    out["until" if incetat else "since"] = data
    return out


def citeste_lista(html: str) -> tuple[list[dict], list[dict]]:
    """Deputații în funcție și cei cu mandat încetat, în ordinea paginii."""
    taiere = html.find(_SEPARATOR)
    if taiere < 0:
        raise CdepFormatError("lista nu mai are secțiunea deputaților cu mandat încetat")
    in_functie = [_rand(r, incetat=False) for _, r in _RAND.findall(html[:taiere])]
    incetat = [_rand(r, incetat=True) for _, r in _RAND.findall(html[taiere:])]
    if not in_functie:
        raise CdepFormatError("lista nu conține deputați în funcție")
    ids = [d["id"] for d in in_functie + incetat]
    if len(ids) != len(set(ids)):
        raise CdepFormatError("același deputat apare de două ori în listă")
    return in_functie, incetat


def citeste_grupuri(html: str) -> list[dict]:
    """Grupurile cu numărul oficial de membri, așa cum îl afișează pagina grupurilor."""
    grupuri = [{"id": i, "name": _text(n), "members": int(m)} for i, n, m in _CARD.findall(html)]
    if not grupuri:
        raise CdepFormatError("pagina grupurilor nu mai are cardurile cu număr de membri")
    ids = [g["id"] for g in grupuri]
    if len(ids) != len(set(ids)):
        raise CdepFormatError("un grup apare de două ori")
    return grupuri


def instantaneu(
    html_lista: str,
    html_grupuri: str,
    chitante: dict[str, dict],
    fetched_at: str | None = None,
) -> dict:
    """Instantaneul pentru site; eșuează dacă lista nominală nu coincide cu numărul oficial."""
    deputati, incetat = citeste_lista(html_lista)
    grupuri = citeste_grupuri(html_grupuri)
    nominal: dict[str, int] = {}
    for d in deputati:
        nominal[d["groupId"]] = nominal.get(d["groupId"], 0) + 1
    oficial = {g["id"]: g["members"] for g in grupuri}
    diferente = sorted(
        f"grup {i}: oficial {oficial.get(i)}, nominal {nominal.get(i, 0)}"
        for i in set(oficial) | set(nominal)
        if oficial.get(i) != nominal.get(i, 0)
    )
    if diferente:
        raise CdepFormatError("lista nominală nu coincide cu grupurile: " + "; ".join(diferente))
    return {
        "sourceId": SOURCE_ID,
        "url": URL_LISTA,
        "urlGrupuri": URL_GRUPURI,
        "fetchedAt": fetched_at or datetime.now(UTC).isoformat(timespec="seconds"),
        "legislature": LEGISLATURA,
        "receipts": chitante,
        "seats": sum(oficial.values()),
        "groups": [{**g, "listed": nominal[g["id"]]} for g in grupuri],
        "deputies": deputati,
        "ended": incetat,
    }
