"""Verificarea automată a surselor, cu punctaj (docs/VERIFICARE.md).

Un verificator nu reface ETL-ul. Alege la întâmplare (cu o sămânță notată în raport) celule
din instantaneul publicat pe site, cere sursei oficiale **doar acea celulă**, o citește cu un
parser separat și compară valorile ca `Decimal`. Rezultatul e un nivel:

- `verde`: destule celule, toate identice, licență cunoscută, adresă oficială. Sursa poate
  deveni `activ` automat (`verifiedBy: "automat"`).
- `gri`: nimic greșit, dar nu destul de sigur (licență neclară, celule indisponibile, date
  revizuite de sursă după instantaneu). Decide un om.
- `rosu`: o valoare de pe site diferă de sursa oficială fără o revizie care să o explice.
  O sursă activă se dezactivează și se deschide o problemă.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from decimal import Decimal, InvalidOperation
from typing import Literal
from urllib.parse import urlparse

Nivel = Literal["verde", "gri", "rosu"]
StareProba = Literal["identic", "diferit", "revizuit", "indisponibil", "lipsa-oficial"]

# Licențe care permit reutilizarea fără o decizie juridică nouă. Restul („de verificat”, texte
# libere) duc sursa în zona gri: licența e o întrebare juridică, nu una de calcul.
LICENTE_VERZI = (
    "CC BY 4.0",
    "CC0 1.0",
)

# Domenii oficiale: instituții publice românești și instituțiile UE.
DOMENII_OFICIALE = (".gov.ro", ".europa.eu", "europa.eu")

MIN_PROBE = 10


@dataclass(frozen=True)
class Proba:
    """O celulă comparată: ce arată site-ul și ce spune sursa oficială acum."""

    eticheta: str
    url: str
    pe_site: str
    oficial: str | None
    stare: StareProba
    fetch_sha256: str | None = None
    detaliu: str | None = None


@dataclass
class Raport:
    source_id: str
    licenta: str
    url_sursa: str
    samanta: int
    instantaneu_sha256: str | None
    instantaneu_fetched_at: str | None
    probe: list[Proba] = field(default_factory=list)
    nivel: Nivel = "gri"
    motive: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        d = asdict(self)
        d["probe"] = [asdict(p) for p in self.probe]
        return d


def la_fel(a: str, b: str) -> bool:
    """Egalitate numerică exactă (`Decimal`), indiferent de zerourile de la final."""
    try:
        return Decimal(a) == Decimal(b)
    except InvalidOperation:
        return a.strip() == b.strip()


def licenta_verde(licenta: str) -> bool:
    text = licenta.lower()
    if "de verificat" in text:
        return False
    return any(text.startswith(x.lower()) for x in LICENTE_VERZI)


def adresa_oficiala(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(host == d.lstrip(".") or host.endswith(d) for d in DOMENII_OFICIALE)


def puncteaza(raport: Raport, min_probe: int = MIN_PROBE) -> Raport:
    """Stabilește nivelul și motivele. Roșul are întâietate, apoi griul."""
    motive: list[str] = []
    stari = [p.stare for p in raport.probe]

    diferite = [p for p in raport.probe if p.stare in ("diferit", "lipsa-oficial")]
    if diferite:
        for p in diferite[:5]:
            motive.append(f"{p.eticheta}: pe site {p.pe_site}, oficial {p.oficial or 'lipsă'}")
        raport.nivel, raport.motive = "rosu", motive
        return raport

    identice = stari.count("identic")
    if stari.count("revizuit"):
        motive.append(
            f"{stari.count('revizuit')} celule revizuite de sursă după instantaneu: "
            "de reîmprospătat datele"
        )
    if stari.count("indisponibil"):
        motive.append(f"{stari.count('indisponibil')} celule nu au putut fi descărcate")
    if identice < min_probe:
        motive.append(f"doar {identice} celule identice (minim {min_probe})")
    if not licenta_verde(raport.licenta):
        motive.append(f"licența „{raport.licenta}” cere o decizie umană")
    if not adresa_oficiala(raport.url_sursa):
        motive.append(f"adresa {raport.url_sursa} nu e pe un domeniu oficial cunoscut")

    raport.nivel = "gri" if motive else "verde"
    raport.motive = motive or [f"{identice} celule identice cu sursa oficială"]
    return raport
