"""Contractele de drumuri din TED CSV. Fixture-urile sunt sintetice, construite aici."""

import io
import zipfile

import pytest

from udbn_etl.ted import drumuri

HEADER = (
    "ID_NOTICE_CAN,TED_NOTICE_URL,YEAR,DT_DISPATCH,CAE_NAME,CAE_NATIONALID,ISO_COUNTRY_CODE,"
    "CPV,LOT_NUMBER,TITLE,NUMBER_OFFERS,AWARD_VALUE_EURO,WIN_NAME,WIN_NATIONALID,CANCELLED,"
    "B_FRA_AGREEMENT"
)


def _zip(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("export.csv", "\n".join([HEADER, *lines]) + "\n")
    return buf.getvalue()


SYNTHETIC = [
    # autostradă, CNAIR după CUI, valoare cu zecimale
    "1001,http://t/1001,2019,15/03/19,Firma de test,RO 16054368,RO,45233110,1,"
    '"Autostrada Test, Secțiunea 1",4,123456789.5,Constructor Sintetic SA,RO111,,N',
    # drum național, CNADNR după nume, fără valoare (rămâne goală, nu zero)
    "1002,http://t/1002,2019,20/04/19,Compania Nationala de Autostrazi si Drumuri Nationale "
    "din Romania SA,,RO,45233120,,Reabilitare DN test,2,,Alt Constructor,RO222,,N",
    # alt cumpărător: ignorat
    "1003,http://t/1003,2019,01/05/19,Primaria Test,RO999,RO,45233120,,Strada test,1,1000,X,RO1,,N",
    # altă țară: ignorat
    "1004,http://t/1004,2019,01/05/19,CNAIR,16054368,BG,45233120,,Test,1,1000,X,1,,N",
    # CPV care nu e de drumuri (deszăpezire): ignorat
    "1005,http://t/1005,2019,01/05/19,CNAIR,16054368,RO,90620000,,Deszăpezire,1,1000,X,1,,N",
    # anulat: ignorat
    "1006,http://t/1006,2019,01/05/19,CNAIR,16054368,RO,45233120,,Anulat,1,1000,X,1,1,N",
    # proiectare, valoare negativă (cod de lipsă) → None
    "1007,http://t/1007,2019,01/06/19,C.N.A.I.R. S.A.,,RO,71322000,,Proiectare drum expres test,"
    "3,-1,Proiectant,RO333,,Y",
]


def test_filters_buyer_country_cpv_and_cancelled():
    awards, header, stats = drumuri.read_awards(_zip(SYNTHETIC), 2019)
    assert [a.notice for a in awards] == ["1001", "1002", "1007"]
    assert stats == {"rows": 7, "ro": 6, "buyer": 5, "kept": 3}
    assert header[0] == "ID_NOTICE_CAN"


def test_values_stay_exact_and_missing_is_none():
    a1, a2, a3 = drumuri.read_awards(_zip(SYNTHETIC), 2019)[0]
    assert a1.value_eur == "123456789.50"
    assert a2.value_eur is None
    assert a3.value_eur is None
    assert a1.date == "2019-03-15"
    assert a1.kind == "autostrada" and a2.kind is None and a3.kind == "drum-expres"
    assert a1.category == "lucrari" and a3.category == "servicii"
    assert a3.framework is True and a1.framework is False
    assert a1.offers == 4


def test_missing_required_column_is_an_error():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("x.csv", "ID_NOTICE_CAN,CAE_NAME\n1,CNAIR\n")
    with pytest.raises(drumuri.DrumuriError, match="coloane lipsă"):
        drumuri.read_awards(buf.getvalue(), 2020)


def test_not_a_zip_is_an_error():
    with pytest.raises(drumuri.DrumuriError):
        drumuri.read_awards(b"not a zip", 2020)


def test_year_files_skips_deprecated_and_multi_year():
    cat = {
        "result": {
            "distributions": [
                {"title": {"en": "TED - Contract award notices 2019"}, "download_url": ["u2019"]},
                {"title": {"en": "TED - Contract award notices 2018-2023"}, "download_url": ["x"]},
                {
                    "title": {"en": "c) TED - Contract award notices 2011-2020 (*deprecated)"},
                    "download_url": ["y"],
                },
                {"title": {"en": "TED - Contract notices 2019"}, "download_url": ["z"]},
                {"title": {"en": "TED - Contract award notices 2017"}, "access_url": ["u2017"]},
            ]
        }
    }
    assert drumuri.year_files(cat) == {2017: "u2017", 2019: "u2019"}


def test_snapshot_dedupes_and_indexes_winners():
    awards, _, _ = drumuri.read_awards(_zip([*SYNTHETIC, SYNTHETIC[0]]), 2019)
    snap = drumuri.web_snapshot(awards, {2019: {"status": "ok"}}, {"url": "u"})
    assert len(snap["rows"]) == 3
    assert snap["winners"][0] == ["111", "Constructor Sintetic SA"]
    assert snap["years"] == {"2019": {"status": "ok"}}
    assert snap["currency"] == "EUR"
