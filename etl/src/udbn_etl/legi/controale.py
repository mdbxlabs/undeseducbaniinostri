"""Controale deterministe asupra unui corpus de acte. Fiecare rezultat e un semnal
cu dovada (textul exact), nu o concluzie juridică."""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta

from .model import Act, ActKey, ArticleId, fold
from .modificari import Operation
from .trimiteri import references


@dataclass(frozen=True)
class Signal:
    kind: str  # trimitere-ruptă | trimitere-abrogată | normă-lipsă | decizie-ccr-neaplicată
    act: ActKey
    article: ArticleId | None
    message: str
    evidence: str


def repealed_articles(ops: Iterable[Operation]) -> set[tuple[ActKey, ArticleId]]:
    """Articole abrogate integral (nu doar un alineat)."""
    return {(o.target, o.article) for o in ops if o.op == "abroga" and o.paragraph is None}


def broken_references(
    corpus: dict[ActKey, Act], repealed: set[tuple[ActKey, ArticleId]] | None = None
) -> list[Signal]:
    """Trimiteri către articole care nu există sau au fost abrogate.

    Verificăm doar actele prezente în corpus: o trimitere către un act pe care nu-l avem
    nu e considerată ruptă."""
    repealed = repealed or set()
    signals: list[Signal] = []
    for act in corpus.values():
        for art in act.articles:
            for ref in references(art.text):
                if ref.instruction:
                    continue  # „Articolul 5 se abrogă” descrie o modificare, nu o trimitere
                target_key = act.key if ref.internal else ref.act
                if target_key is None or target_key not in corpus:
                    continue
                target = corpus[target_key]
                where = "acest act" if ref.internal else str(target_key)
                if target.article(ref.article) is None:
                    signals.append(
                        Signal(
                            "trimitere-ruptă",
                            act.key,
                            art.id,
                            f"art. {art.id.raw} trimite la art. {ref.article.raw} din {where}, "
                            "care nu există",
                            ref.snippet,
                        )
                    )
                elif (target_key, ref.article) in repealed:
                    signals.append(
                        Signal(
                            "trimitere-abrogată",
                            act.key,
                            art.id,
                            f"art. {art.id.raw} trimite la art. {ref.article.raw} din {where}, "
                            "care a fost abrogat",
                            ref.snippet,
                        )
                    )
                elif ref.paragraph is not None:
                    paras = {p.number for p in target.article(ref.article).paragraphs}  # type: ignore[union-attr]
                    if ref.paragraph not in paras:
                        signals.append(
                            Signal(
                                "trimitere-ruptă",
                                act.key,
                                art.id,
                                f"art. {art.id.raw} trimite la alin. ({ref.paragraph}) al art. "
                                f"{ref.article.raw} din {where}, care nu are acest alineat",
                                ref.snippet,
                            )
                        )
    return signals


DEADLINE_RE = re.compile(
    r"[iî]n termen de (?P<n>\d+) (?:de )?(?P<unit>zile|luni)\s+"
    r"de la (?:data )?intr[aă]rii? [iî]n vigoare"
    r"(?P<rest>.{0,260}?)(?:\.|;)",
    re.I | re.S,
)
ACTION_RE = re.compile(
    r"(norme(?:le)? metodologice|hot[aă]r[aâ]re a guvernului|prin hot[aă]r[aâ]re"
    r"|prin ordin|regulament)",
    re.I,
)


@dataclass(frozen=True)
class Obligation:
    act: ActKey
    article: ArticleId
    days: int
    due: date | None
    evidence: str


def implementing_obligations(act: Act) -> list[Obligation]:
    """Termene pentru acte de aplicare: „în termen de 60 de zile de la intrarea în vigoare
    a prezentei legi, Guvernul aprobă normele metodologice”."""
    out: list[Obligation] = []
    for art in act.articles:
        text = fold(art.text)
        for m in DEADLINE_RE.finditer(text):
            if not ACTION_RE.search(m.group(0)):
                continue
            n = int(m.group("n"))
            days = n if m.group("unit").startswith("zi") else n * 30
            start = act.in_force or act.published
            out.append(
                Obligation(
                    act.key,
                    art.id,
                    days,
                    start + timedelta(days=days) if start else None,
                    re.sub(r"\s+", " ", m.group(0))[:300],
                )
            )
    return out


def missing_implementing_acts(
    obligations: list[Obligation], corpus: dict[ActKey, Act], today: date
) -> list[Signal]:
    """Obligații cu termen depășit pentru care niciun act din corpus nu se declară
    „de aplicare a” actului respectiv. Absența din corpus poate însemna și un corpus
    incomplet: semnalul cere verificare."""
    signals: list[Signal] = []
    for ob in obligations:
        if ob.due is None or ob.due >= today:
            continue
        pattern = re.compile(
            rf"aplicare a (?:prevederilor )?[a-z ]*?(?:nr\.\s*)?{ob.act.number}\s*/\s*{ob.act.year}"
        )
        fulfilled = any(a.key != ob.act and pattern.search(fold(a.title)) for a in corpus.values())
        if not fulfilled:
            signals.append(
                Signal(
                    "normă-lipsă",
                    ob.act,
                    ob.article,
                    f"termen depășit la {ob.due.isoformat()}: niciun act de aplicare găsit",
                    ob.evidence,
                )
            )
    return signals


@dataclass(frozen=True)
class CcrDecision:
    key: ActKey  # decizie-ccr nr/an
    published: date
    target: ActKey
    article: ArticleId


def unapplied_ccr_decisions(
    decisions: list[CcrDecision],
    ops_by_date: list[tuple[date, Operation]],
    today: date,
    days: int = 45,
) -> list[Signal]:
    """Constituția, art. 147: dispozițiile declarate neconstituționale își încetează efectele
    după 45 de zile dacă Parlamentul sau Guvernul nu le pun de acord cu decizia."""
    signals: list[Signal] = []
    for d in decisions:
        deadline = d.published + timedelta(days=days)
        if deadline > today:
            continue
        touched = any(
            op.target == d.target and op.article == d.article and when >= d.published
            for when, op in ops_by_date
        )
        if not touched:
            signals.append(
                Signal(
                    "decizie-ccr-neaplicată",
                    d.target,
                    d.article,
                    f"{d.key} (publicată {d.published.isoformat()}): art. {d.article.raw} din "
                    f"{d.target} nu a fost modificat sau abrogat în cele {days} de zile",
                    str(d.key),
                )
            )
    return signals
