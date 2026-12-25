import hashlib

import httpx
import respx

from udbn_etl.ledger import Ledger

URL = "https://example.invalid/data.json"


@respx.mock
def test_ok_apoi_neschimbat(tmp_path):
    respx.get(URL).mock(return_value=httpx.Response(200, content=b'{"a":1}'))
    ledger = Ledger(tmp_path)
    r1, content = ledger.fetch("eurostat-cofog", URL, suffix=".json")
    assert r1.status == "ok" and content == b'{"a":1}'
    assert r1.sha256 == hashlib.sha256(b'{"a":1}').hexdigest()
    assert (tmp_path / r1.storage_path).read_bytes() == b'{"a":1}'
    assert r1.license == "reutilizare autorizată cu menționarea sursei (Eurostat)"

    r2, _ = ledger.fetch("eurostat-cofog", URL, suffix=".json")
    assert r2.status == "neschimbat"


@respx.mock
def test_eroarea_devine_chitanta(tmp_path):
    respx.get(URL).mock(return_value=httpx.Response(503))
    ledger = Ledger(tmp_path)
    r, content = ledger.fetch("eurostat-cofog", URL)
    assert r.status == "eroare" and r.http_status == 503 and r.error
    assert content is None
    assert ledger.receipts_path.read_text().count("\n") == 1


@respx.mock
def test_eroarea_de_retea_se_reincearca(tmp_path, monkeypatch):
    from udbn_etl import ledger as lg

    pauze: list[float] = []
    monkeypatch.setattr(lg, "_SOMN", pauze.append)
    ruta = respx.get(URL).mock(
        side_effect=[httpx.ConnectError("x"), httpx.ReadTimeout("x"), httpx.Response(200)]
    )
    r, _ = Ledger(tmp_path).fetch("eurostat-cofog", URL)
    assert r.status == "ok" and ruta.call_count == 3
    assert pauze == list(lg._REINCERCARI[:2])


@respx.mock
def test_eroarea_de_retea_persistenta_devine_chitanta(tmp_path, monkeypatch):
    from udbn_etl import ledger as lg

    monkeypatch.setattr(lg, "_SOMN", lambda _: None)
    ruta = respx.get(URL).mock(side_effect=httpx.ConnectError("x"))
    r, content = Ledger(tmp_path).fetch("eurostat-cofog", URL)
    assert r.status == "eroare" and content is None
    assert ruta.call_count == len(lg._REINCERCARI) + 1
