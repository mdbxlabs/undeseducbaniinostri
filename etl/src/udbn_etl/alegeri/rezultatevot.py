"""Rezultatele alegerilor pe județ și pe UAT, din API-ul public Rezultate Vot.

Rezultate Vot (Code for Romania, cod sub licența MPL-2.0) republică rezultatele oficiale
ale Autorității Electorale Permanente. Codurile localităților din API sunt coduri SIRUTA,
deci se leagă direct de bugetele locale.

Ce păstrăm: alegători înscriși, prezenți, voturi valabile și nule, voturile fiecărei
formațiuni la nivel național și pe județ; pe UAT, doar formațiunile care au trecut de
1 % la nivel național, plus „altele” = voturi valabile minus suma celor păstrate (exact).
Rezultatul „național” al API-ului acoperă secțiile din țară. Diaspora se citește separat (total și
pe țări cu voturi) și nu se adună în cifrele din țară.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable

SOURCE_ID = "rezultatevot"
BASE = "https://rezultatevot.ro/api/v1"
MIN_INTERVAL = 1.0
NATIONAL_SHARE_KEEP = 0.01

Get = Callable[[str], object]  # cale relativă la BASE → JSON


class ElectionError(RuntimeError):
    pass


def norm(name: str) -> str:
    """„Bistrița-Năsăud” și „Bistrita Nasaud” → „bistritanasaud”."""
    t = unicodedata.normalize("NFKD", name)
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z]", "", t)


def _counts(r: dict) -> dict:
    out = {
        "eligible": int(r.get("eligible_voters_total") or 0),
        "present": int(r.get("present_voters_total") or 0),
        "valid": int(r.get("votes_valid") or 0),
        "null": int(r.get("votes_null") or 0),
    }
    votes: dict[str, int] = {}
    for c in r.get("candidates") or []:
        votes[str(c["name"]).strip()] = votes.get(str(c["name"]).strip(), 0) + int(c["votes"])
    out["votes"] = votes
    return out


def check(r: dict, where: str, signals: list[str]) -> None:
    s = sum(r["votes"].values())
    if s != r["valid"]:
        signals.append(f"{where}: suma voturilor {s} ≠ voturi valabile {r['valid']}")
    if r["present"] and r["valid"] + r["null"] > r["present"]:
        signals.append(f"{where}: valabile + nule > prezenți")


def compact(r: dict, keep: list[str]) -> dict:
    kept = {p: r["votes"].get(p, 0) for p in keep}
    return {
        "eligible": r["eligible"],
        "present": r["present"],
        "valid": r["valid"],
        "null": r["null"],
        "votes": [kept[p] for p in keep],
        "other": r["valid"] - sum(kept.values()),
    }


def diaspora(get: Get, election_id: int, keep: list[str], signals: list[str]) -> dict:
    """Voturile din străinătate: total și pe fiecare țară în care s-a votat."""
    total = _counts(get(f"/{election_id}/result/diaspora"))  # type: ignore[arg-type]
    check(total, "diaspora", signals)
    countries: dict[str, dict] = {}
    for c in get("/nomenclatures/countries"):  # type: ignore[union-attr]
        r = _counts(get(f"/{election_id}/result/diaspora/{c['id']}"))  # type: ignore[arg-type]
        if r["present"] == 0 and r["valid"] == 0:
            continue
        check(r, f"diaspora/{c['name']}", signals)
        countries[str(c["id"])] = {"name": str(c["name"]), **compact(r, keep)}
    suma = sum(x["valid"] for x in countries.values())
    if suma != total["valid"]:
        signals.append(f"diaspora: suma pe țări {suma} ≠ total {total['valid']}")
    return {"total": compact(total, keep), "countries": countries}


def collect(
    get: Get,
    election_id: int,
    county_of: dict[str, str],
    log=print,
) -> tuple[dict, list[str]]:
    """Rezultatele unei alegeri: național, pe județ, pe UAT (SIRUTA din bugetele locale)."""
    signals: list[str] = []
    national = _counts(get(f"/{election_id}/result/national"))  # type: ignore[arg-type]
    check(national, "național", signals)
    if national["valid"] <= 0:
        raise ElectionError("niciun vot valabil la nivel național")
    keep = [
        p
        for p, v in sorted(national["votes"].items(), key=lambda kv: -kv[1])
        if v / national["valid"] >= NATIONAL_SHARE_KEEP
    ]
    our_counties = {norm(c): c for c in set(county_of.values())}
    counties: dict[str, dict] = {}
    uats: dict[str, dict] = {}
    for c in get("/nomenclatures/counties"):  # type: ignore[union-attr]
        name = our_counties.get(norm(c["name"]))
        if name is None:
            signals.append(f"județul „{c['name']}” nu e în bugetele locale")
            continue
        r = _counts(get(f"/{election_id}/result/national/{c['id']}"))  # type: ignore[arg-type]
        check(r, name, signals)
        counties[name] = {"code": c["id"], **compact(r, keep)}
        detail = get(f"/nomenclatures/counties/{c['id']}")
        wanted = [
            loc
            for loc in detail["localities"]  # type: ignore[index]
            if str(loc["id"]) in county_of and county_of[str(loc["id"])] == name
        ]
        for loc in wanted:
            path = f"/{election_id}/result/national/{c['id']}/{loc['id']}"
            r = _counts(get(path))  # type: ignore[arg-type]
            check(r, f"{name}/{loc['name']}", signals)
            uats[str(loc["id"])] = compact(r, keep)
        log(f"{name}: {len(wanted)} UAT-uri")
    missing = sorted(set(county_of) - set(uats))
    if missing:
        signals.append(f"{len(missing)} UAT-uri fără rezultate: {', '.join(missing[:30])}")
    return {
        "parties": keep,
        "national": compact(national, keep),
        "nationalAll": national["votes"],
        "counties": counties,
        "uats": uats,
        "diaspora": diaspora(get, election_id, keep, signals),
    }, signals
