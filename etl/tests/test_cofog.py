from decimal import Decimal

import pytest

from udbn_etl.eurostat import cofog
from udbn_etl.eurostat.jsonstat import JsonStatError

DIVS = [f"GF{n:02d}" for n in range(1, 11)]


def test_parse_si_flag(cofog_doc):
    d = cofog_doc({("MIO_NAC", "GF07", "2023"): 10.5}, flags={("MIO_NAC", "GF07", "2023"): "p"})
    (row,) = cofog.parse(d)
    assert row == cofog.CofogRow("RO", 2023, "S13", "GF07", "TE", "MIO_NAC", Decimal("10.5"), "p")


def test_lipsesc_dimensiuni():
    with pytest.raises(JsonStatError):
        cofog.parse({"version": "2.0", "class": "dataset", "id": ["geo"], "size": [1]})


def test_total_consistent(cofog_doc):
    vals = {("MIO_NAC", d, "2023"): 10.0 for d in DIVS}
    vals[("MIO_NAC", "TOTAL", "2023")] = 100.2  # rotunjire în toleranță
    assert cofog.check_consistency(cofog.parse(cofog_doc(vals))) == []


def test_total_inconsistent_e_semnalat(cofog_doc):
    vals = {("MIO_NAC", d, "2023"): 10.0 for d in DIVS}
    vals[("MIO_NAC", "TOTAL", "2023")] = 150.0
    (problem,) = cofog.check_consistency(cofog.parse(cofog_doc(vals)))
    assert "2023" in problem


def test_nu_compara_cand_lipsesc_valori(cofog_doc):
    vals = {("MIO_NAC", d, "2023"): 10.0 for d in DIVS[:-1]}
    vals[("MIO_NAC", "TOTAL", "2023")] = 999.0
    assert cofog.check_consistency(cofog.parse(cofog_doc(vals))) == []


def test_url_contine_filtrele():
    url = cofog.build_url()
    assert "gov_10a_exp" in url and "geo=RO" in url and "sector=S13" in url


def test_url_mai_multe_tari():
    url = cofog.build_url(geo=("RO", "EU27_2020"))
    assert "geo=RO" in url and "geo=EU27_2020" in url


def test_web_snapshot_pastreaza_doar_diviziunile(cofog_doc):
    d = cofog_doc(
        {
            ("PC_GDP", "GF07", "2023"): 5.2,
            ("PC_GDP", "GF0701", "2023"): 1.0,
            ("PC_GDP", "GF07", "2025"): None,
        }
    )
    rows = cofog.parse(d)
    full = {
        "source_id": cofog.SOURCE_ID,
        "receipt": {"fetched_at": "t", "sha256": "x", "url": "u", "license": "l"},
        "rows": [{**r.__dict__, "value": None if r.value is None else str(r.value)} for r in rows],
    }
    snap = cofog.web_snapshot(full)
    codes = {r[2] for r in snap["rows"]}
    assert codes == {"GF07"}
    assert {r[1] for r in snap["rows"]} == {2023}  # 2025 nu are nicio valoare
    assert snap["rows"][0][4] == "5.2"


def test_web_snapshot_gol_e_refuzat():
    full = {"source_id": cofog.SOURCE_ID, "receipt": {}, "rows": []}
    with pytest.raises(JsonStatError):
        cofog.web_snapshot(full)
