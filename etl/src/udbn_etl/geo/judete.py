"""Contururile județelor (Eurostat GISCO, NUTS 3) simplificate pentru hartă.

Licență: © EuroGeographics pentru limitele administrative; reutilizare cu atribuire.
"""

from __future__ import annotations

import json

from shapely.geometry import mapping, shape

from ..mdlpa.uat import county_name

SOURCE_ID = "gisco-nuts3"
URL = (
    "https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/"
    "NUTS_RG_10M_2024_4326_LEVL_3.geojson"
)
ATTRIBUTION = "© EuroGeographics pentru limitele administrative (Eurostat GISCO)"


def _round(coords, nd: int):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], nd), round(coords[1], nd)]
    return [_round(c, nd) for c in coords]


def build(content: bytes, *, tolerance: float = 0.01, digits: int = 3) -> dict:
    doc = json.loads(content)
    features = []
    for f in doc["features"]:
        p = f["properties"]
        if p.get("CNTR_CODE") != "RO":
            continue
        geom = shape(f["geometry"]).simplify(tolerance, preserve_topology=True)
        if geom.is_empty or not geom.is_valid:
            raise ValueError(f"geometrie invalidă după simplificare: {p['NUTS_ID']}")
        g = mapping(geom)
        features.append(
            {
                "type": "Feature",
                "properties": {"nuts": p["NUTS_ID"], "county": county_name(p["NUTS_NAME"])},
                "geometry": {"type": g["type"], "coordinates": _round(g["coordinates"], digits)},
            }
        )
    if len(features) != 42:
        raise ValueError(f"așteptam 42 de județe, am găsit {len(features)}")
    return {"type": "FeatureCollection", "attribution": ATTRIBUTION, "features": features}
