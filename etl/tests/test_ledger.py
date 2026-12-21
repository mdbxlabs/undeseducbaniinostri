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
