"""Rezultate sintetice, construite aici (nu sunt date reale)."""

from udbn_etl.alegeri import rezultatevot as rv


def res(name, votes, null=1, present=None):
    valid = sum(votes.values())
    return {
        "name": name,
        "eligible_voters_total": 100,
        "present_voters_total": present if present is not None else valid + null,
        "votes_valid": valid,
        "votes_null": null,
        "candidates": [{"name": k, "votes": v} for k, v in votes.items()],
    }


def fake_api():
    pages = {
        "/7/result/national": res("România", {"A": 600, "B": 391, "C": 9}),
        "/nomenclatures/counties": [
            {"id": 10, "name": "Bistrița-Năsăud"},
            {"id": 99, "name": "Xyz"},
        ],
        "/7/result/national/10": res("Bistrița-Năsăud", {"A": 60, "B": 39, "C": 1}),
        "/nomenclatures/counties/10": {
            "localities": [{"id": 1017, "name": "Oraș"}, {"id": 1026, "name": "Sat"}]
        },
        "/7/result/national/10/1017": res("Oraș", {"A": 5, "B": 4, "C": 3}),
        "/7/result/diaspora": res("Diaspora", {"A": 7, "B": 3}),
        "/nomenclatures/countries": [{"id": "IT", "name": "Italia"}, {"id": "AF", "name": "Afg"}],
        "/7/result/diaspora/IT": res("Italia", {"A": 7, "B": 3}),
        "/7/result/diaspora/AF": res("Afg", {}, null=0),
    }
    return pages.__getitem__


def test_collect_keeps_parties_over_one_percent_and_exact_other():
    data, signals = rv.collect(fake_api(), 7, {"1017": "Bistrita Nasaud"})
    assert data["parties"] == ["A", "B"]  # C: 0,9 %, sub prag
    assert data["national"]["other"] == 9
    assert data["counties"]["Bistrita Nasaud"]["votes"] == [60, 39]
    u = data["uats"]["1017"]
    assert u["votes"] == [5, 4] and u["other"] == 3 and u["valid"] == 12
    assert any("Xyz" in s for s in signals)
    assert list(data["diaspora"]["countries"]) == ["IT"]
    assert data["diaspora"]["total"]["votes"] == [7, 3]
    assert not any("diaspora" in s for s in signals)


def test_check_flags_inconsistent_totals():
    sig: list[str] = []
    r = rv._counts(res("X", {"A": 5}))
    r["valid"] = 7
    rv.check(r, "X", sig)
    assert sig and "≠" in sig[0]


def test_norm_ignores_diacritics_and_punctuation():
    assert rv.norm("Bistrița-Năsăud") == rv.norm("Bistrita Nasaud") == "bistritanasaud"
