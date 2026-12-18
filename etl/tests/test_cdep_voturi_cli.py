"""Comanda `cdep-voturi` și verificatorul pe eșantion, cu pagini sintetice (nu date reale)."""

from test_cdep_voturi import ANTET, RANDURI, _pagina

from udbn_etl.cdep import voturi as v
from udbn_etl.verificare import voturi as ver


def _snap(tmp_path):
    voturi, deputati = [], {}
    for i in (20, 21, 22):
        x = v.citeste_vot(_pagina(i, randuri=RANDURI, antet=ANTET), i)
        v.adauga_in_totaluri(deputati, x)
        voturi.append(x)
    return v.instantaneu(
        voturi,
        deputati,
        fetched_at="2026-01-01T00:00:00+00:00",
        since="2024-12-20",
        sarite=[],
        respinse=[],
    )


def test_verificatorul_da_verde_cand_pagina_coincide(tmp_path):
    snap = _snap(tmp_path)

    def fetch(url):
        idv = int(url.split("idv=")[1].split("&")[0])
        return _pagina(idv, randuri=RANDURI, antet=ANTET).encode(), "sha"

    r = ver.verifica(snap, fetch, licenta="x", url_sursa="https://www.cdep.ro/", samanta=1, n=3)
    assert r.nivel == "verde"
    assert all(p.stare == "identic" for p in r.probe)


def test_verificatorul_prinde_o_cifra_schimbata(tmp_path):
    snap = _snap(tmp_path)
    snap["votes"][0]["da"] += 5

    def fetch(url):
        idv = int(url.split("idv=")[1].split("&")[0])
        return _pagina(idv, randuri=RANDURI, antet=ANTET).encode(), "sha"

    r = ver.verifica(snap, fetch, licenta="x", url_sursa="https://www.cdep.ro/", samanta=1, n=3)
    assert r.nivel == "rosu"
