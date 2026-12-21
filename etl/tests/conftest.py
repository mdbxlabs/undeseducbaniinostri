from __future__ import annotations

from itertools import product
from typing import Any

import pytest


def make_cofog_doc(values: dict[tuple[str, str, str], float], flags=None) -> dict[str, Any]:
    """Construiește un document JSON-stat SINTETIC, cu structura Eurostat gov_10a_exp.

    Cifrele din teste sunt inventate și nu apar niciodată pe site.
    """
    units = sorted({k[0] for k in values})
    cofogs = sorted({k[1] for k in values})
    years = sorted({k[2] for k in values})
    dims = {
        "freq": ["A"],
        "unit": units,
        "sector": ["S13"],
        "cofog99": cofogs,
        "na_item": ["TE"],
        "geo": ["RO"],
        "time": years,
    }
    ids = list(dims)
    value: dict[str, float] = {}
    status: dict[str, str] = {}
    for i, combo in enumerate(product(*dims.values())):
        key = (combo[1], combo[3], combo[6])
        if key in values:
            value[str(i)] = values[key]
        if flags and key in flags:
            status[str(i)] = flags[key]
    return {
        "version": "2.0",
        "class": "dataset",
        "label": "SINTETIC - fixture de test",
        "id": ids,
        "size": [len(v) for v in dims.values()],
        "dimension": {
            d: {"category": {"index": {c: j for j, c in enumerate(cats)}}}
            for d, cats in dims.items()
        },
        "value": value,
        "status": status,
        "extension": {"udbn": "date sintetice pentru teste"},
    }


@pytest.fixture
def cofog_doc():
    return make_cofog_doc
