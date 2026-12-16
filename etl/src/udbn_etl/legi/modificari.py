"""Instrucțiunile de modificare din actele care modifică alte acte.

Exemple de formule (Legea nr. 24/2000 privind normele de tehnică legislativă):
  „Articolul 5 se modifică și va avea următorul cuprins:”
  „La articolul 7, alineatul (2) se abrogă.”
  „După articolul 9 se introduce un nou articol, articolul 9^1, cu următorul cuprins:”
  „Legea nr. 98/2016 ... se modifică și se completează după cum urmează:”
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .model import ActKey, ArticleId, fold
from .trimiteri import act_refs

TARGET_RE = re.compile(
    r"se modific[aă](?:\s+[sș]i\s+se\s+complete?az[aă])?\s+dup[aă] cum urmeaz[aă]", re.I
)
OP_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "insereaza",
        re.compile(
            r"dup[aă] articolul\s+(?P<after>\d+(?:\^\d+)?)\s+se introduc?e?\s+(?:un nou articol|"
            r"noi articole),?\s+articolul\s+(?P<art>\d+\^\d+)",
            re.I,
        ),
    ),
    (
        "abroga",
        re.compile(
            r"(?:la\s+)?articolul\s+(?P<art>\d+(?:\^\d+)?)"
            r"(?:,\s*alineatul\s+\((?P<alin>\d+)\))?\s+se abrog[aă]",
            re.I,
        ),
    ),
    (
        "modifica",
        re.compile(
            r"(?:la\s+)?articolul\s+(?P<art>\d+(?:\^\d+)?)"
            r"(?:,\s*alineatul\s+\((?P<alin>\d+)\))?\s+se modific[aă]",
            re.I,
        ),
    ),
]


@dataclass(frozen=True)
class Operation:
    op: str  # modifica | abroga | insereaza
    target: ActKey
    article: ArticleId
    paragraph: int | None
    after: ArticleId | None  # pentru inserări


def operations(amending_text: str) -> list[Operation]:
    """Operațiile asupra actului modificat. Actul țintă este cel numit înaintea formulei
    „se modifică ... după cum urmează”; dacă formula lipsește, nu ghicim ținta."""
    folded = fold(amending_text)
    out: list[Operation] = []
    targets = [(m.start(), m.end()) for m in TARGET_RE.finditer(folded)]
    refs = act_refs(amending_text)
    blocks: list[tuple[ActKey, int, int]] = []
    for i, (start, end) in enumerate(targets):
        before = [r for r in refs if r[2] <= start]
        if not before:
            continue
        stop = targets[i + 1][0] if i + 1 < len(targets) else len(folded)
        blocks.append((before[-1][0], end, stop))
    for target, start, stop in blocks:
        segment = folded[start:stop]
        taken: list[tuple[int, int]] = []
        for kind, pattern in OP_PATTERNS:
            for m in pattern.finditer(segment):
                if any(a <= m.start() < b for a, b in taken):
                    continue
                taken.append((m.start(), m.end()))
                groups = m.groupdict()
                out.append(
                    Operation(
                        op=kind,
                        target=target,
                        article=ArticleId(groups["art"]),
                        paragraph=int(groups["alin"]) if groups.get("alin") else None,
                        after=ArticleId(groups["after"]) if groups.get("after") else None,
                    )
                )
    return out
