"""Legarea UAT-urilor între surse: CUI (bugete 2025+), SIRUTA (bugete până în 2024), populație.

Reguli, în ordine; fiecare legătură nesigură devine semnal, nu presupunere tăcută:
1. SIRUTA din bugete, dacă există în registrul de populație și județul coincide;
2. nume de bază identic (fără prefix de tip), în același județ și de același tip;
3. ortografia veche cu „î” (TIRNOVA) față de cea cu „â” (TARNOVA): „a” și „i” sunt
   considerate echivalente, doar dacă rezultatul e unic în județ;
4. greșeli de scriere în sursă (GURA RAULU): doar printre localitățile încă nelegate din
   același județ și de același tip, doar o potrivire clară; fiecare devine semnal de revizuit.
"""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from difflib import SequenceMatcher

from .populatie import Locality, base_name
from .uat import UatRow


def skeleton(name: str) -> str:
    return re.sub(r"[ai]", "*", base_name(name))


@dataclass
class LinkResult:
    links: dict[int, Locality]  # id(rând) → localitate
    signals: list[str]
    unmatched: list[UatRow]


def link(rows: list[UatRow], localities: list[Locality]) -> LinkResult:
    by_siruta = {loc.siruta: loc for loc in localities if loc.siruta}
    by_name: dict[tuple[str, str, str], list[Locality]] = defaultdict(list)
    by_skel: dict[tuple[str, str, str], list[Locality]] = defaultdict(list)
    for loc in localities:
        by_name[(loc.county, loc.kind, base_name(loc.name))].append(loc)
        by_skel[(loc.county, loc.kind, skeleton(loc.name))].append(loc)

    links: dict[int, Locality] = {}
    signals: list[str] = []
    unmatched: list[UatRow] = []
    for r in rows:
        if r.kind == "judet":
            continue
        if r.siruta and (loc := by_siruta.get(r.siruta)) and loc.county == r.county:
            links[id(r)] = loc
            continue
        if r.siruta:
            signals.append(
                f"SIRUTA {r.siruta} ({r.name}, {r.county}) nu e în registrul de populație"
            )
        named = by_name.get((r.county, r.kind, base_name(r.name)), [])
        if len(named) == 1:
            links[id(r)] = named[0]
            continue
        skel = by_skel.get((r.county, r.kind, skeleton(r.name)), [])
        if len(skel) == 1:
            links[id(r)] = skel[0]
            continue
        unmatched.append(r)

    linked_ids = {id(loc) for loc in links.values()}
    still: list[UatRow] = []
    for r in unmatched:
        pool = [
            loc
            for loc in localities
            if loc.county == r.county and loc.kind == r.kind and id(loc) not in linked_ids
        ]
        scored = sorted(
            (
                (SequenceMatcher(None, base_name(r.name), base_name(loc.name)).ratio(), loc)
                for loc in pool
            ),
            key=lambda t: -t[0],
        )
        best = scored[0] if scored else None
        second = scored[1][0] if len(scored) > 1 else 0.0
        if best and best[0] >= 0.75 and best[0] - second >= 0.15:
            links[id(r)] = best[1]
            linked_ids.add(id(best[1]))
            signals.append(
                f"potrivire aproximativă de revizuit: „{r.name}” → „{best[1].name}” "
                f"({r.county}, scor {best[0]:.2f})"
            )
        else:
            still.append(r)
    unmatched = still
    used: dict[str, list[str]] = defaultdict(list)
    for r in rows:
        if id(r) in links:
            used[f"{links[id(r)].county}/{links[id(r)].name}"].append(r.name)
    for loc, names in used.items():
        if len(names) > 1:
            signals.append(f"{loc} legată de mai multe rânduri: {names}")
    return LinkResult(links, signals, unmatched)
