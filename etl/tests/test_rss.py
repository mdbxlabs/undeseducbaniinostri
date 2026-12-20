"""Fluxurile RSS ale presei. Fluxurile sunt sintetice, construite aici."""

from datetime import UTC, datetime

import pytest

from udbn_etl.stiri import rss

FEED = rss.Feed("test", "Test", "https://example.test/rss")
RSS = """<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
<item><title>Deficitul bugetar a crescut</title><link>https://example.test/a</link>
<pubDate>Sat, 12 Dec 2026 10:00:00 +0200</pubDate><description>text lung</description></item>
<item><title>Meci de fotbal</title><link>https://example.test/b</link></item>
<item><title>Fără legătură</title><link>javascript:alert(1)</link></item>
</channel></rss>""".encode()
ATOM = """<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Lotul 2 al autostrăzii a fost atribuit</title><link href="https://example.test/c"/>
<updated>2026-12-11T08:30:00Z</updated></entry></feed>""".encode()


def test_rss_keeps_title_link_date_not_text():
    items = rss.parse_feed(FEED, RSS)
    assert [i["url"] for i in items] == ["https://example.test/a", "https://example.test/b"]
    a = items[0]
    assert a["date"] == "2026-12-12T08:00+00:00"
    assert a["topics"] == ["buget"]
    assert "description" not in a and "text" not in a
    assert items[1]["topics"] == []


def test_atom_and_topics():
    (c,) = rss.parse_feed(FEED, ATOM)
    assert c["topics"] == ["drumuri"]
    assert c["date"] == "2026-12-11T08:30+00:00"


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


def test_merge_keeps_recent_with_topics_newest_first():
    now = datetime(2026, 12, 13, tzinfo=UTC)
    old = {"id": "1", "topics": ["buget"], "date": "2026-09-01T00:00+00:00"}
    kept = {"id": "2", "topics": ["buget"], "date": "2026-12-01T00:00+00:00"}
    fresh = [
        {"id": "3", "topics": ["datorie"], "date": "2026-12-12T00:00+00:00"},
        {"id": "4", "topics": [], "date": "2026-12-12T00:00+00:00"},
    ]
    out = rss.merge([old, kept], fresh, now)
    assert [x["id"] for x in out] == ["3", "2"]


def test_merge_reclassifies_kept_titles():
    now = datetime(2026, 12, 13, tzinfo=UTC)
    stale = {
        "id": "1",
        "title": "Un pensionar rus, autorul atentatului",
        "topics": ["pensii"],
        "date": "2026-12-12T00:00+00:00",
    }
    assert rss.merge([stale], [], now) == []


def test_xml_bomb_is_rejected():
    bomb = (
        b'<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]>'
        b"<rss><channel><item><title>&a;</title></item></channel></rss>"
    )
    with pytest.raises(rss.ET.EntitiesForbidden):
        rss.parse_feed(FEED, bomb)
