"""Parser JSON-stat 2.0 (formatul API-ului de diseminare Eurostat).

Valorile sunt stocate liniar, în ordinea row-major a dimensiunilor din `id`.
Eurostat trimite `value` ca dicționar rar {index: valoare}: un index absent
înseamnă valoare lipsă (None), nu zero.
"""

from __future__ import annotations

from collections.abc import Iterator
from decimal import Decimal
from itertools import product
from typing import Any


class JsonStatError(ValueError):
    pass


def _categories(dim: dict[str, Any]) -> list[str]:
    index = dim["category"]["index"]
    if isinstance(index, list):
        return list(index)
    ordered = sorted(index.items(), key=lambda kv: kv[1])
    positions = [pos for _, pos in ordered]
    if positions != list(range(len(positions))):
        raise JsonStatError("indexul categoriilor nu este continuu de la 0")
    return [code for code, _ in ordered]


def _lookup(container: Any, i: int) -> Any:
    if container is None:
        return None
    if isinstance(container, list):
        return container[i] if i < len(container) else None
    return container.get(str(i))


def iter_observations(doc: dict[str, Any]) -> Iterator[dict[str, Any]]:
    """Produce câte un dicționar per celulă: codurile dimensiunilor + `value` + `flag`."""
    if doc.get("class") != "dataset" or doc.get("version") != "2.0":
        raise JsonStatError("documentul nu este un dataset JSON-stat 2.0")
    ids: list[str] = doc["id"]
    sizes: list[int] = doc["size"]
    if len(ids) != len(sizes):
        raise JsonStatError("`id` și `size` au lungimi diferite")
    cats = [_categories(doc["dimension"][d]) for d in ids]
    for d, c, s in zip(ids, cats, sizes, strict=True):
        if len(c) != s:
            raise JsonStatError(f"dimensiunea {d}: {len(c)} categorii, dar size={s}")

    values = doc.get("value")
    statuses = doc.get("status")
    for i, combo in enumerate(product(*cats)):
        raw = _lookup(values, i)
        flag = _lookup(statuses, i)
        # Decimal din reprezentarea text: fără erori binare de virgulă mobilă.
        value = None if raw is None else Decimal(str(raw))
        yield {**dict(zip(ids, combo, strict=True)), "value": value, "flag": flag or None}
