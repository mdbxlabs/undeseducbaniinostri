"""Regiunile de dezvoltare (NUTS 2), unite din contururile județelor (NUTS 3).

Codul regiunii e prefixul de 4 caractere al codului NUTS 3 al județului. Denumirile
sunt cele din clasificarea NUTS a Eurostat pentru România.
"""

from __future__ import annotations

from collections import defaultdict

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

NAMES = {
    "RO11": "Nord-Vest",
    "RO12": "Centru",
    "RO21": "Nord-Est",
    "RO22": "Sud-Est",
    "RO31": "Sud-Muntenia",
    "RO32": "București-Ilfov",
    "RO41": "Sud-Vest Oltenia",
    "RO42": "Vest",
}


def _round(coords, nd: int):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], nd), round(coords[1], nd)]
    return [_round(c, nd) for c in coords]


def build(judete: dict, digits: int = 3) -> dict:
    groups = defaultdict(list)
    counties = defaultdict(list)
    for f in judete["features"]:
        code = f["properties"]["nuts"][:4]
        if code not in NAMES:
            raise ValueError(f"regiune necunoscută: {code}")
        groups[code].append(shape(f["geometry"]).buffer(0))
        counties[code].append(f["properties"]["county"])
    if set(groups) != set(NAMES):
        raise ValueError(f"lipsesc regiuni: {sorted(set(NAMES) - set(groups))}")
    features = []
    for code in sorted(groups):
        # Contururile județelor sunt simplificate separat, deci între ele rămân fâșii
        # subțiri; o dilatare urmată de o contracție egală le închide.
        merged = unary_union([p.buffer(0.01) for p in groups[code]]).buffer(-0.01)
        g = mapping(merged.simplify(0.002, preserve_topology=True))
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "region": code,
                    "name": NAMES[code],
                    "counties": sorted(counties[code]),
                },
                "geometry": {"type": g["type"], "coordinates": _round(g["coordinates"], digits)},
            }
        )
    return {
        "type": "FeatureCollection",
        "attribution": judete.get("attribution"),
        "features": features,
    }
