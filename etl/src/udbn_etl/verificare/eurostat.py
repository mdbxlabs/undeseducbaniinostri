"""Verificarea instantaneelor Eurostat, celulă cu celulă.

Pentru fiecare celulă aleasă, cererea către API-ul de diseminare cere exact acea celulă (toate
dimensiunile fixate, plus `time`). Răspunsul se citește cu parserul de mai jos, separat de
`eurostat/jsonstat.py`, ca o greșeală a ETL-ului să nu se repete și în verificare.
"""

from __future__ import annotations

import json
import random
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from . import Proba, Raport, la_fel, puncteaza

# url → (conținut sau None la eroare, sha256 al descărcării sau None)
Fetch = Callable[[str], tuple[bytes | None, str | None]]

# Parametrii de timp ai cererii ETL se înlocuiesc cu `time` fix pentru celulă.
_PARAMETRI_TIMP = {"time", "sinceTimePeriod", "untilTimePeriod", "lastTimePeriod"}


@dataclass(frozen=True)
class Celula:
    eticheta: str
    url_baza: str
    dimensiuni: tuple[tuple[str, str], ...]
    timp: str
    pe_site: str
    fetched_at: str | None


def url_celula(c: Celula) -> tuple[str | None, str | None]:
    """Adresa care cere doar celula `c`; (None, motiv) dacă cererea ETL nu poate fi restrânsă.

    Orice parametru cu mai multe valori care nu e fixat de celulă ar întoarce mai multe celule:
    atunci verificarea acelei celule e „indisponibilă”, nu ghicită.
    """
    parts = urlsplit(c.url_baza)
    fixate = dict(c.dimensiuni)
    pastrate: list[tuple[str, str]] = []
    valori: dict[str, set[str]] = {}
    for k, v in parse_qsl(parts.query, keep_blank_values=True):
        if k in _PARAMETRI_TIMP or k in fixate:
            continue
        valori.setdefault(k, set()).add(v)
        pastrate.append((k, v))
    multiple = sorted(k for k, vs in valori.items() if len(vs) > 1)
    if multiple:
        return None, f"parametri cu mai multe valori nefixați: {', '.join(multiple)}"
    query = pastrate + sorted(fixate.items()) + [("time", c.timp)]
    return urlunsplit(parts._replace(query=urlencode(query))), None


def citeste_celula(content: bytes) -> tuple[str | None, str | None]:
    """(valoarea ca text sau None dacă lipsește, data actualizării datasetului)."""
    doc = json.loads(content)
    if doc.get("class") != "dataset":
        raise ValueError("răspunsul nu e un dataset JSON-stat")
    total = 1
    for n in doc.get("size", []):
        total *= int(n)
    if total != 1:
        raise ValueError(f"răspunsul are {total} celule, nu una")
    values = doc.get("value")
    raw = values[0] if isinstance(values, list) and values else None
    if isinstance(values, dict):
        raw = values.get("0")
    return (None if raw is None else str(raw)), doc.get("updated")


def _moment(text: str | None) -> datetime | None:
    if not text:
        return None
    try:
        m = datetime.fromisoformat(text)
    except ValueError:
        return None
    return m if m.tzinfo else m.replace(tzinfo=UTC)


def _dupa(actualizat: str | None, fetched_at: str | None) -> bool:
    """Sursa și-a actualizat datasetul după ce am descărcat instantaneul."""
    a, f = _moment(actualizat), _moment(fetched_at)
    return a is not None and f is not None and a > f


def _serii(serie: dict[str, Any]) -> Iterator[tuple[str, str]]:
    for timp, cell in serie.items():
        if isinstance(cell, list) and cell and cell[0] is not None:
            yield timp, str(cell[0])


def celule(source_id: str, snap: dict[str, Any]) -> list[Celula]:
    """Toate celulele cu valoare din instantaneul unei surse Eurostat."""
    out: list[Celula] = []
    if source_id == "eurostat-cofog":
        cols = snap["columns"]
        i = {c: cols.index(c) for c in ("geo", "year", "cofog", "unit", "value")}
        for r in snap["rows"]:
            if r[i["value"]] is None:
                continue
            # În API dimensiunea se numește `cofog99`; în instantaneu coloana e `cofog`.
            dims = (("cofog99", r[i["cofog"]]), ("geo", r[i["geo"]]), ("unit", r[i["unit"]]))
            et = f"{r[i['geo']]} {r[i['cofog']]} {r[i['unit']]} {r[i['year']]}"
            out.append(
                Celula(
                    et,
                    snap["url"],
                    dims,
                    str(r[i["year"]]),
                    str(r[i["value"]]),
                    snap.get("fetchedAt"),
                )
            )
    elif source_id == "eurostat-datorie":
        for geo, items in snap["series"].items():
            for item, units in items.items():
                for unit, serie in units.items():
                    for timp, v in _serii(serie):
                        dims = (("geo", geo), ("na_item", item), ("unit", unit))
                        out.append(
                            Celula(
                                f"{geo} {item} {unit} {timp}",
                                snap["url"],
                                dims,
                                timp,
                                v,
                                snap.get("fetchedAt"),
                            )
                        )
    elif source_id in ("eurostat-indicatori", "eurostat-recente"):
        entries = snap["indicators"] if source_id == "eurostat-indicatori" else snap["series"]
        for e in entries:
            for geo, serie in e["series"].items():
                for timp, v in _serii(serie):
                    out.append(
                        Celula(
                            f"{e['id']} {geo} {timp}",
                            e["url"],
                            (("geo", geo),),
                            timp,
                            v,
                            e.get("fetchedAt"),
                        )
                    )
    else:
        raise KeyError(f"nu știu să verific sursa {source_id!r}")
    return out


def _alege(toate: list[Celula], n: int, samanta: int) -> list[Celula]:
    """Eșantion reproductibil; România apare mereu, fiindcă e subiectul site-ului."""
    rng = random.Random(samanta)
    ro = [c for c in toate if dict(c.dimensiuni).get("geo") == "RO"]
    rest = [c for c in toate if dict(c.dimensiuni).get("geo") != "RO"]
    k_ro = min(len(ro), (n + 1) // 2)
    ales = rng.sample(ro, k_ro) + rng.sample(rest, min(len(rest), n - k_ro))
    return sorted(ales, key=lambda c: c.eticheta)


def verifica(
    source_id: str,
    snap: dict[str, Any],
    fetch: Fetch,
    *,
    licenta: str,
    url_sursa: str,
    n: int = 12,
    samanta: int = 0,
) -> Raport:
    raport = Raport(
        source_id=source_id,
        licenta=licenta,
        url_sursa=url_sursa,
        samanta=samanta,
        instantaneu_sha256=snap.get("sha256"),
        instantaneu_fetched_at=snap.get("fetchedAt"),
    )
    for c in _alege(celule(source_id, snap), n, samanta):
        url, motiv = url_celula(c)
        if url is None:
            raport.probe.append(
                Proba(c.eticheta, c.url_baza, c.pe_site, None, "indisponibil", detaliu=motiv)
            )
            continue
        content, sha = fetch(url)
        if content is None:
            raport.probe.append(
                Proba(c.eticheta, url, c.pe_site, None, "indisponibil", detaliu="descărcare eșuată")
            )
            continue
        try:
            oficial, actualizat = citeste_celula(content)
        except (ValueError, json.JSONDecodeError) as exc:
            raport.probe.append(
                Proba(c.eticheta, url, c.pe_site, None, "indisponibil", sha, str(exc))
            )
            continue
        if oficial is None:
            stare = "lipsa-oficial"
        elif la_fel(c.pe_site, oficial):
            stare = "identic"
        elif _dupa(actualizat, c.fetched_at):
            stare = "revizuit"
        else:
            stare = "diferit"
        detaliu = f"actualizat la sursă: {actualizat}" if stare == "revizuit" else None
        raport.probe.append(Proba(c.eticheta, url, c.pe_site, oficial, stare, sha, detaliu))
    return puncteaza(raport)
