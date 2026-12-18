"""Reaplicarea rezultatelor pe registrul curent. Registru și rezultate sintetice, din test."""

import json

from udbn_etl import cli


def test_reaplica_si_uneste_sumarul(tmp_path, monkeypatch):
    registru = tmp_path / "sources.json"
    registru.write_text(
        '[\n  {\n    "id": "x",\n    "status": "in-lucru",\n    "verifiedAt": null\n  },\n'
        '  {\n    "id": "y",\n    "status": "activ",\n    "verifiedAt": "2026-12-01",\n'
        '    "verifiedBy": "automat"\n  }\n]\n',
        "utf-8",
    )
    monkeypatch.setattr(cli, "_REGISTRY", registru)
    out = tmp_path / "verificari"
    out.mkdir()
    (out / "sumar.json").write_text(json.dumps([{"sursa": "y", "nivel": "verde"}]), "utf-8")
    sumar = tmp_path / "rulare.json"
    sumar.write_text(json.dumps([{"sursa": "x", "nivel": "verde", "motive": []}]), "utf-8")

    assert cli.main(["aplica-verificare", "--sumar", str(sumar), "--out", str(out)]) == 0
    text = registru.read_text("utf-8")
    assert '"status": "activ"' in text.split('"id": "y"')[0]
    unit = json.loads((out / "sumar.json").read_text("utf-8"))
    assert {x["sursa"] for x in unit} == {"x", "y"}


def test_verifica_fara_surse_scrie_sumar_gol(tmp_path):
    """`--sursa` și `--fara` pe aceeași sursă: nimic de verificat, dar sumarul vechi nu rămâne."""
    out = tmp_path / "rapoarte"
    cod = cli.main(
        [
            "--data-dir",
            str(tmp_path / "ledger"),
            "verifica",
            "--sursa",
            "anap-sicap",
            "--fara",
            "anap-sicap",
            "--out",
            str(out),
        ]
    )
    assert cod == 0
    assert (out / "sumar.json").read_text("utf-8").strip() == "[]"
