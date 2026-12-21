"""Contururile UAT-urilor (Eurostat GISCO, LAU 2023), simplificate, pe județe.

Fișierul GISCO acoperă toată UE (sute de MB), așa că îl citim în flux și păstrăm doar
România. Pentru România, codul LAU este codul SIRUTA al UAT-ului; îl verificăm față de
lista UAT-urilor din bugetele locale și refuzăm rezultatul dacă prea puține se potrivesc.

Licență: © EuroGeographics pentru limitele administrative; reutilizare cu atribuire.
"""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from typing import BinaryIO

import ijson
from shapely.geometry import mapping, shape

SOURCE_ID = "gisco-nuts3"  # aceeași sursă GISCO, alt set (LAU)
URL = "https://gisco-services.ec.europa.eu/distribution/v2/lau/geojson/LAU_RG_01M_2023_4326.geojson"
ATTRIBUTION = "© EuroGeographics pentru limitele administrative (Eurostat GISCO, LAU 2023)"
MIN_MATCH = 0.95


def _floats(coords):
    if isinstance(coords[0], (list, tuple)):
        return [_floats(c) for c in coords]
    return [float(coords[0]), float(coords[1])]


def _round(coords, nd: int):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], nd), round(coords[1], nd)]
    return [_round(c, nd) for c in coords]


def romanian_features(stream: BinaryIO) -> Iterator[dict]:
    for f in ijson.items(stream, "features.item"):
        if f.get("properties", {}).get("CNTR_CODE") == "RO":
            yield f


def build(
    features: Iterable[dict],
    county_of: dict[str, str],
    *,
    tolerance: float = 0.002,
    digits: int = 4,
) -> tuple[dict, list[str]]:
    """Întoarce (GeoJSON cu proprietățile siruta, name, county; semnale)."""
    out = []
    signals: list[str] = []
    seen = 0
    for f in features:
        seen += 1
        p = f["properties"]
        siruta = str(p.get("LAU_ID", "")).lstrip("0")
        county = county_of.get(siruta)
        if county is None:
            signals.append(f"LAU {p.get('LAU_ID')} ({p.get('LAU_NAME')}) nu e în bugetele locale")
            continue
        geom = shape(
            {"type": f["geometry"]["type"], "coordinates": _floats(f["geometry"]["coordinates"])}
        )
        geom = geom.simplify(tolerance, preserve_topology=True)
        if geom.is_empty or not geom.is_valid:
            signals.append(f"LAU {siruta}: geometrie invalidă după simplificare, sărită")
            continue
        g = mapping(geom)
        out.append(
            {
                "type": "Feature",
                "properties": {"siruta": siruta, "name": p.get("LAU_NAME"), "county": county},
                "geometry": {"type": g["type"], "coordinates": _round(g["coordinates"], digits)},
            }
        )
    if seen == 0:
        raise ValueError("nicio unitate LAU pentru România în fișier")
    share = len(out) / len(county_of) if county_of else 0
    if share < MIN_MATCH:
        raise ValueError(
            f"doar {len(out)} din {len(county_of)} UAT-uri au contur ({share:.0%}); "
            "codul LAU nu pare să fie SIRUTA"
        )
    return {"type": "FeatureCollection", "attribution": ATTRIBUTION, "features": out}, signals
