"""Arhiva Parquet: instantaneele publicate, ca tabele tipizate pentru analiză și descărcare.

Fiecare instantaneu JSON din `apps/web/src/data/` devine unul sau mai multe tabele Parquet
(ZSTD, `DECIMAL` pentru sume). Conversia nu rotunjește: o valoare cu mai multe zecimale decât
coloana oprește conversia. `NULL` rămâne `NULL`. Un manifest leagă fiecare fișier de instantaneul
din care provine (SHA-256) și de chitanțele surselor.

DuckDB scrie fișierele; Parquet rămâne formatul, independent de motor.
"""

from __future__ import annotations

import csv
import hashlib
import json
import shutil
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

MANIFEST_VERSION = 1
ZSTD_LEVEL = 9
ROW_GROUP = 122_880

Row = tuple[Any, ...]


class ParquetError(ValueError):
    """Instantaneul nu se poate converti fără pierdere de informație."""


@dataclass
class Table:
    """Un tabel de scris: coloane cu tipul DuckDB și rândurile, în ordinea coloanelor."""

    name: str
    columns: list[tuple[str, str]]
    rows: Iterable[Row]
    order_by: str
    description: str
    provenance: list[dict[str, Any]] = field(default_factory=list)


def _scale(sql_type: str) -> int | None:
    if not sql_type.startswith("DECIMAL"):
        return None
    return int(sql_type.split(",")[1].rstrip(")"))


def check_decimal(value: Any, scale: int, where: str) -> str | None:
    """Text zecimal exact, sau `None`. Refuză float și pierderea de zecimale."""
    if value is None:
        return None
    if isinstance(value, float):
        raise ParquetError(f"{where}: valoare float {value!r}; sumele vin ca text zecimal")
    try:
        d = Decimal(str(value))
    except InvalidOperation as e:
        raise ParquetError(f"{where}: nu e un număr zecimal: {value!r}") from e
    if not d.is_finite():
        raise ParquetError(f"{where}: valoare nefinită {value!r}")
    exp = d.as_tuple().exponent
    if isinstance(exp, int) and -exp > scale and d != d.quantize(Decimal(1).scaleb(-scale)):
        raise ParquetError(f"{where}: {value!r} are mai mult de {scale} zecimale")
    return str(value)


def _provenance(snap: dict[str, Any], *, url_key: str = "url") -> list[dict[str, Any]]:
    out = {
        "sourceId": snap.get("sourceId"),
        "url": snap.get(url_key),
        "sha256": snap.get("sha256"),
        "fetchedAt": snap.get("fetchedAt"),
    }
    return [{k: v for k, v in out.items() if v is not None}]


# --------------------------------------------------------------------------- convertoare


def _columns_rows(
    snap: dict[str, Any], name: str, types: dict[str, str], order_by: str, description: str
) -> Table:
    cols = snap["columns"]
    missing = set(types) - set(cols)
    if missing:
        raise ParquetError(f"{name}: lipsesc coloanele {sorted(missing)}")
    return Table(
        name=name,
        columns=[(c, types.get(c, "VARCHAR")) for c in cols],
        rows=(tuple(r) for r in snap["rows"]),
        order_by=order_by,
        description=description,
        provenance=_provenance(snap),
    )


def conv_entitati(snap: dict[str, Any]) -> list[Table]:
    return [
        _columns_rows(
            snap,
            "institutii",
            {"cui": "VARCHAR", "parent_cui": "VARCHAR"},
            "cui",
            "Lista entităților publice (Ministerul Finanțelor): CUI, nume, județ, UAT, ordonator.",
        )
    ]


def conv_cofog(snap: dict[str, Any]) -> list[Table]:
    return [
        _columns_rows(
            snap,
            "cofog",
            {"year": "SMALLINT", "value": "DECIMAL(24,6)"},
            "geo, year, cofog, unit",
            "Cheltuielile administrației publice pe funcții (Eurostat gov_10a_exp).",
        )
    ]


def conv_carburanti(snap: dict[str, Any]) -> list[Table]:
    types = {
        "date": "DATE",
        "roPetrol": "DECIMAL(12,4)",
        "roDiesel": "DECIMAL(12,4)",
        "roRate": "DECIMAL(18,10)",
        "euPetrol": "DECIMAL(12,4)",
        "euDiesel": "DECIMAL(12,4)",
    }
    return [
        _columns_rows(
            snap,
            "carburanti",
            types,
            "date",
            f"Prețurile săptămânale ale carburanților (buletinul petrolier UE), {snap['unit']}.",
        )
    ]


def conv_drumuri_ted(snap: dict[str, Any]) -> list[Table]:
    winners = snap["winners"]
    contracts = _columns_rows(
        snap,
        "drumuri_contracte",
        {
            "year": "SMALLINT",
            "date": "DATE",
            "winner": "INTEGER",
            "valueEur": "DECIMAL(20,2)",
            "offers": "INTEGER",
            "framework": "BOOLEAN",
        },
        "year, notice",
        "Contractele de drumuri ale CNAIR din TED; `winner` indică rândul din drumuri_castigatori.",
    )
    return [
        contracts,
        Table(
            name="drumuri_castigatori",
            columns=[("idx", "INTEGER"), ("cui", "VARCHAR"), ("name", "VARCHAR")],
            rows=((i, w[0], w[1]) for i, w in enumerate(winners)),
            order_by="idx",
            description="Câștigătorii contractelor de drumuri (CUI când e publicat, nume).",
            provenance=_provenance(snap),
        ),
    ]


def conv_ted(snap: dict[str, Any]) -> list[Table]:
    buyers, winners, fetches = snap["buyers"], snap["winners"], snap["fetches"]
    cols = snap["columns"]
    ix = {c: i for i, c in enumerate(cols)}
    prov = [
        {
            "sourceId": snap["sourceId"],
            "url": f["url"],
            "fetchId": f["id"],
            "fetchedAt": f["fetchedAt"],
        }
        for f in fetches
    ]

    def notices() -> Iterator[Row]:
        for r in snap["notices"]:
            yield (
                r[ix["pub"]],
                r[ix["date"]],
                r[ix["type"]],
                r[ix["procedure"]],
                r[ix["value"]],
                r[ix["currency"]],
                r[ix["frameworkValue"]],
                r[ix["frameworkCurrency"]],
                fetches[r[ix["fetch"]]]["id"],
            )

    def links(field_name: str, table: list[list[Any]]) -> Iterator[Row]:
        for r in snap["notices"]:
            for order, i in enumerate(r[ix[field_name]]):
                yield (r[ix["pub"]], order, table[i][0], table[i][1])

    def cpv() -> Iterator[Row]:
        for r in snap["notices"]:
            for c in r[ix["cpvDivisions"]]:
                yield (r[ix["pub"]], c)

    return [
        Table(
            name="ted_anunturi",
            columns=[
                ("pub", "VARCHAR"),
                ("date", "DATE"),
                ("type", "VARCHAR"),
                ("procedure", "VARCHAR"),
                ("value", "DECIMAL(20,2)"),
                ("currency", "VARCHAR"),
                ("framework_value", "DECIMAL(20,2)"),
                ("framework_currency", "VARCHAR"),
                ("fetch_id", "VARCHAR"),
            ],
            rows=notices(),
            order_by="date, pub",
            description="Anunțurile de atribuire TED pentru România; `fetch_id` duce la chitanță.",
            provenance=prov,
        ),
        Table(
            name="ted_cumparatori",
            columns=[
                ("pub", "VARCHAR"),
                ("ord", "SMALLINT"),
                ("cui", "VARCHAR"),
                ("name", "VARCHAR"),
            ],
            rows=links("buyers", buyers),
            order_by="cui, pub",
            description="Autoritățile contractante ale fiecărui anunț TED (CUI poate lipsi).",
            provenance=prov,
        ),
        Table(
            name="ted_castigatori",
            columns=[
                ("pub", "VARCHAR"),
                ("ord", "SMALLINT"),
                ("cui", "VARCHAR"),
                ("name", "VARCHAR"),
            ],
            rows=links("winners", winners),
            order_by="cui, pub",
            description="Câștigătorii fiecărui anunț TED (CUI poate lipsi).",
            provenance=prov,
        ),
        Table(
            name="ted_cpv",
            columns=[("pub", "VARCHAR"), ("cpv_division", "VARCHAR")],
            rows=cpv(),
            order_by="cpv_division, pub",
            description="Diviziunile CPV ale fiecărui anunț TED.",
            provenance=prov,
        ),
    ]


def conv_cdep(snap: dict[str, Any]) -> list[Table]:
    prov = _provenance(snap)

    def deputies() -> Iterator[Row]:
        for d in snap["deputies"]:
            c = d.get("circumscription") or {}
            yield (
                d["id"],
                d["name"],
                c.get("number"),
                c.get("name"),
                d.get("groupId"),
                d.get("since"),
                None,
                True,
            )
        for d in snap["ended"]:
            c = d.get("circumscription") or {}
            yield (
                d["id"],
                d["name"],
                c.get("number"),
                c.get("name"),
                d.get("groupId"),
                d.get("since"),
                d.get("until"),
                False,
            )

    return [
        Table(
            name="cdep_deputati",
            columns=[
                ("id", "VARCHAR"),
                ("name", "VARCHAR"),
                ("circumscription_number", "INTEGER"),
                ("circumscription", "VARCHAR"),
                ("group_id", "VARCHAR"),
                ("since", "DATE"),
                ("until", "DATE"),
                ("in_office", "BOOLEAN"),
            ],
            rows=deputies(),
            order_by="id",
            description=f"Deputații legislaturii {snap['legislature']} (Camera Deputaților).",
            provenance=prov,
        ),
        Table(
            name="cdep_grupuri",
            columns=[("id", "VARCHAR"), ("name", "VARCHAR"), ("members", "INTEGER")],
            rows=((g["id"], g["name"], g["members"]) for g in snap["groups"]),
            order_by="id",
            description="Grupurile parlamentare ale Camerei Deputaților.",
            provenance=prov,
        ),
    ]


def conv_cdep_voturi(snap: dict[str, Any]) -> list[Table]:
    prov = _provenance(snap)
    counts = [("da", "INTEGER"), ("nu", "INTEGER"), ("ab", "INTEGER"), ("nevot", "INTEGER")]
    return [
        Table(
            name="cdep_voturi",
            columns=[
                ("id", "VARCHAR"),
                ("at", "TIMESTAMP"),
                ("subject", "VARCHAR"),
                ("present", "INTEGER"),
                *counts,
                ("joint", "BOOLEAN"),
                ("deputies_present", "INTEGER"),
            ],
            rows=(
                (
                    v["id"],
                    v["at"],
                    v["subject"],
                    v["present"],
                    v["da"],
                    v["nu"],
                    v["ab"],
                    v["nevot"],
                    v["joint"],
                    v.get("deputiesPresent"),
                )
                for v in snap["votes"]
            ),
            order_by="at, id",
            description="Voturile electronice ale Camerei Deputaților (antetul oficial).",
            provenance=prov,
        ),
        Table(
            name="cdep_voturi_grupuri",
            columns=[("vote_id", "VARCHAR"), ("group_name", "VARCHAR"), *counts],
            rows=(
                (v["id"], g, t["da"], t["nu"], t["ab"], t["nevot"])
                for v in snap["votes"]
                for g, t in (v.get("groups") or {}).items()
            ),
            order_by="vote_id, group_name",
            description="Voturile pe grupuri, din lista nominală a fiecărui vot.",
            provenance=prov,
        ),
        Table(
            name="cdep_voturi_deputati",
            columns=[
                ("deputy_id", "VARCHAR"),
                ("name", "VARCHAR"),
                ("group_name", "VARCHAR"),
                ("listed", "INTEGER"),
                *counts,
            ],
            rows=(
                (
                    d["id"],
                    d["name"],
                    d.get("group"),
                    d["listed"],
                    d["da"],
                    d["nu"],
                    d["ab"],
                    d["nevot"],
                )
                for d in snap["deputies"]
            ),
            order_by="deputy_id",
            description="Totalurile fiecărui deputat: prezențe pe lista nominală și opțiuni.",
            provenance=prov,
        ),
    ]


def conv_senat(snap: dict[str, Any]) -> list[Table]:
    def bills() -> Iterator[Row]:
        for b in snap["bills"]:
            o = b.get("ordinance") or {}
            yield (
                b["id"],
                b.get("cdep"),
                b["title"],
                b.get("kind"),
                b.get("initiator"),
                b.get("initiators"),
                b.get("firstChamber"),
                b.get("urgent"),
                b.get("stage"),
                b.get("registered"),
                json.dumps(b.get("law"), ensure_ascii=False) if b.get("law") is not None else None,
                o.get("number"),
                o.get("year"),
                o.get("emergency"),
                b.get("tacit"),
                b.get("tacitDeadline"),
                len(b.get("votes") or []),
                b.get("sha256"),
            )

    return [
        Table(
            name="senat_initiative",
            columns=[
                ("id", "VARCHAR"),
                ("cdep_id", "VARCHAR"),
                ("title", "VARCHAR"),
                ("kind", "VARCHAR"),
                ("initiator", "VARCHAR"),
                ("initiators", "VARCHAR"),
                ("first_chamber", "VARCHAR"),
                ("urgent", "BOOLEAN"),
                ("stage", "VARCHAR"),
                ("registered", "DATE"),
                ("law_json", "VARCHAR"),
                ("ordinance_number", "INTEGER"),
                ("ordinance_year", "SMALLINT"),
                ("ordinance_emergency", "BOOLEAN"),
                ("tacit", "BOOLEAN"),
                ("tacit_deadline", "DATE"),
                ("votes", "INTEGER"),
                ("page_sha256", "VARCHAR"),
            ],
            rows=bills(),
            order_by="registered, id",
            description="Inițiativele legislative din Senat; `page_sha256`: hash-ul fișei.",
            provenance=_provenance(snap),
        )
    ]


def conv_bugete_locale(snap: dict[str, Any]) -> list[Table]:
    keys: list[str] = snap["keys"]
    files = snap["files"]

    def values() -> Iterator[Row]:
        for year, by_entity in snap["years"].items():
            for entity, vals in by_entity.items():
                if len(vals) != len(keys):
                    raise ParquetError(f"bugete-locale {year}/{entity}: {len(vals)} valori")
                for k, v in zip(keys, vals, strict=True):
                    yield (int(year), entity, k, v)

    return [
        Table(
            name="bugete_locale_uat",
            columns=[
                ("id", "VARCHAR"),
                ("name", "VARCHAR"),
                ("county", "VARCHAR"),
                ("kind", "VARCHAR"),
                ("siruta", "VARCHAR"),
                ("cui", "VARCHAR"),
                ("population", "INTEGER"),
            ],
            rows=(
                (
                    e["id"],
                    e["name"],
                    e["county"],
                    e["kind"],
                    e.get("siruta"),
                    e.get("cui"),
                    e.get("population"),
                )
                for e in snap["entities"]
            ),
            order_by="id",
            description="Unitățile administrativ-teritoriale din bugetele locale (MDLPA).",
            provenance=[{"sourceId": snap["sourceId"], **f, "year": y} for y, f in files.items()],
        ),
        Table(
            name="bugete_locale_valori",
            columns=[
                ("year", "SMALLINT"),
                ("entity_id", "VARCHAR"),
                ("line", "VARCHAR"),
                ("amount", "DECIMAL(20,2)"),
            ],
            rows=values(),
            order_by="year, entity_id, line",
            description=f"Venituri și cheltuieli pe UAT și an, în {snap['unit']}; NULL = lipsă.",
            provenance=[{"sourceId": snap["sourceId"], **f, "year": y} for y, f in files.items()],
        ),
    ]


def conv_bgc(snap: dict[str, Any]) -> list[Table]:
    def lines() -> Iterator[Row]:
        for p in snap["periods"]:
            for key, label, amount, share in p["lines"]:
                yield (p["end"], key, label, amount, share, p["sha256"])

    return [
        Table(
            name="bgc_executie",
            columns=[
                ("period_end", "DATE"),
                ("line", "VARCHAR"),
                ("label", "VARCHAR"),
                ("amount", "DECIMAL(24,6)"),
                ("pct_gdp", "DECIMAL(12,6)"),
                ("file_sha256", "VARCHAR"),
            ],
            rows=lines(),
            order_by="period_end, line",
            description=f"Execuția bugetului general consolidat, cumulată, în {snap['unit']}.",
            provenance=[
                {
                    "sourceId": snap["sourceId"],
                    "url": p["url"],
                    "sha256": p["sha256"],
                    "fetchedAt": p["fetchedAt"],
                }
                for p in snap["periods"]
            ],
        )
    ]


def conv_fonduri(snap: dict[str, Any]) -> list[Table]:
    return [
        Table(
            name="fonduri_coeziune",
            columns=[
                ("ms", "VARCHAR"),
                ("fund", "VARCHAR"),
                ("eu_amount", "DECIMAL(20,2)"),
                ("total_amount", "DECIMAL(20,2)"),
                ("total_eligible_expenditure", "DECIMAL(20,2)"),
                ("reference_date", "DATE"),
            ],
            rows=(
                (
                    r["ms"],
                    r["fund"],
                    r["eu_amount"],
                    r["total_amount"],
                    r["total_eligible_expenditure"],
                    r["referenceDate"],
                )
                for r in snap["rows"]
            ),
            order_by="ms, fund",
            description=f"Fondurile de coeziune pe stat membru și fond, în {snap['currency']}.",
            provenance=_provenance(snap),
        )
    ]


def _series_table(name: str, snap: dict[str, Any], items: list[dict[str, Any]], desc: str) -> Table:
    def obs() -> Iterator[Row]:
        for it in items:
            for geo, by_period in it["series"].items():
                for period, (value, flag) in by_period.items():
                    yield (it["id"], it["dataset"], it["unit"], geo, str(period), value, flag)

    return Table(
        name=name,
        columns=[
            ("indicator", "VARCHAR"),
            ("dataset", "VARCHAR"),
            ("unit", "VARCHAR"),
            ("geo", "VARCHAR"),
            ("period", "VARCHAR"),
            ("value", "DECIMAL(24,6)"),
            ("flag", "VARCHAR"),
        ],
        rows=obs(),
        order_by="indicator, geo, period",
        description=desc,
        provenance=[
            {
                "sourceId": snap["sourceId"],
                "url": it["url"],
                "sha256": it["sha256"],
                "fetchedAt": it["fetchedAt"],
            }
            for it in items
        ],
    )


def conv_indicatori(snap: dict[str, Any]) -> list[Table]:
    return [
        _series_table(
            "indicatori",
            snap,
            snap["indicators"],
            "Indicatori Eurostat (sărăcie, sănătate, educație, pensii); NULL = lipsă.",
        )
    ]


def conv_recente(snap: dict[str, Any]) -> list[Table]:
    return [
        _series_table(
            "serii_recente",
            snap,
            snap["series"],
            "Seriile lunare și trimestriale Eurostat cele mai recente; NULL = lipsă.",
        )
    ]


CONVERTERS: dict[str, Callable[[dict[str, Any]], list[Table]]] = {
    "entitati.json": conv_entitati,
    "cofog.json": conv_cofog,
    "carburanti.json": conv_carburanti,
    "drumuri-ted.json": conv_drumuri_ted,
    "achizitii-ted.json": conv_ted,
    "cdep.json": conv_cdep,
    "cdep-voturi.json": conv_cdep_voturi,
    "senat-legi.json": conv_senat,
    "bugete-locale.json": conv_bugete_locale,
    "bgc.json": conv_bgc,
    "fonduri.json": conv_fonduri,
    "indicatori.json": conv_indicatori,
    "recente.json": conv_recente,
}


# --------------------------------------------------------------------------- scriere


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _write_csv(table: Table, path: Path) -> int:
    scales = [(_scale(t), c) for c, t in table.columns]
    n = 0
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        for r in table.rows:
            if len(r) != len(scales):
                raise ParquetError(
                    f"{table.name}: rând cu {len(r)} valori, așteptate {len(scales)}"
                )
            out = []
            for (scale, col), v in zip(scales, r, strict=True):
                if scale is not None:
                    v = check_decimal(v, scale, f"{table.name}.{col}")
                elif isinstance(v, float):
                    raise ParquetError(f"{table.name}.{col}: valoare float {v!r}")
                out.append(
                    "\\N" if v is None else ("true" if v is True else "false" if v is False else v)
                )
            w.writerow(out)
            n += 1
    return n


def write_table(table: Table, out_dir: Path, work_dir: Path) -> dict[str, Any]:
    """Scrie un tabel ca Parquet și întoarce intrarea lui din manifest."""
    import duckdb

    tmp = work_dir / f"{table.name}.csv"
    rows = _write_csv(table, tmp)
    target = out_dir / f"{table.name}.parquet"
    spec = ", ".join(f"'{c}': '{t}'" for c, t in table.columns)
    order = ", ".join(f'"{c.strip()}"' for c in table.order_by.split(","))
    con = duckdb.connect()
    try:
        con.execute(
            f"""copy (select * from read_csv(?, header=false, columns={{{spec}}}, nullstr='\\N',
                      quote='"', escape='"', auto_detect=false) order by {order})
                to '{target}' (format parquet, compression zstd,
                               compression_level {ZSTD_LEVEL}, row_group_size {ROW_GROUP})""",
            [str(tmp)],
        )
        written = con.execute("select count(*) from read_parquet(?)", [str(target)]).fetchone()
    finally:
        con.close()
        tmp.unlink(missing_ok=True)
    if written is None or written[0] != rows:
        raise ParquetError(f"{table.name}: {rows} rânduri citite, {written} scrise")
    return {
        "name": table.name,
        "file": target.name,
        "rows": rows,
        "bytes": target.stat().st_size,
        "sha256": _sha256(target),
        "columns": [{"name": c, "type": t} for c, t in table.columns],
        "description": table.description,
        "provenance": table.provenance,
    }


def build(data_dir: Path, out_dir: Path, only: Iterable[str] | None = None) -> dict[str, Any]:
    """Convertește instantaneele și scrie `manifest.json`. Întoarce manifestul."""
    out_dir.mkdir(parents=True, exist_ok=True)
    work = out_dir / ".lucru"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir()
    wanted = set(only) if only else None
    datasets = []
    try:
        for fname, conv in CONVERTERS.items():
            if wanted is not None and fname not in wanted:
                continue
            src = data_dir / fname
            if not src.exists():
                raise ParquetError(f"lipsește instantaneul {src}")
            snap = json.loads(src.read_text(encoding="utf-8"))
            tables = [write_table(t, out_dir, work) for t in conv(snap)]
            datasets.append(
                {
                    "snapshot": fname,
                    "snapshotSha256": _sha256(src),
                    "sourceId": snap.get("sourceId"),
                    "tables": tables,
                }
            )
    finally:
        shutil.rmtree(work, ignore_errors=True)
    manifest = {
        "version": MANIFEST_VERSION,
        "createdAt": datetime.now(UTC).isoformat(timespec="seconds"),
        "format": {"parquet": "ZSTD", "level": ZSTD_LEVEL, "rowGroup": ROW_GROUP},
        "rules": "Sume în DECIMAL, fără float; NULL înseamnă lipsă, nu zero; "
        "măsuri diferite nu se adună.",
        "datasets": datasets,
    }
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    return manifest
