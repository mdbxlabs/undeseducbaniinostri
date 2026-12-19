"""Arhiva Parquet. Toate instantaneele de aici sunt SINTETICE, construite în test."""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

import duckdb
import pytest

from udbn_etl.parquet import CONVERTERS, ParquetError, Table, build, check_decimal, write_table


def _q(sql: str, *params: object) -> list[tuple]:
    con = duckdb.connect()
    try:
        return con.execute(sql, list(params)).fetchall()
    finally:
        con.close()


def test_check_decimal_pastreaza_textul_si_null() -> None:
    assert check_decimal("12.50", 2, "t") == "12.50"
    assert check_decimal("12.500", 2, "t") == "12.500"  # zerourile de la coadă nu pierd nimic
    assert check_decimal(None, 2, "t") is None
    assert check_decimal(7, 2, "t") == "7"


@pytest.mark.parametrize("value", ["1.234", "0.001"])
def test_check_decimal_refuza_pierderea_de_zecimale(value: str) -> None:
    with pytest.raises(ParquetError, match="zecimale"):
        check_decimal(value, 2, "t")


def test_check_decimal_refuza_float_si_text() -> None:
    with pytest.raises(ParquetError, match="float"):
        check_decimal(1.5, 2, "t")
    with pytest.raises(ParquetError, match="zecimal"):
        check_decimal("unu", 2, "t")
    with pytest.raises(ParquetError, match="nefinit"):
        check_decimal("NaN", 2, "t")


def test_write_table_sume_exacte_null_si_text_cu_virgule(tmp_path: Path) -> None:
    rows = [
        ("a", "0.10", 'Nume, cu virgulă și "ghilimele"'),
        ("b", "0.20", None),
        ("c", None, "x"),
    ]
    entry = write_table(
        Table(
            name="t",
            columns=[("id", "VARCHAR"), ("amount", "DECIMAL(20,2)"), ("label", "VARCHAR")],
            rows=rows,
            order_by="id",
            description="sintetic",
        ),
        tmp_path,
        tmp_path,
    )
    path = tmp_path / "t.parquet"
    assert entry["rows"] == 3
    total, nulls, kind = _q(
        "select sum(amount)::varchar, count(*) filter (where amount is null), typeof(sum(amount)) "
        "from read_parquet(?)",
        str(path),
    )[0]
    assert Decimal(total) == Decimal("0.30")  # cu float ar fi 0.30000000000000004
    assert nulls == 1
    assert kind.startswith("DECIMAL")
    assert _q("select label from read_parquet(?) where id = 'a'", str(path))[0][0] == rows[0][2]
    assert len(entry["sha256"]) == 64


def test_write_table_refuza_float_in_coloana_text(tmp_path: Path) -> None:
    t = Table("t", [("x", "VARCHAR")], [(1.5,)], "x", "sintetic")
    with pytest.raises(ParquetError, match="float"):
        write_table(t, tmp_path, tmp_path)


def _voturi_sintetice() -> dict:
    return {
        "sourceId": "cdep-voturi",
        "url": "https://exemplu.invalid/voturi",
        "fetchedAt": "2026-01-01T00:00:00+00:00",
        "votes": [
            {
                "id": "1",
                "at": "2026-01-01T10:00",
                "subject": "Vot sintetic",
                "present": 3,
                "da": 2,
                "nu": 1,
                "ab": 0,
                "nevot": 0,
                "joint": False,
                "deputiesPresent": 3,
                "groups": {
                    "A": {"da": 2, "nu": 0, "ab": 0, "nevot": 0},
                    "B": {"da": 0, "nu": 1, "ab": 0, "nevot": 0},
                },
            }
        ],
        "deputies": [
            {
                "id": "7",
                "name": "Persoană Sintetică",
                "group": "A",
                "listed": 1,
                "da": 1,
                "nu": 0,
                "ab": 0,
                "nevot": 0,
            }
        ],
    }


def test_build_scrie_manifest_cu_provenienta(tmp_path: Path) -> None:
    data = tmp_path / "date"
    data.mkdir()
    (data / "cdep-voturi.json").write_text(json.dumps(_voturi_sintetice()), encoding="utf-8")
    out = tmp_path / "pq"
    m = build(data, out, ["cdep-voturi.json"])
    names = [t["name"] for t in m["datasets"][0]["tables"]]
    assert names == ["cdep_voturi", "cdep_voturi_grupuri", "cdep_voturi_deputati"]
    assert m["datasets"][0]["tables"][0]["provenance"][0]["url"] == "https://exemplu.invalid/voturi"
    assert json.loads((out / "manifest.json").read_text())["version"] == 1
    assert not (out / ".lucru").exists()
    da = _q("select sum(da) from read_parquet(?)", str(out / "cdep_voturi_grupuri.parquet"))[0][0]
    assert da == 2


def test_build_opreste_si_curata_la_eroare(tmp_path: Path) -> None:
    data = tmp_path / "date"
    data.mkdir()
    snap = {
        "sourceId": "ue-coeziune",
        "url": "https://exemplu.invalid",
        "sha256": "0" * 64,
        "fetchedAt": "2026-01-01",
        "currency": "EUR",
        "rows": [
            {
                "ms": "RO",
                "fund": "X",
                "eu_amount": "1.005",
                "total_amount": "2",
                "total_eligible_expenditure": None,
                "referenceDate": "2026-01-01",
            }
        ],
    }
    (data / "fonduri.json").write_text(json.dumps(snap), encoding="utf-8")
    with pytest.raises(ParquetError, match="eu_amount"):
        build(data, tmp_path / "pq", ["fonduri.json"])
    assert not (tmp_path / "pq" / ".lucru").exists()


def test_fiecare_convertor_are_instantaneul_in_depozit() -> None:
    data = Path(__file__).resolve().parents[2] / "apps/web/src/data"
    for name in CONVERTERS:
        assert (data / name).exists(), name
