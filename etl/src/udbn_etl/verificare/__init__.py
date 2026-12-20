"""Verificarea automată a surselor, cu punctaj (docs/VERIFICARE.md).

Un verificator nu reface ETL-ul. Alege la întâmplare (cu o sămânță notată în raport) celule
din instantaneul publicat pe site, cere sursei oficiale **doar acea celulă**, o citește cu un
parser separat și compară valorile ca `Decimal`. Rezultatul e un nivel:

- `verde`: destule celule, toate identice, adresă oficială. Sursa poate deveni `activ`
  automat (`verifiedBy: "automat"`).
- `gri`: nimic greșit, dar nu destul de sigur (celule indisponibile, date revizuite de sursă
  după instantaneu, adresă neoficială). Se reîmprospătează datele sau decide un om.

Licența nu e o poartă de publicare (ca la DoveVannoINostriSoldi, unde `not-declared` e o
mențiune, nu un filtru). Raportul notează temeiul de reutilizare: licența declarată sau, când
lipsește, Legea 179/2022 (Directiva (UE) 2019/1024) pentru documentele sectorului public.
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

# Licențe deschise declarate explicit de editor.
LICENTE_DESCHISE = (
    "CC BY 4.0",
    "CC0 1.0",
    "OGL-ROU-1.0",
)
TEMEI_SECTOR_PUBLIC = (
    "Legea 179/2022 privind datele deschise și reutilizarea informațiilor din sectorul public "
    "(Directiva (UE) 2019/1024); textele oficiale sunt excluse de la dreptul de autor "
    "(Legea 8/1996, art. 9)"
)
TEMEI_UE = "Decizia 2011/833/UE privind reutilizarea documentelor Comisiei"

# Domenii oficiale: instituții publice românești și instituțiile UE. Instituțiile cu domeniu
# propriu (în afara .gov.ro) sunt enumerate explicit.
DOMENII_OFICIALE = (
    ".gov.ro",
    ".europa.eu",
    "europa.eu",
    "senat.ro",
    "cdep.ro",
    "just.ro",
    "ccr.ro",
    "mdlpa.ro",
    "insse.ro",
    "anaf.ro",
    "roaep.ro",
    "rezultatevot.ro",
    "integritate.eu",
    # Companiile naționale de drumuri: CNAIR (cnadnr.ro) și CNIR (cnir.ro). Nu cnair.ro: acel
    # domeniu aparține unui produs software fără legătură cu CNAIR.
    "cnadnr.ro",
    "cnir.ro",
)

MIN_PROBE = 10
# Partea maximă de valori actualizate de sursă după instantaneu care lasă sursa verde.
PRAG_REVIZII = 0.2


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
    temei: str = ""
    # Presa: sursa primară e chiar publicația (titlu și legătură), nu o instituție publică.
    editor_propriu: bool = False
    # O sursă neoficială (de exemplu OpenStreetMap) verificată încrucișat: fiecare celulă e
    # comparată cu o sursă oficială (decizia 14). Adresa sursei oficiale de referință.
    referinta_oficiala: str | None = None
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


def licenta_deschisa(licenta: str) -> bool:
    text = licenta.lower()
    if "de verificat" in text:
        return False
    return any(text.startswith(x.lower()) for x in LICENTE_DESCHISE)


def temei_reutilizare(licenta: str, url: str) -> str:
    """Licența declarată, dacă e deschisă; altfel temeiul legal al reutilizării."""
    if licenta_deschisa(licenta):
        return licenta
    host = (urlparse(url).hostname or "").lower()
    if host.endswith("europa.eu"):
        return TEMEI_UE
    return TEMEI_SECTOR_PUBLIC


def adresa_oficiala(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(host == d.lstrip(".") or host.endswith(d) for d in DOMENII_OFICIALE)


def puncteaza(raport: Raport, min_probe: int = MIN_PROBE) -> Raport:
    """Stabilește nivelul și motivele. Roșul are întâietate, apoi griul."""
    motive: list[str] = []
    stari = [p.stare for p in raport.probe]
    raport.temei = temei_reutilizare(raport.licenta, raport.url_sursa)

    diferite = [p for p in raport.probe if p.stare in ("diferit", "lipsa-oficial")]
    if diferite:
        for p in diferite[:5]:
            motive.append(f"{p.eticheta}: pe site {p.pe_site}, oficial {p.oficial or 'lipsă'}")
        raport.nivel, raport.motive = "rosu", motive
        return raport

    identice = stari.count("identic")
    revizuite = stari.count("revizuit")
    note: list[str] = []
    # Câteva valori actualizate de sursă după instantaneu (un anunț TED corectat, stadiul unei
    # legi) înseamnă date cu câteva ore mai vechi, nu greșite; ETL-ul le reîmprospătează.
    if revizuite and revizuite > PRAG_REVIZII * len(stari):
        motive.append(
            f"{revizuite} celule revizuite de sursă după instantaneu: de reîmprospătat datele"
        )
    elif revizuite:
        note.append(f"{revizuite} actualizate de sursă după instantaneu")
    if stari.count("indisponibil"):
        motive.append(f"{stari.count('indisponibil')} celule nu au putut fi descărcate")
    if identice < min_probe:
        motive.append(f"doar {identice} celule identice (minim {min_probe})")
    incrucisat = (
        raport.referinta_oficiala is not None
        and adresa_oficiala(raport.referinta_oficiala)
        and bool(raport.probe)
        and all(adresa_oficiala(p.url) for p in raport.probe)
    )
    if not adresa_oficiala(raport.url_sursa) and not raport.editor_propriu and not incrucisat:
        motive.append(f"adresa {raport.url_sursa} nu e pe un domeniu oficial cunoscut")

    raport.nivel = "gri" if motive else "verde"
    raport.motive = motive or ["; ".join([f"{identice} celule identice cu sursa oficială", *note])]
    return raport
