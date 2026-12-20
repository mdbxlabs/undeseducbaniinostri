"""Referințele către presă. Fluxurile și resursele sunt sintetice, construite aici."""

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from udbn_etl import politici
from udbn_etl.stiri import rss

CAZURI = json.loads(
    (
        Path(__file__).resolve().parents[2]
        / "packages"
        / "registry"
        / "src"
        / "politici.cazuri.json"
    ).read_text("utf-8")
)
FEED = rss.Feed("test", "Test", "https://example.test/rss")
RSS = """<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
<item><title>Deficitul bugetar a crescut</title><link>https://example.test/a</link>
<pubDate>Sat, 12 Dec 2026 10:00:00 +0200</pubDate><description>text lung</description></item>
<item><title>Meci de fotbal</title><link>https://example.test/b</link></item>
<item><title>Fără legătură</title><link>javascript:alert(1)</link></item>
<item><title>Buget nesigur</title><link>http://example.test/clar</link></item>
</channel></rss>""".encode()
ATOM = """<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Lotul 2 al autostrăzii a fost atribuit</title><link href="https://example.test/c"/>
<updated>2026-12-11T08:30:00Z</updated></entry></feed>""".encode()
NOW = datetime(2026, 12, 13, tzinfo=UTC)


def _resursa(**patch) -> politici.Resource:
    base = json.loads(json.dumps(CAZURI["base"]))
    pol = patch.pop("policy", {})
    base.update({"id": "presa-test", "sourceId": "presa-rss", "retentionDays": 7, **patch})
    base["policy"] = {**base["policy"], **pol}
    return politici.Resource.model_validate(base)


@pytest.fixture
def aprobata(monkeypatch):
    """Publicație cu titlul autorizat explicit (situație ipotetică, nu o aprobare reală)."""
    r = _resursa(allowedFields=["title", "url", "date"])
    monkeypatch.setattr(politici, "resource", lambda rid: r if rid == "presa-test" else None)
    return r


@pytest.fixture
def doar_legatura(monkeypatch):
    r = _resursa(allowedFields=[])
    monkeypatch.setattr(politici, "resource", lambda rid: r if rid == "presa-test" else None)
    return r


def test_fara_politica_nu_se_intoarce_nimic():
    assert rss.parse_feed(FEED, RSS) == []


def test_publicatiile_reale_nu_sunt_aprobate_la_lansare():
    for f in rss.FEEDS:
        res = politici.resource(f.resource_id)
        assert res is not None, f.id
        assert not politici.authorize(res, "display").ok, f.id
        assert rss.parse_feed(f, RSS) == []


def test_titlul_autorizat_se_pastreaza_fara_text_si_descriere(aprobata):
    items = rss.parse_feed(FEED, RSS, now=NOW)
    # doar https; „Meci de fotbal” nu are temă; javascript: și http: sunt excluse
    assert [i["url"] for i in items] == ["https://example.test/a"]
    a = items[0]
    assert a["displayMode"] == "authorized_title"
    assert a["displayText"] == "Deficitul bugetar a crescut"
    assert a["publishedAt"] == "2026-12-12T08:00+00:00"
    assert a["themes"] == ["buget"]
    assert a["classificationMethod"] == "rule"
    for interzis in ("description", "text", "rawTitle", "title", "body", "image", "enclosure"):
        assert interzis not in a


def test_fara_titlu_autorizat_ramane_legatura_neutra_si_titlul_nu_e_stocat(doar_legatura):
    (a,) = rss.parse_feed(FEED, RSS, now=NOW)
    assert a["displayMode"] == "neutral_link"
    assert a["displayText"] == "Citește articolul la Test"
    assert "Deficitul" not in json.dumps(a, ensure_ascii=False)


def test_titlul_peste_limita_devine_legatura_neutra(aprobata):
    lung = "Deficitul bugetar " + "a crescut " * 15
    assert len(lung) > rss.TITLE_LIMIT
    feed = f"<rss><channel><item><title>{lung}</title><link>https://example.test/x</link></item></channel></rss>"
    (a,) = rss.parse_feed(FEED, feed.encode(), now=NOW)
    assert a["displayMode"] == "neutral_link"
    assert lung.strip() not in json.dumps(a, ensure_ascii=False)


def test_limita_numara_spatiile_si_punctuatia(aprobata):
    exact = ("Buget " * 30)[: rss.TITLE_LIMIT].strip()
    feed = f"<rss><channel><item><title>{exact}</title><link>https://example.test/x</link></item></channel></rss>"
    (a,) = rss.parse_feed(FEED, feed.encode(), now=NOW)
    assert a["displayMode"] == "authorized_title"
    plus = exact + " !!!"
    feed = f"<rss><channel><item><title>{plus}</title><link>https://example.test/y</link></item></channel></rss>"
    (b,) = rss.parse_feed(FEED, feed.encode(), now=NOW)
    assert b["displayMode"] == "neutral_link"


def test_atom_si_teme(aprobata):
    (c,) = rss.parse_feed(FEED, ATOM, now=NOW)
    assert c["themes"] == ["drumuri"]
    assert c["publishedAt"] == "2026-12-11T08:30+00:00"


@pytest.mark.parametrize(
    ("title", "topics"),
    [
        ("Pensiile cresc din ianuarie", ["pensii"]),
        ("ANAF schimbă TVA-ul", ["taxe"]),
        ("Prețul la pompă: benzina se scumpește", ["carburanti"]),
        ("Inflația a scăzut, prețurile la alimente nu", ["inflatie"]),
        ("Lotul național a câștigat", []),
        ("Profesorii protestează", ["educatie"]),
        ("Elevator nou la mall", []),
        # Titluri reale clasificate greșit de regulile vechi, pe prefixe.
        ("Un pensionar rus este autorul atentatului de la Kiev", []),
        ("CASS pentru pensionari, din nou în discuție", ["pensii"]),
        ("Fritz cere retragerea președintelui Comisiei de apărare din Senat", []),
        ("Senatul american va investiga războiul cu Iranul", []),
        ("Propuneri pentru modificarea Legii RO-ALERT", ["legi"]),
        ("Merz vrea să scoată în afara legii partidul AfD", []),
        ("Un brand legendar de modă se închide", []),
        ("Industria viticolă a crescut datorită fondurilor UE", ["fonduri-ue"]),
        ("Datoria publică a ajuns la 60% din PIB", ["datorie"]),
        ("Accident grav pe Centura Brăilei", []),
        ("Subvenția pentru producătorii din sectorul primar", []),
        ("Primarul Capitalei anunță bugetul", ["buget", "localitati"]),
        ("Proiect de OUG pentru bugetul instanțelor", ["buget", "legi"]),
    ],
)
def test_topics(title, topics):
    assert rss.topics_of(title) == topics


@pytest.mark.parametrize(
    "title",
    [
        "DNA a început o anchetă privind licitația pentru autostradă",
        "Primarul, reținut într-un dosar de corupție privind achizițiile publice",
        "Fostul ministru al Sănătății, condamnat pentru abuz în serviciu: spitalul a pierdut banii",
        "Perchezițiile DIICOT la firma care a câștigat contractul pentru drumul expres",
    ],
)
def test_titlurile_cu_acuzatii_se_abtin(title):
    c = rss.classify_title(title)
    assert c.abstained and c.themes == []
    assert c.reason == "risc reputațional"


def test_un_titlu_fara_acuzatie_nu_se_abtine():
    c = rss.classify_title("Autostrada A7 se deschide pe 23 decembrie")
    assert not c.abstained and c.themes == ["drumuri"]


def test_merge_pastreaza_recente_cu_teme_cele_mai_noi_primele(aprobata):
    old = {
        "id": "1",
        "sourceId": "presa-test",
        "themes": ["buget"],
        "publishedAt": "2026-12-01T00:00+00:00",
    }
    kept = {
        "id": "2",
        "sourceId": "presa-test",
        "themes": ["buget"],
        "publishedAt": "2026-12-12T00:00+00:00",
    }
    fresh = [
        {
            "id": "3",
            "sourceId": "presa-test",
            "themes": ["datorie"],
            "publishedAt": "2026-12-12T12:00+00:00",
        },
        {
            "id": "4",
            "sourceId": "presa-test",
            "themes": [],
            "publishedAt": "2026-12-12T12:00+00:00",
        },
    ]
    out = rss.merge([old, kept], fresh, NOW)
    assert [x["id"] for x in out] == ["3", "2"]  # 1 e peste retenția de 7 zile; 4 nu are temă


def test_merge_scoate_publicatiile_care_nu_mai_sunt_autorizate():
    x = {
        "id": "1",
        "sourceId": "presa-digi24",
        "themes": ["buget"],
        "publishedAt": "2026-12-12T00:00+00:00",
    }
    assert rss.merge([x], [], NOW) == []


def test_merge_recalculeaza_temele_titlurilor_autorizate(aprobata):
    stale = {
        "id": "1",
        "sourceId": "presa-test",
        "displayMode": "authorized_title",
        "displayText": "Un pensionar rus, autorul atentatului",
        "themes": ["pensii"],
        "publishedAt": "2026-12-12T00:00+00:00",
    }
    assert rss.merge([stale], [], NOW) == []


def test_merge_nu_recalculeaza_legaturile_neutre(doar_legatura):
    x = {
        "id": "1",
        "sourceId": "presa-test",
        "displayMode": "neutral_link",
        "displayText": "Citește articolul la Test",
        "themes": ["buget"],
        "publishedAt": "2026-12-12T00:00+00:00",
    }
    assert rss.merge([x], [], NOW) == [x]


def test_xml_bomb_is_rejected(aprobata):
    bomb = (
        b'<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]>'
        b"<rss><channel><item><title>&a;</title></item></channel></rss>"
    )
    with pytest.raises(rss.ET.EntitiesForbidden):
        rss.parse_feed(FEED, bomb, now=NOW)
