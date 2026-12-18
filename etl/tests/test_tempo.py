"""Teste ale fluxului TEMPO cu un server SIMULAT (răspunsuri inventate)."""

import json

import pytest

from udbn_etl.ins import tempo

MATRIX = {
    "matrixName": "POPULATIA DUPA DOMICILIU (test)",
    "details": {"matMaxDim": 6, "matUMSpec": 0, "matRegJ": 0},
    "dimensionsMap": [
        {
            "label": "Varste si grupe de varsta",
            "options": [{"label": "Total", "nomItemId": 1, "offset": 1, "parentId": None}],
        },
        {
            "label": "Sexe",
            "options": [{"label": "Total ", "nomItemId": 2, "offset": 1, "parentId": None}],
        },
        {
            "label": "Judete",
            "options": [
                {"label": "TOTAL", "nomItemId": 3, "offset": 1, "parentId": None},
                {"label": "Test", "nomItemId": 4, "offset": 2, "parentId": None},
            ],
        },
        {
            "label": "Localitati ",
            "options": [
                {"label": "100 MUNICIPIUL A", "nomItemId": 5, "offset": 1, "parentId": 4},
                {"label": "200 B", "nomItemId": 6, "offset": 2, "parentId": 4},
            ],
        },
        {
            "label": "Ani",
            "options": [
                {"label": "Anul 2024", "nomItemId": 7, "offset": 1, "parentId": None},
                {"label": "Anul 2025", "nomItemId": 8, "offset": 2, "parentId": None},
            ],
        },
        {
            "label": "UM: Numar persoane",
            "options": [{"label": "Numar persoane", "nomItemId": 9, "offset": 1, "parentId": None}],
        },
    ],
}

CSV = (
    "Varste si grupe de varsta, Sexe, Judete, Localitati , Ani, UM: Numar persoane, Valoare\n"
    "Total,Total ,Test,100 MUNICIPIUL A,Anul 2024,Numar persoane,1000\n"
    "Total,Total ,Test,100 MUNICIPIUL A,Anul 2025,Numar persoane,990\n"
    "Total,Total ,Test,200 B,Anul 2025,Numar persoane,:\n"
)


def test_flux_complet():
    calls = []

    def post(url, body):
        calls.append((url, body))
        if url.endswith("/matrix/POP107D"):
            assert len(body["arr"][3]) == 2  # localitățile județului
            return json.dumps({"encodedQuery": "abc", "resultTable": ""}).encode()
        assert body["encQuery"] == "abc"
        return CSV.encode()

    data, notes = tempo.population_by_locality(lambda url: MATRIX, post, [2024, 2025])
    assert data == {"100": {2024: 1000, 2025: 990}}
    assert notes == ["200 2025: valoare lipsă „:”"]
    assert [c[0].rsplit("/", 1)[-1] for c in calls] == ["POP107D", "pivot"]


def test_limita_de_celule():
    with pytest.raises(tempo.TempoError):
        tempo.build_selection(
            [[{"label": "x", "nomItemId": i, "offset": i, "parentId": None} for i in range(200)]]
            * 2
        )


def test_csv_neasteptat():
    with pytest.raises(tempo.TempoError):
        tempo.parse_csv("nimic")
