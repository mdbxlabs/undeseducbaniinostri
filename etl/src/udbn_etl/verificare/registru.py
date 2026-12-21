"""Aplică nivelurile verificării în `packages/registry/sources.json`.

Fișierul e formatat de Biome, așa că nu îl rescriem întreg: schimbăm doar liniile `status`,
`verifiedAt` și `verifiedBy` din blocul sursei, ca diferența să arate exact ce s-a decis.
"""

from __future__ import annotations

import re
from datetime import date

from . import Nivel


def _bloc(text: str, source_id: str) -> tuple[int, int]:
    start = text.index(f'"id": "{source_id}"')
    deschis = text.rindex("{", 0, start)
    adancime = 0
    for i in range(deschis, len(text)):
        if text[i] == "{":
            adancime += 1
        elif text[i] == "}":
            adancime -= 1
            if adancime == 0:
                return deschis, i + 1
    raise ValueError(f"blocul sursei {source_id} nu se închide")


def _camp(bloc: str, cheie: str) -> str | None:
    m = re.search(rf'"{cheie}": ("[^"]*"|null)', bloc)
    if m is None:
        return None
    return None if m.group(1) == "null" else m.group(1).strip('"')


def aplica(text: str, source_id: str, nivel: Nivel, azi: date) -> tuple[str, str | None]:
    """Textul nou al registrului și o descriere a schimbării (None dacă nu se schimbă nimic).

    - verde: sursa devine `activ`, `verifiedAt` = azi, `verifiedBy` = "automat". O verificare
      umană existentă nu e înlocuită.
    - rosu: o sursă activă revine `in-lucru`, fără `verifiedAt`: cifrele ei dispar de pe site
      până la o verificare nouă.
    - gri: nicio schimbare; decide un om.
    """
    a, b = _bloc(text, source_id)
    bloc = text[a:b]
    status = _camp(bloc, "status")
    de_cine = _camp(bloc, "verifiedBy")

    if nivel == "verde":
        if status == "activ" and de_cine == "om":
            return text, None
        nou = re.sub(r'"status": "[^"]*"', '"status": "activ"', bloc, count=1)
        verificat = f'"verifiedAt": "{azi.isoformat()}"'
        descriere = f"{source_id}: activ, verificată automat la {azi.isoformat()}"
    elif nivel == "rosu":
        if status != "activ":
            return text, None
        nou = re.sub(r'"status": "[^"]*"', '"status": "in-lucru"', bloc, count=1)
        verificat = '"verifiedAt": null'
        descriere = f"{source_id}: dezactivată, cifrele diferă de sursa oficială"
    else:
        return text, None

    # Înlocuiește `verifiedAt` (și un `verifiedBy` existent) cu perechea nouă, la același loc.
    m = re.search(r'( *)"verifiedAt": (?:"[^"]*"|null)(,\n *"verifiedBy": (?:"[^"]*"|null))?', nou)
    if m is None:
        raise ValueError(f"sursa {source_id} nu are câmpul verifiedAt")
    indent = m.group(1)
    de_cine_nou = '"automat"' if nivel == "verde" else "null"
    pereche = f'{indent}{verificat},\n{indent}"verifiedBy": {de_cine_nou}'
    nou = nou[: m.start()] + pereche + nou[m.end() :]
    return text[:a] + nou + text[b:], descriere
