"""Verificarea prin reproducere. Instantanee sintetice, construite în test (nu date reale)."""

from udbn_etl.verificare import Raport
from udbn_etl.verificare.reproducere import compara, frunze

URL = "https://mfinante.gov.ro/x"


def _snap(valori: list[str], sha: str = "a" * 64, extra: bool = False) -> dict:
    rows = [[f"cod{i}", v] for i, v in enumerate(valori)]
    if extra:
        rows.insert(0, ["cod-nou", "1"])  # rând nou la început: nu trebuie să deplaseze cheile
    return {"sourceId": "x", "sha256": sha, "fetchedAt": "2026-12-01", "rows": rows}


def _raport() -> Raport:
    return Raport("mf-executie-bgc", "de verificat", URL, 1, None, None)


def test_frunzele_folosesc_cheia_randului_nu_pozitia():
    assert frunze(_snap(["10"]))["$.rows[r=cod0][#1]"][0] == "10"
    assert "$.rows[r=cod0][#1]" in frunze(_snap(["10"], extra=True))


def test_reproducere_identica_e_verde():
    pub = _snap([str(i) for i in range(40)])
    rep = _snap([str(i) for i in range(40)], extra=True)
    r = compara(pub, rep, _raport(), samanta=3, url_proba=URL)
    assert r.nivel == "verde", r.motive


def test_acelasi_fisier_alta_valoare_e_rosu():
    pub = _snap([str(i) for i in range(40)])
    rep = _snap([str(i + 1) for i in range(40)])
    assert compara(pub, rep, _raport(), samanta=3, url_proba=URL).nivel == "rosu"


def test_fisier_oficial_schimbat_e_revizie_gri():
    pub = _snap([str(i) for i in range(40)])
    rep = _snap([str(i + 1) for i in range(40)], sha="b" * 64)
    r = compara(pub, rep, _raport(), samanta=3, url_proba=URL)
    assert r.nivel == "gri"
    assert any("revizuite" in m for m in r.motive)


def test_reproducere_esuata_e_gri():
    r = compara(_snap(["1"] * 40), None, _raport(), samanta=3, url_proba=URL)
    assert r.nivel == "gri"
