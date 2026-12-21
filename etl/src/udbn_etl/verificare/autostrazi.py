"""Verificarea autostrăzilor din OpenStreetMap față de surse oficiale (verificare încrucișată).

OpenStreetMap e o bază de date comunitară: valoarea ei se arată comparând-o cu surse oficiale.
Fiecare celulă a raportului e o comparație cu o sursă oficială:

1. **Loturile CNIR** (cnir.ro): pentru fiecare lot cu traseu GeoJSON oficial, se măsoară ce parte
   din traseul oficial are, la cel mult 400 m, o linie OSM în fiecare stare.
   - Lot în execuție (procent publicat sau ordin de începere a lucrărilor): traseul trebuie să fie
     în OSM în proporție de cel puțin 80 %, în construcție sau în exploatare.
   - Lot încă neînceput (licitație, contestație, proiectare): OSM nu trebuie să-l arate deschis
     circulației (sub 50 % din traseu în exploatare). Lipsa lui din OSM e compatibilă.
2. **Lungimea oficială** (Eurostat `road_if_motorwa`, raportarea României): autostrăzile deschise
   în OSM nu pot fi mai puține decât cifra oficială a ultimului an și nici mai multe decât aceasta
   plus 250 km pentru fiecare an trecut de atunci (ritmul maxim de construcție plauzibil).

Legăturile rutiere și nodurile („Legătură rutieră”, „Nod rutier”) nu intră în comparație: traseul
lor oficial e lipit de autostrăzi deja deschise (bretele, racorduri), deci culoarul de 400 m nu
le poate deosebi de drumul existent. Se compară doar loturile de traseu nou.

Rețeaua deschisă nu e comparată tronson cu tronson: nu există încă o sursă oficială deschisă cu
traseele în exploatare; raportul o spune.
"""

from __future__ import annotations

import json
import math
import re
from collections.abc import Callable
from datetime import date
from decimal import Decimal
from typing import Any

from shapely.geometry import LineString
from shapely.ops import unary_union

from . import Proba, Raport, puncteaza

Fetch = Callable[[str], tuple[bytes | None, str | None]]

BUFFER_M = 400.0
COVER_WORKS = 0.8
OPEN_MAX_NOT_STARTED = 0.5
GROWTH_KM_PER_YEAR = Decimal(250)
EUROSTAT_URL = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/road_if_motorwa"
    "?format=JSON&lang=EN&geo=RO&tra_infr=MWAY&unit=KM"
)


def _proiectie(lat0: float):
    k = math.cos(math.radians(lat0))

    def p(coords) -> list[tuple[float, float]]:
        return [(x * 111_320.0 * k, y * 110_540.0) for x, y, *_ in coords]

    return p


_LEGATURA = re.compile(r"\b(leg[aă]tur[aă] rutier[aă]|nod rutier)\b", re.I)


def traseu_nou(proiect: dict[str, Any]) -> bool:
    """Lot de autostradă sau drum expres pe traseu nou (nu legătură sau nod)."""
    return proiect.get("kind") == "proiectare_executie" and not _LEGATURA.search(
        proiect.get("title") or ""
    )


def in_executie(proiect: dict[str, Any]) -> bool:
    if proiect.get("progress") is not None:
        return True
    status = (proiect.get("status") or "").lower()
    return "începere lucrări" in status or "etapei de execuție" in status or "(oil)" in status


def acoperire(oficial_geojson: dict[str, Any], linii_osm: list[dict[str, Any]]) -> dict[str, float]:
    """Partea din traseul oficial aflată la cel mult 400 m de linii OSM, pe stări."""
    coords = []
    for f in oficial_geojson.get("features", []):
        g = f.get("geometry") or {}
        if g.get("type") == "LineString":
            coords.append(g["coordinates"])
        elif g.get("type") == "MultiLineString":
            coords.extend(g["coordinates"])
    coords = [c for c in coords if len(c) > 1]
    if not coords:
        return {}
    lat0 = sum(pt[1] for c in coords for pt in c) / sum(len(c) for c in coords)
    p = _proiectie(lat0)
    oficial = unary_union([LineString(p(c)) for c in coords])
    if oficial.length == 0:
        return {}
    zona = oficial.buffer(BUFFER_M * 5)
    out: dict[str, float] = {}
    for stare in ("exploatare", "constructie", "planificat"):
        linii = [
            LineString(p(ln["coords"]))
            for ln in linii_osm
            if ln["status"] == stare and len(ln["coords"]) > 1
        ]
        linii = [ln for ln in linii if ln.intersects(zona)]
        if not linii:
            out[stare] = 0.0
            continue
        aproape = unary_union(linii).buffer(BUFFER_M)
        out[stare] = oficial.intersection(aproape).length / oficial.length
    return out


def ultimul_oficial(indicatori: dict[str, Any]) -> tuple[str, str] | None:
    for ind in indicatori.get("indicators", []):
        if ind.get("id") == "autostrazi_km":
            serie = {an: v for an, (v, _f) in ind["series"].get("RO", {}).items() if v is not None}
            if serie:
                an = max(serie)
                return an, serie[an]
    return None


def verifica(
    osm: dict[str, Any],
    cnir: dict[str, Any],
    indicatori: dict[str, Any],
    fetch: Fetch,
    *,
    licenta: str,
    url_sursa: str,
    samanta: int,
    azi: date | None = None,
) -> Raport:
    raport = Raport(
        source_id="osm-autostrazi",
        licenta=licenta,
        url_sursa=url_sursa,
        samanta=samanta,
        instantaneu_sha256=osm.get("sha256"),
        instantaneu_fetched_at=osm.get("fetchedAt"),
        referinta_oficiala="https://www.cnir.ro/proiecte/",
    )
    loturi = [p for p in cnir["projects"] if traseu_nou(p) and p.get("geojson")]
    for lot in sorted(loturi, key=lambda p: p["id"]):
        content, sha = fetch(lot["geojson"])
        eticheta = f"cnir[id={lot['id']}]"
        if content is None:
            raport.probe.append(
                Proba(eticheta, lot["geojson"], "-", None, "indisponibil", None, "traseu oficial")
            )
            continue
        try:
            ac = acoperire(json.loads(content), osm["lines"])
        except (ValueError, KeyError, TypeError):
            ac = {}
        if not ac:
            raport.probe.append(
                Proba(eticheta, lot["geojson"], "-", None, "indisponibil", sha, "traseu ilizibil")
            )
            continue
        pe_site = (
            ", ".join(f"{s} {round(v * 100)}%" for s, v in ac.items() if v >= 0.01) or "absent"
        )
        if in_executie(lot):
            ok = ac["constructie"] + ac["exploatare"] >= COVER_WORKS
            oficial = f"în execuție: {lot.get('status')}"
        else:
            ok = ac["exploatare"] < OPEN_MAX_NOT_STARTED
            oficial = f"neînceput: {lot.get('status')}"
        raport.probe.append(
            Proba(
                eticheta=f"{eticheta}.stare",
                url=lot["link"],
                pe_site=pe_site,
                oficial=oficial,
                stare="identic" if ok else "diferit",
                fetch_sha256=sha,
                detaliu=lot["title"],
            )
        )

    oficial = ultimul_oficial(indicatori)
    deschis = Decimal(osm["totals"]["autostrada"]["exploatare"])
    if oficial is None:
        raport.probe.append(
            Proba(
                "$.totals.autostrada.exploatare", EUROSTAT_URL, str(deschis), None, "indisponibil"
            )
        )
    else:
        an, km = oficial
        ani = max(1, ((azi or date.today()).year - int(an)))
        jos, sus = Decimal(km), Decimal(km) + GROWTH_KM_PER_YEAR * ani
        raport.probe.append(
            Proba(
                eticheta="$.totals.autostrada.exploatare",
                url=EUROSTAT_URL,
                pe_site=str(deschis),
                oficial=f"{km} km la sfârșitul lui {an}; interval plauzibil între {jos} și {sus}",
                stare="identic" if jos <= deschis <= sus else "diferit",
            )
        )
    return puncteaza(raport, min_probe=10)
