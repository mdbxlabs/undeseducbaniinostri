"""Autostrăzile și drumurile expres din România, din extrasul OpenStreetMap (Geofabrik).

Se descarcă extrasul zilnic pentru România (`.osm.pbf`) și suma lui de control MD5, publicată
lângă fișier; o sumă diferită oprește rularea. Din extras se păstrează doar căile cu:

- `highway=motorway` (autostradă) sau `highway=trunk` cu `ref=DExN` (drum expres): în exploatare;
- `highway=construction` cu `construction=motorway|trunk`: în construcție;
- `highway=proposed` cu `proposed=motorway|trunk`: planificate.

Lungimea se măsoară pe geometrie (sferă de rază medie, 6371,0088 km), doar pe partea din
interiorul conturului României (Eurostat GISCO). Autostrăzile sunt de obicei desenate în OSM ca
două căi cu sens unic, una pe fiecare sens; o cale cu sens unic numără deci jumătate, ca
lungimea să fie cea a drumului, nu suma carosabilelor. Rezultatul e o măsurătoare pe hartă, nu
lungimea oficială a contractelor sau a CNAIR.

Licență: Open Database License (ODbL) 1.0, © contribuitorii OpenStreetMap.
"""

from __future__ import annotations

import hashlib
import math
import re
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from decimal import ROUND_HALF_EVEN, Decimal
from pathlib import Path
from typing import Any

from shapely.geometry import LineString, MultiLineString, mapping, shape
from shapely.ops import linemerge, unary_union

SOURCE_ID = "osm-autostrazi"
URL = "https://download.geofabrik.de/europe/romania-latest.osm.pbf"
URL_MD5 = URL + ".md5"
URL_STATE = "https://download.geofabrik.de/europe/romania-updates/state.txt"
LICENSE = "ODbL 1.0"
ATTRIBUTION = "© contribuitorii OpenStreetMap (ODbL)"

EARTH_RADIUS_KM = 6371.0088
SIMPLIFY_DEG = 0.0015  # circa 150 m: destul pentru o hartă a țării
COORD_DIGITS = 4

STATUSES = ("exploatare", "constructie", "planificat")
KINDS = ("autostrada", "drum_expres")

_REF_A = re.compile(r"^A\d{1,2}$")
_REF_DEX = re.compile(r"^DEx\d{1,2}$")


class AutostraziError(ValueError):
    """Extrasul nu poate fi folosit (sumă de control greșită, rezultat neplauzibil)."""


def parse_md5(text: str) -> str:
    """Prima coloană din fișierul `.md5` publicat de Geofabrik."""
    token = text.strip().split()[0] if text.strip() else ""
    if not re.fullmatch(r"[0-9a-f]{32}", token):
        raise AutostraziError(f"fișier .md5 neașteptat: {text[:80]!r}")
    return token


def parse_state_timestamp(text: str) -> str | None:
    """Momentul datelor OSM din `state.txt` (ISO 8601, UTC)."""
    m = re.search(r"^timestamp=(.+)$", text, re.M)
    return m.group(1).replace("\\:", ":").strip() if m else None


def refs_of(tags: dict[str, str]) -> list[str]:
    """Referințele de autostradă (A1) sau drum expres (DEx12) din eticheta `ref`."""
    raw = tags.get("ref", "")
    out = []
    for token in re.split(r"[;,]", raw):
        t = token.strip().replace(" ", "")
        if _REF_A.match(t) or _REF_DEX.match(t):
            out.append(t)
    return out


def classify(tags: dict[str, str]) -> tuple[str, str] | None:
    """(tip, stare) pentru o cale, sau `None` dacă nu e autostradă ori drum expres."""
    hw = tags.get("highway")
    refs = refs_of(tags)
    is_dex = any(_REF_DEX.match(r) for r in refs)
    if hw == "motorway":
        return "autostrada", "exploatare"
    if hw == "trunk" and is_dex:
        return "drum_expres", "exploatare"
    for status, key in (("constructie", "construction"), ("planificat", "proposed")):
        if hw == key:
            target = tags.get(key)
            if target == "motorway":
                return "autostrada", status
            if target == "trunk" and is_dex:
                return "drum_expres", status
    return None


def is_oneway(tags: dict[str, str]) -> bool:
    """Sens unic declarat; pe `motorway` sensul unic e implicit în OSM."""
    ow = tags.get("oneway")
    if ow in ("yes", "1", "true", "-1"):
        return True
    if ow in ("no", "0", "false"):
        return False
    return tags.get("highway") == "motorway"


def length_km(coords: Iterable[tuple[float, float]]) -> float:
    """Lungimea unei linii (lon, lat) pe sferă, cu formula haversine."""
    total = 0.0
    prev = None
    for lon, lat in coords:
        if prev is not None:
            lon1, lat1 = map(math.radians, prev)
            lon2, lat2 = math.radians(lon), math.radians(lat)
            a = (
                math.sin((lat2 - lat1) / 2) ** 2
                + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
            )
            total += 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))
        prev = (lon, lat)
    return total


def _lines(geom: Any) -> list[LineString]:
    if geom.is_empty:
        return []
    if isinstance(geom, LineString):
        return [geom]
    if isinstance(geom, MultiLineString):
        return list(geom.geoms)
    return [g for g in getattr(geom, "geoms", []) if isinstance(g, LineString)]


@dataclass
class Way:
    id: int
    tags: dict[str, str]
    coords: list[tuple[float, float]]


@dataclass
class Road:
    ref: str
    kind: str
    names: set[str] = field(default_factory=set)
    km: dict[str, float] = field(default_factory=lambda: dict.fromkeys(STATUSES, 0.0))
    ways: int = 0


def _km_text(value: float) -> str:
    return str(Decimal(repr(value)).quantize(Decimal("0.1"), rounding=ROUND_HALF_EVEN))


def build(ways: Iterable[Way], country: Any) -> dict[str, Any]:
    """Agregă căile pe referință și stare; taie geometria la conturul țării."""
    roads: dict[str, Road] = {}
    pieces: dict[tuple[str, str], list[LineString]] = defaultdict(list)
    unnamed: dict[str, float] = dict.fromkeys(STATUSES, 0.0)
    seen = 0
    for w in ways:
        cls = classify(w.tags)
        if cls is None or len(w.coords) < 2:
            continue
        kind, status = cls
        clipped = _lines(LineString(w.coords).intersection(country))
        if not clipped:
            continue
        seen += 1
        factor = 0.5 if is_oneway(w.tags) else 1.0
        km = sum(length_km(line.coords) for line in clipped) * factor
        refs = refs_of(w.tags) or [""]
        ref = refs[0]
        if ref:
            kind = "drum_expres" if _REF_DEX.match(ref) else "autostrada"
        if not ref:
            unnamed[status] += km
            key = ("", status)
        else:
            road = roads.setdefault(ref, Road(ref=ref, kind=kind))
            road.km[status] += km
            road.ways += 1
            if w.tags.get("name"):
                road.names.add(w.tags["name"])
            key = (ref, status)
        pieces[key].extend(clipped)
    if seen == 0:
        raise AutostraziError("nicio cale de autostradă sau drum expres în extras")

    lines = []
    for (ref, status), parts in sorted(pieces.items()):
        union = unary_union(parts)
        merged = union if isinstance(union, LineString) else linemerge(_lines(union))
        simple = merged.simplify(SIMPLIFY_DEG, preserve_topology=False)
        for line in _lines(simple):
            coords = [[round(x, COORD_DIGITS), round(y, COORD_DIGITS)] for x, y in line.coords]
            if len(coords) >= 2:
                lines.append({"ref": ref or None, "status": status, "coords": coords})

    def order(r: Road) -> tuple[int, int, str]:
        num = int(re.sub(r"\D", "", r.ref) or 0)
        return (0 if r.kind == "autostrada" else 1, num, r.ref)

    out_roads = [
        {
            "ref": r.ref,
            "kind": r.kind,
            "name": sorted(r.names)[0] if r.names else None,
            "km": {s: _km_text(r.km[s]) for s in STATUSES},
            "ways": r.ways,
        }
        for r in sorted(roads.values(), key=order)
    ]
    totals = {
        kind: {
            s: _km_text(sum(r.km[s] for r in roads.values() if r.kind == kind)) for s in STATUSES
        }
        for kind in KINDS
    }
    return {
        "roads": out_roads,
        "totals": totals,
        "unnamedKm": {s: _km_text(unnamed[s]) for s in STATUSES},
        "lines": lines,
        "ways": seen,
    }


def read_ways(pbf: Path) -> list[Way]:
    """Căile relevante din extras, cu coordonatele nodurilor (pyosmium)."""
    import osmium

    keep: list[Way] = []

    class Handler(osmium.SimpleHandler):  # type: ignore[misc]
        def way(self, w: Any) -> None:
            hw = w.tags.get("highway")
            if hw not in ("motorway", "trunk", "construction", "proposed"):
                return
            tags = {t.k: t.v for t in w.tags}
            if classify(tags) is None:
                return
            coords = []
            for n in w.nodes:
                if not n.location.valid():
                    return
                coords.append((n.location.lon, n.location.lat))
            keep.append(Way(w.id, tags, coords))

    Handler().apply_file(str(pbf), locations=True)
    return keep


def country_shape(geojson: dict[str, Any]) -> Any:
    """Conturul României: reuniunea județelor din GISCO."""
    return unary_union([shape(f["geometry"]) for f in geojson["features"]]).buffer(0)


def md5_file(path: Path) -> str:
    h = hashlib.md5(usedforsecurity=False)
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def geometry_of(lines: list[dict[str, Any]]) -> dict[str, Any]:
    """Liniile ca GeoJSON (pentru verificare sau export)."""
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"ref": ln["ref"], "status": ln["status"]},
                "geometry": mapping(LineString(ln["coords"])),
            }
            for ln in lines
        ],
    }


def summary(result: dict[str, Any]) -> str:
    """Tabelul pe drumuri, pentru jurnalul rulării."""
    rows = [f"{'drum':7} {'tip':12} {'exploatare':>10} {'constructie':>11} {'planificat':>10}"]
    for r in result["roads"]:
        k = r["km"]
        rows.append(
            f"{r['ref']:7} {r['kind']:12} {k['exploatare']:>10} {k['constructie']:>11} "
            f"{k['planificat']:>10}"
        )
    u = result["unnamedKm"]
    rows.append(
        f"{'(fără)':7} {'':12} {u['exploatare']:>10} {u['constructie']:>11} {u['planificat']:>10}"
    )
    return "\n".join(rows)
