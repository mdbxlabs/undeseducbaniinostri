import json

from udbn_etl.cli import main


def test_cofog_din_fixture(tmp_path, cofog_doc, capsys):
    f = tmp_path / "doc.json"
    f.write_text(json.dumps(cofog_doc({("MIO_NAC", "GF07", "2023"): 1.0})))
    assert main(["--data-dir", str(tmp_path), "cofog", "--fixture", str(f)]) == 0
    assert "1 rânduri" in capsys.readouterr().out


def test_registry(capsys):
    assert main(["registry"]) == 0
    assert "eurostat-cofog" in capsys.readouterr().out


def test_cofog_export(tmp_path, cofog_doc):
    f = tmp_path / "doc.json"
    f.write_text(json.dumps(cofog_doc({("MIO_NAC", "GF07", "2023"): 0.1})))
    out = tmp_path / "out" / "cofog.json"
    assert (
        main(["--data-dir", str(tmp_path), "cofog", "--fixture", str(f), "--export", str(out)]) == 0
    )
    snap = json.loads(out.read_text())
    assert snap["rows"][0]["value"] == "0.1"  # text, nu float
    assert snap["receipt"] is None


def test_raspuns_fara_valori_e_eroare(tmp_path, cofog_doc):
    f = tmp_path / "doc.json"
    f.write_text(json.dumps(cofog_doc({("MIO_NAC", "GF07", "2023"): None})))
    assert main(["--data-dir", str(tmp_path), "cofog", "--fixture", str(f)]) == 3


def test_geo_se_imparte_pe_tari(monkeypatch, tmp_path):
    from udbn_etl import cli

    seen = {}

    def fake_fetch(self, source_id, url, **kw):
        seen["url"] = url
        from udbn_etl.ledger import FetchReceipt

        return FetchReceipt(source_id, url, "eroare", "l", "p", error="test"), None

    monkeypatch.setattr(cli.Ledger, "fetch", fake_fetch)
    main(["--data-dir", str(tmp_path), "cofog", "--geo", "RO,EU27_2020"])
    assert "geo=RO&" in seen["url"] and "geo=EU27_2020" in seen["url"]
