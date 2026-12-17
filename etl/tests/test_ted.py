"""TED: anunțuri sintetice, construite aici (nu sunt date reale)."""

from decimal import Decimal

import pytest

from udbn_etl.ted import atribuiri as ted


def notice(**kw):
    base = {
        "publication-number": "1-2026",
        "publication-date": "2026-01-02+01:00",
        "notice-type": "can-standard",
        "procedure-type": "open",
        "buyer-name": {"eng": ["Buyer"], "ron": ["Primăria Test"]},
        "buyer-identifier": ["RO 1234567"],
        "winner-name": {"ron": ["Firma A", "Firma B"]},
        "winner-identifier": ["RO 111", "222"],
        "winner-country": ["ROU", "ROU"],
        "result-value-notice": "1000.50",
        "result-value-cur-notice": ["RON"],
        "classification-cpv": ["33690000", "33600000"],
    }
    base.update(kw)
    return base


def test_ro_cui_normalizes_common_forms():
    assert ted.ro_cui("RO 11080242") == "11080242"
    assert ted.ro_cui("ro11080242") == "11080242"
    assert ted.ro_cui("35182347") == "35182347"
    assert ted.ro_cui("J40/123/2020") is None
    assert ted.ro_cui(None) is None


def test_parse_notice_keeps_names_and_ids_apart():
    sig: list[str] = []
    n = ted.parse_notice(notice(**{"winner-name": {"ron": ["Firma A", "Firma B", "Firma A"]}}), sig)
    assert n.buyers.names == ["Primăria Test"] and n.buyers.ids == ["1234567"]
    assert n.winners.names == ["Firma A", "Firma B"]  # numele se repetă pe loturi
    assert n.winners.ids == ["111", "222"] and n.winners.all_ro
    assert n.value == "1000.50" and n.currency == "RON"
    assert n.date == "2026-01-02"
    assert sig == []


def test_decimal_input_never_goes_through_float():
    sig: list[str] = []
    raw = ted.parse_json(b'{"notices":[{"result-value-notice": 16492762.35}]}')
    assert raw["notices"][0]["result-value-notice"] == Decimal("16492762.35")
    n = ted.parse_notice(notice(**{"result-value-notice": Decimal("16492762.35")}), sig)
    assert n.value == "16492762.35"


def test_foreign_country_means_no_romanian_cui():
    sig: list[str] = []
    n = ted.parse_notice(
        notice(
            **{
                "winner-name": {"ron": ["GmbH", "Firma RO"]},
                "winner-identifier": ["123456789", "RO 111"],
                "winner-country": ["DEU", "ROU"],
            }
        ),
        sig,
    )
    assert not n.winners.all_ro
    parties, how = ted.resolve(n.winners, {})
    assert how == "nume" and parties == [(None, "GmbH"), (None, "Firma RO")]


def test_resolve_never_pairs_names_and_ids_by_position():
    # Pe anunțuri reale, ordinea numelor nu corespunde ordinii codurilor.
    p = ted.Parties(names=["A", "B"], ids=["111", "222"], all_ro=True)
    parties, how = ted.resolve(p, {"111": "B SRL"})
    assert how == "cui" and parties == [("111", "B SRL"), ("222", None)]
    single, how1 = ted.resolve(ted.Parties(["A"], ["111"], True), {})
    assert how1 == "pereche" and single == [("111", "A")]
    names_only, how2 = ted.resolve(ted.Parties(["A", "B", "C"], ["111"], True), {})
    assert how2 == "nume" and [c for c, _ in names_only] == [None, None, None]


def test_names_by_cui_only_from_single_pairs():
    sig: list[str] = []
    one = ted.parse_notice(
        notice(**{"winner-name": {"ron": ["Firma A"]}, "winner-identifier": ["RO 111"]}), sig
    )
    two = ted.parse_notice(notice(**{"publication-number": "2-2026"}), sig)
    assert ted.names_by_cui([one, two], "winners") == {"111": "Firma A"}


def test_value_without_currency_or_with_two_currencies_is_left_empty():
    sig: list[str] = []
    a = ted.parse_notice(notice(**{"result-value-cur-notice": None}), sig)
    b = ted.parse_notice(notice(**{"result-value-cur-notice": ["RON", "EUR"]}), sig)
    assert a.value is None and b.value is None and b.currency is None
    assert len(sig) >= 2


def test_missing_value_stays_none_not_zero():
    sig: list[str] = []
    n = ted.parse_notice(notice(**{"result-value-notice": None}), sig)
    assert n.value is None


def test_fetch_month_pages_until_total_and_checks_count():
    pages = {1: [{"publication-number": f"{i}-2026"} for i in range(250)], 2: [{"x": 1}] * 10}
    calls = []

    def fetch(body):
        calls.append(body["page"])
        assert body["limit"] == ted.PAGE_SIZE and "2026" in body["query"]
        return {"notices": pages[body["page"]], "totalNoticeCount": 260}, f"sha-p{body['page']}"

    got = ted.fetch_month(fetch, 2026, 2)
    assert len(got) == 260
    assert calls == [1, 2]
    # Fiecare anunț poartă fetch_id-ul paginii din care a venit.
    assert got[0][1] == "sha-p1" and got[-1][1] == "sha-p2"

    def short(body):
        return {"notices": [] if body["page"] > 1 else [{}], "totalNoticeCount": 5}, "sha"

    with pytest.raises(ted.TedError):
        ted.fetch_month(short, 2026, 2)


def test_month_query_covers_whole_month():
    q = ted.month_query(2024, 2)
    assert "publication-date>=20240201" in q and "publication-date<=20240229" in q
    assert "buyer-country=ROU" in q


def test_web_snapshot_dedupes_parties_by_cui_and_notices_by_number():
    sig: list[str] = []
    a = ted.parse_notice(
        notice(**{"winner-name": {"ron": ["Firma A"]}, "winner-identifier": ["RO 111"]}), sig
    )
    b = ted.parse_notice(notice(**{"publication-number": "2-2026"}), sig)
    snap, stats = ted.web_snapshot([a, b, a], {"months": {}})
    assert len(snap["notices"]) == 2
    assert snap["winners"] == [["111", "Firma A"], ["222", None]]
    assert snap["notices"][1][5] == [0, 1]
    assert stats["winners:pereche"] == 1 and stats["winners:cui"] == 1
    assert snap["notices"][0][10] == ["33"]


def test_every_notice_row_points_to_its_receipt():
    sig: list[str] = []
    a = ted.parse_notice(notice(), sig, "sha-a")
    b = ted.parse_notice(notice(**{"publication-number": "2-2026"}), sig, "sha-b")
    c = ted.parse_notice(notice(**{"publication-number": "3-2026"}), sig, "sha-a")
    d = ted.parse_notice(notice(**{"publication-number": "4-2026"}), sig)
    receipts = {"sha-a": {"url": "https://x", "status": "ok", "fetchedAt": "t", "license": "L"}}
    snap, _ = ted.web_snapshot([a, b, c, d], {"months": {}}, receipts)
    assert snap["columns"][-1] == "fetch"
    # Descărcările sunt în ordinea primei apariții; un anunț fără descărcare are None.
    assert [f["id"] for f in snap["fetches"]] == ["sha-a", "sha-b"]
    assert snap["fetches"][0]["status"] == "ok" and snap["fetches"][1] == {"id": "sha-b"}
    assert [row[-1] for row in snap["notices"]] == [0, 1, 0, None]
