"""Proiectele politicii de coeziune 2014-2020 din România, pe localitate (Kohesio, CC0).

Sursa publică pentru fiecare operațiune denumirea, bugetul UE, fondul și coordonatele
declarate. Localitatea este UAT-ul în al cărui contur (GISCO LAU) cade punctul declarat
(Bucureștiul, din conturul județului, sub cheia `PMB-Bucuresti`);
pentru proiecte mari, punctul este adesea sediul beneficiarului, nu locul lucrării.
Proiectele fără coordonate, în afara contururilor sau cu puncte în mai multe localități se
numără separat și nu se repartizează: suma lor nu se poate împărți fără a inventa.
"""

from __future__ import annotations

import json
from decimal import Decimal, InvalidOperation
from typing import Any
from urllib.parse import quote

from shapely.geometry import Point, shape
from shapely.strtree import STRtree

SOURCE_ID = "kohesio-ro"
BASE = "https://cohesiondata.ec.europa.eu/resource/557j-pmg8.json"
FIELDS = (
    "operation_unique_identifier",
    "operation_name_programme_language",
    "project_eu_budget",
    "fund_code",
    "operation_start_date",
    "location_indicator_latitude_longitude",
)
TOP = 5
WHERE = "country='Romania'"


class ProiecteError(ValueError):
    pass


def build_url() -> str:
    return (
        f"{BASE}?$select={','.join(FIELDS)}&$where={quote(WHERE)}"
        "&$order=operation_unique_identifier&$limit=50000"
    )


def _euro(v: Any) -> Decimal | None:
    if v is None or v == "":
        return None
    try:
        d = Decimal(str(v))
    except InvalidOperation as exc:
        raise ProiecteError(f"valoare numerică nevalidă: {v!r}") from exc
    if not d.is_finite():
        raise ProiecteError(f"valoare nefinită: {v!r}")
    return d


def _points(v: Any) -> list[Point]:
    """„latitudine,longitudine|latitudine,longitudine…” → puncte (x=longitudine)."""
    out = []
    for part in str(v or "").split("|"):
        try:
            lat, lon = (float(x) for x in part.split(","))
        except ValueError:
            continue
        out.append(Point(lon, lat))
    return out


BUCURESTI = "PMB-Bucuresti"


def web_snapshot(content: bytes, contururi: dict, judete: dict, meta: dict) -> dict:
    raw = json.loads(content)
    if not isinstance(raw, list) or not raw:
        raise ProiecteError("răspuns gol sau neașteptat")
    keys = [f["properties"]["siruta"] for f in contururi["features"]]
    shapes = [shape(f["geometry"]) for f in contururi["features"]]
    for f in judete["features"]:
        if f["properties"]["county"] == "Bucuresti":
            keys.append(BUCURESTI)
            shapes.append(shape(f["geometry"]))
    tree = STRtree(shapes)
    uat: dict[str, list[dict]] = {}
    located = 0
    several = 0
    for r in raw:
        found = set()
        for point in _points(r.get("location_indicator_latitude_longitude")):
            hits = tree.query(point, predicate="intersects")
            if len(hits):
                # La frontieră punctul atinge două contururi: primul din fișier, determinist.
                found.add(keys[int(min(hits))])
        if len(found) > 1:
            several += 1
        if len(found) != 1:
            continue
        located += 1
        siruta = found.pop()
        ident = r.get("operation_unique_identifier") or {}
        eu = _euro(r.get("project_eu_budget"))
        uat.setdefault(siruta, []).append(
            {
                "id": ident.get("url", "") if isinstance(ident, dict) else str(ident),
                "name": (r.get("operation_name_programme_language") or "").strip()[:200],
                "eu": None if eu is None else format(eu, "f"),
                "fund": r.get("fund_code"),
                "start": (r.get("operation_start_date") or "")[:10] or None,
            }
        )
    if not uat:
        raise ProiecteError("niciun proiect localizat")
    by_uat = {}
    for siruta, items in sorted(uat.items()):
        cu_suma = [Decimal(p["eu"]) for p in items if p["eu"] is not None]
        items.sort(key=lambda p: (p["eu"] is None, -Decimal(p["eu"] or 0), p["id"]))
        by_uat[siruta] = {
            "count": len(items),
            "eu": format(sum(cu_suma, Decimal(0)), "f") if cu_suma else None,
            "top": items[:TOP],
        }
    return {
        "sourceId": SOURCE_ID,
        "url": meta["url"],
        "sha256": meta["sha256"],
        "fetchedAt": meta["fetchedAt"],
        "currency": "EUR",
        "total": len(raw),
        "located": located,
        "several": several,
        "byUat": by_uat,
    }
