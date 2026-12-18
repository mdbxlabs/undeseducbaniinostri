"""Verificatorul pe eșantion pentru Rezultate Vot. Răspunsuri sintetice, construite în test."""

import json

from udbn_etl.verificare.alegeri import verifica


def _rez(valid: int) -> dict:
    return {
        "eligible_voters_total": 1000,
        "present_voters_total": 600,
        "votes_valid": valid,
        "votes_null": 10,
        "candidates": [{"name": "A", "votes": valid - 100}, {"name": "B", "votes": 100}],
    }


def _snap(valid: int) -> dict:
    compact = {
        "eligible": 1000,
        "present": 600,
        "valid": valid,
        "null": 10,
        "votes": [valid - 100, 100],
        "other": 0,
    }
    return {
        "fetchedAt": "2026-12-10",
        "elections": [
            {
                "id": 94,
                "parties": ["A", "B"],
                "national": compact,
                "counties": {f"J{i}": {"code": i, **compact} for i in range(6)},
                "uats": {},
            }
        ],
    }


def _fetch(valid: int):
    return lambda url: (json.dumps(_rez(valid)).encode(), "s" * 64)


def test_identic_e_verde():
    r = verifica(
        _snap(500),
        _fetch(500),
        licenta="de verificat",
        url_sursa="https://rezultatevot.ro",
        samanta=1,
    )
    assert r.nivel == "verde", r.motive


def test_diferit_e_rosu():
    r = verifica(
        _snap(500),
        _fetch(501),
        licenta="de verificat",
        url_sursa="https://rezultatevot.ro",
        samanta=1,
    )
    assert r.nivel == "rosu"


def test_sursa_cazuta_e_gri():
    r = verifica(
        _snap(500),
        lambda url: (None, None),
        licenta="x",
        url_sursa="https://rezultatevot.ro",
        samanta=1,
    )
    assert r.nivel == "gri"
