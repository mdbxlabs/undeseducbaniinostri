"""Trimiterile dintr-un text: „art. 5 alin. (2) lit. b) din Legea nr. 98/2016”."""

from __future__ import annotations

import re
from dataclasses import dataclass

from .model import ACT_KINDS, ActKey, ArticleId, fold

_KIND_ALT = "|".join(f"(?P<{k.replace('-', '_')}>{p})" for k, p in ACT_KINDS.items())
ACT_REF_RE = re.compile(
    rf"(?:{_KIND_ALT})\s+(?:nr\.\s*)?(?P<num>\d+)\s*/\s*(?P<year>\d{{4}})", re.I
)
ART_REF_RE = re.compile(
    r"\bart(?:icolul|icolului|\.)\s*(?P<art>\d+(?:\s*\^\s*\d+)?)"
    r"(?:\s*alin(?:eatul|\.)\s*\((?P<alin>\d+)\))?"
    r"(?:\s*lit(?:era|\.)\s*(?P<lit>[a-z])\))?",
    re.I,
)
INSTRUCTION_RE = re.compile(
    r"se (?:modific|abrog|introduc|complete|renumerot)|va avea urm[aă]torul cuprins", re.I
)
INTERNAL_RE = re.compile(
    r"^\s*(?:din|al|ale)\s+prezent(?:ei|ul|a|ului)\s+(?:legi|lege|ordonan|hot)", re.I
)


@dataclass(frozen=True)
class Reference:
    act: ActKey | None  # None = trimitere în interiorul aceluiași act
    article: ArticleId
    paragraph: int | None
    letter: str | None
    snippet: str
    internal: bool
    instruction: bool = False  # parte dintr-o formulă de modificare („Articolul 5 se abrogă”)


def act_refs(text: str) -> list[tuple[ActKey, int, int]]:
    """Toate actele menționate, cu poziția (început, sfârșit) în text."""
    out = []
    folded = fold(text)
    for m in ACT_REF_RE.finditer(folded):
        kind = next(k for k in ACT_KINDS if m.group(k.replace("-", "_")))
        out.append((ActKey(kind, int(m.group("num")), int(m.group("year"))), m.start(), m.end()))
    return out


def references(text: str, window: int = 60) -> list[Reference]:
    """Trimiteri la articole. Un articol e legat de actul care urmează imediat după el
    („art. 5 din Legea nr. 1/2020”); fără act explicit, trimiterea e internă doar dacă
    textul spune „din prezenta lege” sau nu urmează niciun act în apropiere."""
    folded = fold(text)
    acts = act_refs(text)
    out: list[Reference] = []
    for m in ART_REF_RE.finditer(folded):
        after = folded[m.end() : m.end() + window]
        target: ActKey | None = None
        for key, start, _ in acts:
            gap = folded[m.end() : start]
            if m.end() <= start <= m.end() + window and re.match(r"^\s*(?:din|al|ale|a)\s+$", gap):
                target = key
                break
        internal = target is None and (
            INTERNAL_RE.match(after) is not None or not re.match(r"^\s*din\b", after)
        )
        if target is None and not internal:
            continue  # „din codul fiscal” etc.: act nenumit, nu ghicim
        line_start = folded.rfind("\n", 0, m.start()) + 1
        line_end = folded.find("\n", m.end())
        line = folded[line_start : line_end if line_end != -1 else len(folded)]
        art = re.sub(r"\s+", "", m.group("art"))
        out.append(
            Reference(
                act=target,
                article=ArticleId(art),
                paragraph=int(m.group("alin")) if m.group("alin") else None,
                letter=m.group("lit"),
                snippet=text[max(0, m.start() - 20) : m.end() + 40].replace("\n", " "),
                internal=internal,
                instruction=INSTRUCTION_RE.search(line) is not None,
            )
        )
    return out
