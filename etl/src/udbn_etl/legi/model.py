from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date

# Tipuri de acte normative și formele în care apar în text (inclusiv la genitiv).
ACT_KINDS: dict[str, str] = {
    "lege": r"leg(?:ea|ii|e)",
    "oug": r"ordonan[țţt]ei? de urgen[țţt][ăa] a guvernului|o\.?\s?u\.?\s?g\.?",
    "og": r"ordonan[țţt]ei? guvernului|o\.?\s?g\.?",
    "hg": r"hot[ăa]r[âa]r(?:ea|ii) guvernului|h\.?\s?g\.?",
    "decizie-ccr": r"decizi(?:a|ei) cur[țţt]ii constitu[țţ]ionale",
    "ordin": r"ordinul(?:ui)?",
}


def fold(text: str) -> str:
    """Fără diacritice și cu litere mici; ș/ş și ț/ţ tratate la fel."""
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return text.lower()


@dataclass(frozen=True, order=True)
class ActKey:
    kind: str
    number: int
    year: int

    def __str__(self) -> str:
        return f"{self.kind} {self.number}/{self.year}"


@dataclass(frozen=True, order=True)
class ArticleId:
    """„5”, „5^1” (articol introdus ulterior) sau „I” (articolele legilor de modificare)."""

    raw: str

    @staticmethod
    def parse(text: str) -> ArticleId:
        t = re.sub(r"\s+", "", text).replace("¹", "^1").replace("²", "^2").replace("³", "^3")
        if not re.fullmatch(r"(\d+(\^\d+)?|[IVXLC]+)", t):
            raise ValueError(f"articol invalid: {text!r}")
        return ArticleId(t)


@dataclass
class Paragraph:
    number: int | None  # alineatul (1), (2)...; None dacă articolul nu are alineate
    text: str
    letters: list[str] = field(default_factory=list)  # a), b)...


@dataclass
class Article:
    id: ArticleId
    title: str | None
    paragraphs: list[Paragraph]

    @property
    def text(self) -> str:
        return "\n".join(p.text for p in self.paragraphs)


@dataclass
class Act:
    key: ActKey
    title: str
    articles: list[Article]
    published: date | None = None  # data publicării în Monitorul Oficial
    in_force: date | None = None  # data intrării în vigoare, dacă e cunoscută

    def article(self, art: ArticleId) -> Article | None:
        return next((a for a in self.articles if a.id == art), None)
