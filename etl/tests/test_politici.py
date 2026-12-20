"""Politica resurselor. Cazurile sunt aceleași ca în TypeScript (politici.cazuri.json)."""

import json
from pathlib import Path

import pytest

from udbn_etl import politici
from udbn_etl.registry import load_registry

CAZURI = json.loads(
    (
        Path(__file__).resolve().parents[2]
        / "packages"
        / "registry"
        / "src"
        / "politici.cazuri.json"
    ).read_text("utf-8")
)


def _resursa(patch: dict) -> politici.Resource:
    base = json.loads(json.dumps(CAZURI["base"]))
    pol = patch.get("policy", {})
    base.update({k: v for k, v in patch.items() if k != "policy"})
    base["policy"] = {**base["policy"], **pol}
    return politici.Resource.model_validate(base)


@pytest.mark.parametrize("caz", CAZURI["cases"], ids=lambda c: c["name"])
def test_cazuri_comune(caz):
    o = caz["opts"]
    d = politici.authorize(
        _resursa(caz["patch"]),
        caz["action"],
        fields=o.get("fields"),
        commercial_context=o.get("commercialContext", False),
        automated=o.get("automated", True),
    )
    assert {"ok": d.ok, "level": d.level} == caz["expect"]


def test_fiecare_sursa_are_politica():
    for s in load_registry().sources:
        assert politici.resources_of(s.id), f"{s.id} nu are politică"


def test_sursa_necunoscuta_este_refuzata():
    assert not politici.authorize_source("nu-exista", "display").ok
    with pytest.raises(politici.PoliticaRefuzata):
        politici.require("nu-exista", "acquire")


def test_ani_si_portalul_seap_sunt_blocate():
    for rid in ("ani-declaratii", "sicap-portal"):
        for action in ("acquire", "classify", "display", "redistribute", "archive"):
            assert not politici.authorize_resource(rid, action).ok


def test_nicio_testata_nu_poate_fi_descarcata_la_lansare():
    feeds = [r for r in politici.load_resources() if r.sourceId == "presa-rss"]
    assert len(feeds) == 9
    for r in feeds:
        assert not politici.authorize(r, "acquire").ok, r.id


def test_data_gov_ro_cere_zece_secunde_intre_cereri():
    # robots.txt al data.gov.ro: Crawl-Delay: 10 (sondă din 20.12.2026).
    assert politici.min_interval("anap-sicap") >= 10


def test_ledger_refuza_o_resursa_blocata_fara_cerere_de_retea(tmp_path):
    import httpx

    from udbn_etl.ledger import Ledger

    def handler(request):
        raise AssertionError("nu trebuie să existe nicio cerere de rețea")

    ledger = Ledger(tmp_path)
    client = httpx.Client(transport=httpx.MockTransport(handler))
    receipt, body = ledger.fetch(
        "presa-rss", "https://www.digi24.ro/rss", client=client, resource_id="presa-digi24"
    )
    assert body is None
    assert receipt.status == "eroare"
    assert receipt.error and receipt.error.startswith("POLITICA:")
    # refuzul rămâne în registrul descărcărilor
    assert (tmp_path / "receipts.jsonl").read_text("utf-8").count("POLITICA:") == 1


def test_ledger_refuza_sursa_presei_fara_resursa_aprobata(tmp_path):
    import httpx

    from udbn_etl.ledger import Ledger

    client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200)))
    receipt, body = Ledger(tmp_path).fetch("presa-rss", "https://x.test/rss", client=client)
    assert body is None and receipt.error.startswith("POLITICA:")


def test_ledger_descarca_o_sursa_permisa(tmp_path):
    import httpx

    from udbn_etl.ledger import Ledger

    client = httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, content=b"{}"))
    )
    receipt, body = Ledger(tmp_path).fetch("eurostat-cofog", "https://x.test/a.json", client=client)
    assert receipt.status == "ok" and body == b"{}"


def test_ledger_asteapta_intervalul_cerut_pe_aceeasi_gazda(tmp_path, monkeypatch):
    import httpx

    from udbn_etl import ledger as lg

    asteptari: list[float] = []
    monkeypatch.setattr(lg, "_SOMN", asteptari.append)
    lg._ULTIMA_CERERE.clear()

    class _Fals:
        def __init__(self, **kw):
            self.kw = kw

        def get(self, url):
            return httpx.Response(200, content=b"x", request=httpx.Request("GET", url))

        def close(self):
            pass

    monkeypatch.setattr(httpx, "Client", _Fals)

    led = lg.Ledger(tmp_path)
    led.fetch("anap-sicap", "https://data.gov.ro/a")
    led.fetch("anap-sicap", "https://data.gov.ro/b")
    assert len(asteptari) == 1 and 0 < asteptari[0] <= 10
