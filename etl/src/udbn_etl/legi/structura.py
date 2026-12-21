"""Împărțirea textului unui act în articole, alineate și litere."""

from __future__ import annotations

import re
from datetime import date

from .model import Act, ActKey, Article, ArticleId, Paragraph

ARTICLE_RE = re.compile(
    # [ \t] (nu \s): antetul nu trece pe rândul următor; „Art. 9. - (1)” are mai mulți separatori
    r"^[ \t]*(?:Articolul|Art\.)[ \t]+(?P<id>\d+(?:[ \t]*\^[ \t]*\d+|[¹²³])?|[IVXLC]+)\b"
    r"(?:[ \t]*[.\-\u2013\u2014])*[ \t]*(?P<rest>[^\n]*)$",
    re.M,
)
PARA_RE = re.compile(r"^\s*\((?P<n>\d+)\)\s*(?P<text>.*)$")
LETTER_RE = re.compile(r"^\s*(?P<l>[a-z])\)\s*(?P<text>.*)$")


class StructureError(ValueError):
    pass


def parse_act(
    key: ActKey, title: str, text: str, published: date | None = None, in_force: date | None = None
) -> Act:
    matches = list(ARTICLE_RE.finditer(text))
    if not matches:
        raise StructureError(f"{key}: niciun articol găsit")
    articles: list[Article] = []
    seen: set[ArticleId] = set()
    for i, m in enumerate(matches):
        art_id = ArticleId.parse(m.group("id"))
        if art_id in seen:
            raise StructureError(f"{key}: articolul {art_id.raw} apare de două ori")
        seen.add(art_id)
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[m.end() : end]
        rest = m.group("rest").strip()
        # „Articolul 3 - Definiții” are titlu; „Art. 3. - (1) Text” începe direct cu conținut
        # titlul: scurt, nu e alineat și nu e o propoziție încheiată cu punct
        is_title = bool(rest) and not PARA_RE.match(rest) and len(rest) < 120
        art_title = rest if is_title and not rest.endswith(".") else None
        content = body if art_title else (rest + "\n" + body)
        articles.append(Article(art_id, art_title, _paragraphs(content)))
    return Act(key, title, articles, published, in_force)


def _paragraphs(content: str) -> list[Paragraph]:
    paras: list[Paragraph] = []
    current: Paragraph | None = None
    for line in content.splitlines():
        if not line.strip():
            continue
        if m := PARA_RE.match(line):
            current = Paragraph(int(m.group("n")), m.group("text").strip())
            paras.append(current)
        elif (m := LETTER_RE.match(line)) and current is not None:
            current.letters.append(m.group("l"))
            current.text += "\n" + line.strip()
        elif current is None:
            current = Paragraph(None, line.strip())
            paras.append(current)
        else:
            current.text += "\n" + line.strip()
    return paras
