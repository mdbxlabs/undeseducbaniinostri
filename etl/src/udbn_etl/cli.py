"""Linia de comandă: `udbn-etl cofog [--fixture FIȘIER]`."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from collections.abc import Callable
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

from .eurostat import cofog
from .ledger import DEFAULT_DATA_DIR, USER_AGENT, FetchReceipt, Ledger
from .mf import bgc, entitati
from .registry import load_registry


def _cmd_registry(_: argparse.Namespace) -> int:
    reg = load_registry()
    for s in reg.sources:
        print(f"{s.phase}  {s.status:<10} {s.id}")
    return 0


def _geos(raw: str) -> tuple[str, ...]:
    geos = tuple(g.strip() for g in raw.split(",") if g.strip())
    if not geos:
        raise SystemExit("--geo nu poate fi gol")
    return geos


def _cmd_cofog(args: argparse.Namespace) -> int:
    ledger = Ledger(Path(args.data_dir))
    if args.fixture:
        content = Path(args.fixture).read_bytes()
        receipt = None
    else:
        receipt, content = ledger.fetch(
            cofog.SOURCE_ID, cofog.build_url(geo=_geos(args.geo)), suffix=".json"
        )
        print(json.dumps(receipt.__dict__, ensure_ascii=False))
        if content is None:
            return 2  # eroarea e vizibilă în chitanță; nu continuăm cu date vechi tăcut

    rows = cofog.parse(content)
    if not any(r.value is not None for r in rows):
        # Un răspuns fără nicio valoare e o eroare a sursei sau a cererii, nu „zero”.
        print("EROARE: răspunsul nu conține nicio valoare", file=sys.stderr)
        return 3
    problems = cofog.check_consistency(rows)
    print(f"{len(rows)} rânduri, {sum(r.value is None for r in rows)} valori lipsă")
    for p in problems:
        print(f"SEMNAL: {p}", file=sys.stderr)

    if args.export:
        out = Path(args.export)
        out.parent.mkdir(parents=True, exist_ok=True)
        snapshot = {
            "source_id": cofog.SOURCE_ID,
            "receipt": receipt.__dict__ if receipt else None,
            "signals": problems,
            "rows": [
                {**r.__dict__, "value": None if r.value is None else str(r.value)} for r in rows
            ],
        }
        out.write_text(json.dumps(snapshot, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"instantaneu scris în {out}")
    return 0


def _cmd_bgc(args: argparse.Namespace) -> int:
    ledger = Ledger(Path(args.data_dir))
    listing_receipt, html = ledger.fetch(bgc.SOURCE_ID, bgc.LISTING_URL, suffix=".html")
    print(json.dumps(listing_receipt.__dict__, ensure_ascii=False))
    if html is None:
        return 2
    files = [(d, u) for d, u in bgc.list_files(html.decode("utf-8", "replace")) if d >= args.since]
    print(f"{len(files)} fișiere lunare de la {args.since}")
    tables = []
    errors = 0
    for period_end, url in files:
        receipt, content = ledger.fetch(bgc.SOURCE_ID, url, suffix=".xlsx")
        if content is None:
            print(f"EROARE descărcare {period_end}: {receipt.error}", file=sys.stderr)
            errors += 1
            continue
        try:
            table = bgc.parse(content)
        except bgc.BgcFormatError as exc:
            print(f"EROARE format {period_end}: {exc}", file=sys.stderr)
            errors += 1
            continue
        if table.period_end != period_end:
            print(f"SEMNAL: {url} conține perioada {table.period_end}", file=sys.stderr)
        for problem in bgc.check(table):
            print(f"SEMNAL {period_end}: {problem}", file=sys.stderr)
        tables.append((table, receipt.__dict__))
    print(f"{len(tables)} luni citite, {errors} erori")
    if args.web:
        out = Path(args.web)
        out.parent.mkdir(parents=True, exist_ok=True)
        snap = bgc.web_snapshot(tables)
        out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(f"instantaneu scris în {out}")
    return 0 if tables and errors == 0 else (1 if not tables else 0)


def _cmd_entitati(args: argparse.Namespace) -> int:
    ledger = Ledger(Path(args.data_dir))
    page_receipt, page = ledger.fetch(entitati.SOURCE_ID, entitati.PAGE_URL, suffix=".html")
    if page is None:
        print(f"EROARE pagina: {page_receipt.error}", file=sys.stderr)
        return 2
    url, updated = entitati.find_file(page.decode("utf-8", "replace"))
    receipt, content = ledger.fetch(entitati.SOURCE_ID, url, suffix=".xlsx")
    print(json.dumps(receipt.__dict__, ensure_ascii=False))
    if content is None:
        return 2
    items = entitati.parse(content)
    print(f"{len(items)} entități publice, lista actualizată la {updated}")
    for p in entitati.check(items):
        print(f"SEMNAL: {p}", file=sys.stderr)
    if args.web:
        out = Path(args.web)
        out.parent.mkdir(parents=True, exist_ok=True)
        meta = {
            "updated": updated,
            "url": url,
            "sha256": receipt.sha256,
            "fetchedAt": receipt.fetched_at,
            "license": receipt.license,
        }
        snap = entitati.web_snapshot(items, meta)
        out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(f"instantaneu scris în {out}")
    return 0


def _cmd_bugete_locale(args: argparse.Namespace) -> int:
    from .mdlpa import pipeline

    ledger = Ledger(Path(args.data_dir))
    years = None
    if args.years:
        a, _, b = args.years.partition("-")
        years = set(range(int(a), int(b or a) + 1))
    tempo = None
    if args.populatie_tempo:
        path = Path(args.populatie_tempo)
        if path.exists():
            raw = path.read_bytes()
            tempo = json.loads(raw)
            tempo["sha256"] = hashlib.sha256(raw).hexdigest()
        else:
            print(f"SEMNAL: lipsește {path}; populația doar din fișierul MDLPA", file=sys.stderr)
    snap, signals, errors = pipeline.run(ledger, years, tempo=tempo)
    for s in signals:
        print(f"SEMNAL: {s}", file=sys.stderr)
    if not snap["years"]:
        return 2
    if args.web:
        out = Path(args.web)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(f"instantaneu scris în {out} ({out.stat().st_size // 1024} KB)")
    return 0 if errors == 0 else 1


def _cmd_ted(args: argparse.Namespace) -> int:
    from .ted import atribuiri as ted

    ledger = Ledger(Path(args.data_dir))
    today = date.today()
    start_y, start_m = (int(x) for x in (args.start or f"{ted.FIRST_YEAR}-01").split("-"))
    end_y, end_m = (int(x) for x in (args.end or f"{today.year}-{today.month}").split("-"))
    months = []
    y, m = start_y, start_m
    while (y, m) <= (end_y, end_m):
        months.append((y, m))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)

    signals: list[str] = []
    notices: list = []
    covered: dict[str, dict] = {}
    receipts: dict[str, dict] = {}  # fetch_id → detaliile descărcării, pentru chitanțele de pe site
    missing: list[str] = []
    for y, m in months:
        hashes: list[str] = []

        def fetch(body: dict, hashes: list[str] = hashes) -> tuple[dict, str]:
            # Respectăm limita API-ului: o cerere pe secundă; la 429 sau 5xx, așteptăm
            # din ce în ce mai mult și reîncercăm (fiecare eșec rămâne în registru).
            for wait in (*ted.RETRY_WAITS, None):
                time.sleep(ted.MIN_INTERVAL)
                receipt, content = ledger.fetch(
                    ted.SOURCE_ID, ted.URL, json_body=body, suffix=".json"
                )
                if content is not None:
                    fetch_id = receipt.sha256 or ""
                    hashes.append(fetch_id)
                    receipts.setdefault(
                        fetch_id,
                        {
                            "url": receipt.url,
                            "fetchedAt": receipt.fetched_at,
                            "status": receipt.status,
                            "license": receipt.license,
                        },
                    )
                    return ted.parse_json(content), fetch_id
                retryable = receipt.http_status in (429, 500, 502, 503, 504)
                if wait is None or not retryable:
                    break
                print(f"  {receipt.http_status}, reîncerc peste {wait} s", file=sys.stderr)
                time.sleep(wait)
            raise ted.TedError(f"pagina {body['page']}: {receipt.error}")

        key = f"{y}-{m:02d}"
        try:
            raw = ted.fetch_month(fetch, y, m)
        except ted.TedError as exc:
            print(f"EROARE {key}: {exc}")
            missing.append(key)
            continue
        parsed = [ted.parse_notice(n, signals, fid) for n, fid in raw]
        notices += parsed
        covered[key] = {"notices": len(parsed), "sha256": hashes}
        print(f"{key}: {len(parsed)} anunțuri")
    for s_ in signals[:200]:
        print(f"SEMNAL: {s_}", file=sys.stderr)
    if len(signals) > 200:
        print(f"SEMNAL: încă {len(signals) - 200} semnale", file=sys.stderr)
    print(f"total: {len(notices)} anunțuri, {len(missing)} luni lipsă, {len(signals)} semnale")
    if not notices:
        return 2
    if args.web:
        snap, stats = ted.web_snapshot(
            notices,
            {
                "url": ted.URL,
                "query": ted.month_query(2000, 1).split(" AND publication-date")[0],
                "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds"),
                "months": covered,
                "missingMonths": missing,
            },
            receipts,
        )
        print("legarea părților: " + ", ".join(f"{k}={v}" for k, v in sorted(stats.items())))
        out = Path(args.web)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(f"instantaneu scris în {out} ({out.stat().st_size // 1024} KB)")
    return 0 if not missing else 1


def _cmd_senat(args: argparse.Namespace) -> int:
    import httpx

    from .senat import fise

    ledger = Ledger(Path(args.data_dir))
    a, _, b = args.years.partition("-")
    years = list(range(int(a), int(b or a) + 1))
    previous: dict[str, dict] = {}
    if args.previous and Path(args.previous).exists():
        for row in json.loads(Path(args.previous).read_text("utf-8")).get("bills", []):
            previous[row["id"]] = row
    rows: list[dict] = []
    errors = 0
    reused = 0
    # IPv4: sondele au arătat că senat.ro răspunde sigur doar pe IPv4 din GitHub Actions.
    with httpx.Client(
        headers={"user-agent": USER_AGENT},
        timeout=60,
        follow_redirects=True,
        transport=httpx.HTTPTransport(local_address="0.0.0.0"),
    ) as http:
        for year in years:
            missing = 0
            n = 0
            found = 0
            while missing < fise.STOP_AFTER_MISSING:
                n += 1
                key = f"L{n}/{year}"
                old = previous.get(key)
                if old and old.get("v") == fise.ROW_VERSION and fise.is_final(old["stage"]):
                    rows.append(old)
                    reused += 1
                    missing = 0
                    continue
                time.sleep(fise.MIN_INTERVAL)
                receipt, content = ledger.fetch(
                    fise.SOURCE_ID, fise.URL.format(n=n, year=year), suffix=".html", client=http
                )
                if content is None:
                    print(f"EROARE {key}: {receipt.error}")
                    errors += 1
                    if old:
                        rows.append(old)  # păstrăm ultima fișă citită, nu o ștergem
                    missing += 1
                    continue
                bill = fise.parse_sheet(content.decode("utf-8", "replace"), n, year)
                if bill is None:
                    missing += 1
                    continue
                missing = 0
                found += 1
                rows.append({**fise.web_row(bill), "sha256": receipt.sha256})
            print(f"{year}: {found} fișe citite, ultimul număr încercat L{n}")
    print(f"total: {len(rows)} inițiative, {reused} refolosite (stadiu final), {errors} erori")
    if not rows:
        return 2
    if args.web:
        out = Path(args.web)
        out.parent.mkdir(parents=True, exist_ok=True)
        snap = {
            "sourceId": fise.SOURCE_ID,
            "url": fise.URL,
            "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds"),
            "years": years,
            "bills": sorted(
                rows, key=lambda r: (-int(r["id"].split("/")[1]), -int(r["id"][1:].split("/")[0]))
            ),
        }
        out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(f"instantaneu scris în {out} ({out.stat().st_size // 1024} KB)")
    return 0 if errors == 0 else 1


def _cmd_alegeri(args: argparse.Namespace) -> int:
    import httpx

    from .alegeri import rezultatevot as rv

    snap = json.loads(Path(args.bugete).read_text("utf-8"))
    county_of = {
        e["siruta"]: e["county"]
        for e in snap["entities"]
        if e.get("siruta") and e["kind"] != "judet"
    }
    ledger = Ledger(Path(args.data_dir))
    errors = 0
    with httpx.Client(headers={"user-agent": USER_AGENT}, timeout=60) as http:

        def get(path: str) -> object:
            for wait in (10, 30, 90, None):
                time.sleep(rv.MIN_INTERVAL)
                receipt, content = ledger.fetch(
                    rv.SOURCE_ID, rv.BASE + path, suffix=".json", client=http
                )
                if content is not None:
                    return json.loads(content)
                if wait is None or receipt.http_status not in (429, 500, 502, 503, 504):
                    raise rv.ElectionError(f"{path}: {receipt.error}")
                time.sleep(wait)
            raise AssertionError("neatins")

        meta = {e["id"]: e for e in get("/nomenclatures/elections")}  # type: ignore[union-attr]
        elections = []
        for eid in (int(x) for x in args.ids.split(",")):
            if eid not in meta:
                print(f"EROARE: alegerea {eid} nu e în nomenclator")
                errors += 1
                continue
            try:
                data, signals = rv.collect(get, eid, county_of)
            except rv.ElectionError as exc:
                print(f"EROARE {eid}: {exc}")
                errors += 1
                continue
            for s_ in signals[:100]:
                print(f"SEMNAL {eid}: {s_}", file=sys.stderr)
            m = meta[eid]
            elections.append(
                {"id": eid, "slug": m["slug"], "title": m["title"], "type": m["type"], **data}
            )
            print(f"{m['slug']}: {len(data['counties'])} județe, {len(data['uats'])} UAT-uri")
    if not elections:
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    doc = {
        "sourceId": rv.SOURCE_ID,
        "url": rv.BASE,
        "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds"),
        "elections": elections,
    }
    out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"instantaneu scris în {out} ({out.stat().st_size // 1024} KB)")
    return 0 if errors == 0 else 1


def _cmd_harta_judete(args: argparse.Namespace) -> int:
    from .geo import judete

    ledger = Ledger(Path(args.data_dir))
    if args.input:
        content = Path(args.input).read_bytes()
        meta = {"url": judete.URL, "sha256": hashlib.sha256(content).hexdigest()}
    else:
        receipt, content = ledger.fetch(judete.SOURCE_ID, judete.URL, suffix=".geojson")
        if content is None:
            print(f"EROARE: {receipt.error}", file=sys.stderr)
            return 2
        meta = {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at}
    geo = judete.build(content)
    geo["source"] = meta
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(geo['features'])} județe în {out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_datorie(args: argparse.Namespace) -> int:
    from .eurostat import datorie

    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(datorie.SOURCE_ID, datorie.build_url(), suffix=".json")
    if content is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    snap = datorie.web_snapshot(
        content,
        {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at},
    )
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"ani {snap['years'][0]}-{snap['years'][-1]}; {out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_paine(args: argparse.Namespace) -> int:
    from .eurostat import paine

    ledger = Ledger(Path(args.data_dir))
    raw: dict[str, bytes] = {}
    receipts = {}
    for name, url in paine.URLS.items():
        receipt, content = ledger.fetch(paine.SOURCE_ID, url, suffix=".json")
        if content is None:
            print(f"EROARE {name}: {receipt.error}", file=sys.stderr)
            return 2
        raw[name], receipts[name] = content, receipt
    fetched = receipts["comert"].fetched_at
    digest = hashlib.sha256("".join(r.sha256 for r in receipts.values()).encode()).hexdigest()
    try:
        snap = paine.web_snapshot(
            raw,
            {"url": receipts["comert"].url, "sha256": digest, "fetchedAt": fetched},
            before=int(fetched[:4]),
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_trai(args: argparse.Namespace) -> int:
    from .eurostat import trai

    ledger = Ledger(Path(args.data_dir))
    raw: dict[str, bytes] = {}
    receipts = {}
    for name, url in trai.URLS.items():
        receipt, content = ledger.fetch(trai.SOURCE_ID, url, suffix=".json")
        if content is None:
            print(f"EROARE {name}: {receipt.error}", file=sys.stderr)
            return 2
        raw[name], receipts[name] = content, receipt
    fetched = receipts["indice"].fetched_at
    digest = hashlib.sha256("".join(r.sha256 for r in receipts.values()).encode()).hexdigest()
    try:
        snap = trai.web_snapshot(
            raw,
            {"url": receipts["indice"].url, "sha256": digest, "fetchedAt": fetched},
            before=int(fetched[:4]),
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_resurse(args: argparse.Namespace) -> int:
    from .eurostat import resurse

    ledger = Ledger(Path(args.data_dir))
    raw: dict[str, bytes] = {}
    receipts = {}
    for name, url in resurse.URLS.items():
        receipt, content = ledger.fetch(resurse.SOURCE_ID, url, suffix=".json")
        if content is None:
            print(f"EROARE {name}: {receipt.error}", file=sys.stderr)
            return 2
        raw[name], receipts[name] = content, receipt
    fetched = receipts["comert"].fetched_at
    digest = hashlib.sha256("".join(r.sha256 for r in receipts.values()).encode()).hexdigest()
    try:
        snap = resurse.web_snapshot(
            raw,
            {"url": receipts["comert"].url, "sha256": digest, "fetchedAt": fetched},
            before=int(fetched[:4]),
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_completari(args: argparse.Namespace) -> int:
    from .eurostat import completari

    ledger = Ledger(Path(args.data_dir))
    source_id, serii = completari.SETURI[args.set]
    raw: dict[str, bytes] = {}
    chitante = []
    for serie in serii:
        receipt, content = ledger.fetch(source_id, serie.url, suffix=".json")
        if content is None:
            print(f"EROARE {serie.cheie}: {receipt.error}", file=sys.stderr)
            return 2
        raw[serie.cheie] = content
        chitante.append(receipt)
    meta = {
        "url": chitante[0].url,
        "sha256": hashlib.sha256("".join(r.sha256 for r in chitante).encode()).hexdigest(),
        "fetchedAt": chitante[-1].fetched_at,
    }
    try:
        snap = completari.web_snapshot(args.set, raw, meta)
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_indicatori(args: argparse.Namespace) -> int:
    from .eurostat import indicatori

    ledger = Ledger(Path(args.data_dir))
    entries: list[dict] = []
    failed = 0
    for ind in indicatori.INDICATORS:
        receipt, content = ledger.fetch(
            indicatori.SOURCE_ID, indicatori.build_url(ind), suffix=".json"
        )
        if content is None:
            print(f"EROARE {ind.id}: {receipt.error}", file=sys.stderr)
            failed += 1
            continue
        meta = {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at}
        total = None
        if ind.total:
            extra, total = ledger.fetch(
                indicatori.SOURCE_ID, indicatori.build_url(ind, ind.total), suffix=".json"
            )
            if total is None:
                print(f"EROARE {ind.id}: {extra.error}", file=sys.stderr)
                failed += 1
                continue
            meta["sha256"] = hashlib.sha256((meta["sha256"] + extra.sha256).encode()).hexdigest()
        try:
            entries.append(indicatori.entry(ind, content, meta, total))
        except ValueError as exc:
            print(f"EROARE {ind.id}: {exc}", file=sys.stderr)
            failed += 1
            continue
        e = entries[-1]
        print(f"{ind.id}: ani {e['years'][0]}-{e['years'][-1]}, țări {len(e['series'])}")
    if not entries:
        return 2
    snap = {"sourceId": indicatori.SOURCE_ID, "indicators": entries}
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{out} ({out.stat().st_size // 1024} KB); {failed} indicatori eșuați")
    return 2 if failed else 0


def _cmd_fonduri(args: argparse.Namespace) -> int:
    from .coeziune import fonduri

    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(fonduri.SOURCE_ID, fonduri.build_url(), suffix=".json")
    if content is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    try:
        snap = fonduri.web_snapshot(
            content,
            {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at},
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    r2, content2 = ledger.fetch(fonduri.SOURCE_ID, fonduri.build_url_2021(), suffix=".json")
    if content2 is None:
        print(f"EROARE 2021-2027: {r2.error}", file=sys.stderr)
        return 2
    try:
        an, randuri = fonduri.rows_2021(content2)
    except ValueError as exc:
        print(f"EROARE 2021-2027: {exc}", file=sys.stderr)
        return 2
    snap["current"] = {
        "dataset": fonduri.DATASET_2021,
        "url": r2.url,
        "sha256": r2.sha256,
        "fetchedAt": r2.fetched_at,
        "year": an,
        "rows": randuri,
    }
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(snap['rows'])} rânduri țară și fond; {out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_proiecte_ue(args: argparse.Namespace) -> int:
    from .coeziune import proiecte

    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(proiecte.SOURCE_ID, proiecte.build_url(), suffix=".json")
    if content is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    try:
        snap = proiecte.web_snapshot(
            content,
            json.loads(Path(args.contururi).read_text("utf-8")),
            json.loads(Path(args.judete).read_text("utf-8")),
            {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at},
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(
        f"{snap['located']} din {snap['total']} proiecte localizate în {len(snap['byUat'])} UAT-uri"
    )
    return 0


def _cmd_plati_pnrr(args: argparse.Namespace) -> int:
    from .mdlpa import plati

    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(plati.SOURCE_ID, plati.build_url(), suffix=".json")
    if content is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    urls = plati.resurse(content)
    fisiere: list[list] = []
    respinse: list[dict] = []
    fara_total = 0
    for url in urls:
        r, data = ledger.fetch(plati.SOURCE_ID, url, suffix=Path(url).suffix.lower())
        try:
            if data is None:
                raise ValueError(r.error)
            randuri, controlat = plati.plati(plati.foi(data))
            fisiere.append(randuri)
            fara_total += not controlat
        except Exception as exc:  # fișier defect: se notează, nu se presupune zero
            respinse.append({"url": url, "motiv": str(exc)[:120]})
            print(f"RESPINS {url.rsplit('/', 1)[-1]}: {str(exc)[:120]}", file=sys.stderr)
    if not fisiere or len(respinse) > len(urls) // 5:
        print(f"EROARE: {len(respinse)} din {len(urls)} fișiere respinse", file=sys.stderr)
        return 2
    entities = json.loads(Path(args.entitati).read_text("utf-8"))["entities"]
    snap = plati.web_snapshot(
        fisiere,
        entities,
        {
            "url": "https://data.gov.ro/organization/mdrap",
            "fetchedAt": receipt.fetched_at,
            "files": len(fisiere),
            "rejected": len(respinse),
            "noTotal": fara_total,
        },
    )
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(
        f"{len(fisiere)} fișiere ({fara_total} fără total), {len(respinse)} respinse; "
        f"{snap['from']} - {snap['to']}; "
        f"total {snap['total']} lei; {len(snap['byEntity'])} localități; "
        f"nelegate {snap['unmatched']['count']} plăți ({snap['unmatched']['amount']} lei)"
    )
    return 0


def _cmd_posturi(args: argparse.Namespace) -> int:
    from .mf import posturi

    ledger = Ledger(Path(args.data_dir))
    receipt, page = ledger.fetch(posturi.SOURCE_ID, posturi.PAGE, suffix=".html")
    if page is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    try:
        urls = posturi.links(page)
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    months = []
    rejected = []
    for url in urls:
        r, data = ledger.fetch(posturi.SOURCE_ID, url, suffix=".xls")
        try:
            if data is None:
                raise ValueError(r.error)
            months.append(posturi.parse(posturi.sheet_rows(data)))
        except Exception as exc:  # fișier defect: se notează, nu se presupune zero
            rejected.append({"url": url, "motiv": str(exc)[:120]})
            print(f"RESPINS {url.rsplit('/', 1)[-1]}: {str(exc)[:120]}", file=sys.stderr)
    if not months or len(rejected) > len(urls) // 5:
        print(f"EROARE: {len(rejected)} din {len(urls)} fișiere respinse", file=sys.stderr)
        return 2
    try:
        snap = posturi.web_snapshot(
            months, {"fetchedAt": receipt.fetched_at, "rejected": len(rejected)}
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    last = snap["months"][-1]
    print(
        f"{len(snap['months'])} luni, {len(rejected)} respinse; {last['month']}: "
        f"{last['total']} posturi; {len(snap['institutions'])} instituții"
    )
    return 0


def _cmd_examene(args: argparse.Namespace) -> int:
    from .mec import examene

    ledger = Ledger(Path(args.data_dir))
    results: dict[tuple[str, str], dict] = {}
    urls: list[str] = []
    fetched_at = ""
    for exam, year, dataset in examene.SETS:
        receipt, catalog = ledger.fetch(
            examene.SOURCE_ID, examene.CATALOG.format(dataset), suffix=".json"
        )
        try:
            if catalog is None:
                raise ValueError(receipt.error)
            url = examene.resource_url(catalog)
            receipt, content = ledger.fetch(examene.SOURCE_ID, url, suffix=".xlsx")
            if content is None:
                raise ValueError(receipt.error)
            parse = examene.bac if exam == "bac" else examene.evaluare
            results[exam, year] = parse(examene.rows(content))
        except ValueError as exc:
            print(f"EROARE: {exam} {year}: {str(exc)[:160]}", file=sys.stderr)
            return 2
        fetched_at = receipt.fetched_at
        urls.append(f"https://data.gov.ro/dataset/{dataset}")
    snap = examene.web_snapshot(results, {"fetchedAt": fetched_at, "urls": urls})
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    for (exam, year), data in sorted(results.items()):
        print(f"{exam} {year}: {data['total']}")
    return 0


def _cmd_justitie(args: argparse.Namespace) -> int:
    from .ue import justitie

    ledger = Ledger(Path(args.data_dir))
    receipt, page = ledger.fetch(justitie.SOURCE_ID, justitie.PAGE, suffix=".html")
    try:
        if page is None:
            raise ValueError(receipt.error)
        url = justitie.archive_url(page)
        receipt, archive = ledger.fetch(justitie.SOURCE_ID, url, suffix=".zip")
        if archive is None:
            raise ValueError(receipt.error)
        book = justitie.sheets(justitie.workbook(archive))
        snap = justitie.web_snapshot(book, {"fetchedAt": receipt.fetched_at, "file": url})
    except ValueError as exc:
        print(f"EROARE: {str(exc)[:200]}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    for key, values in snap["indicators"].items():
        print(f"{key}: {len(values)} țări; RO {values['RO']}")
    return 0


def _cmd_sicap(args: argparse.Namespace) -> int:
    from .sicap import contracte as sc

    ledger = Ledger(Path(args.data_dir))
    start, end = (int(x) for x in args.years.split("-"))
    agregat = sc.Agregat()
    fisiere: list[dict] = []
    lipsa: list[dict] = []
    erori = 0
    for an in range(start, end + 1):
        receipt, content = ledger.fetch(sc.SOURCE_ID, sc.API.format(an=an), suffix=".json")
        if content is None:
            print(f"EROARE {an}: catalog indisponibil ({receipt.error})", file=sys.stderr)
            erori += 1
            continue
        pachet = json.loads(content)["result"]
        for trim, url in sc.resurse_contracte(pachet):
            r, xlsx = ledger.fetch(sc.SOURCE_ID, url, suffix=".xlsx", timeout=600)
            if xlsx is None:
                print(f"EROARE {an}-T{trim}: {r.error}", file=sys.stderr)
                lipsa.append({"an": an, "trimestru": trim, "url": url, "motiv": str(r.error)})
                continue
            try:
                n = sc.citeste(xlsx, agregat)
            except sc.SicapFormatError as exc:
                print(f"EROARE {an}-T{trim}: {exc}", file=sys.stderr)
                lipsa.append({"an": an, "trimestru": trim, "url": url, "motiv": str(exc)[:200]})
                continue
            fisiere.append(
                {
                    "an": an,
                    "trimestru": trim,
                    "url": url,
                    "sha256": r.sha256,
                    "fetchedAt": r.fetched_at,
                    "rows": n,
                }
            )
            print(f"{an}-T{trim}: {n} rânduri", file=sys.stderr)
    if not fisiere:
        return 2
    snap = sc.instantaneu(
        agregat, fisiere, datetime.now(UTC).isoformat(timespec="seconds"), args.since, lipsa
    )
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(
        f"{snap['contracts']} contracte unice din {snap['rows']} rânduri "
        f"({snap['repeatedRows']} repetate, {snap['olderContracts']} anterioare lui {args.since}); "
        f"{out} ({out.stat().st_size // 1024} KB)"
    )
    # Un fișier lipsă e notat în instantaneu (`missingFiles`), nu înlocuit cu zero. Peste un sfert
    # de fișiere lipsă, sau un catalog anual indisponibil, rularea eșuează și nu publică.
    if erori or len(lipsa) * 4 > len(fisiere) + len(lipsa):
        return 1
    return 0


def _cmd_achizitii_directe(args: argparse.Namespace) -> int:
    from .sicap import directe as sd
    from .sicap.contracte import API

    ledger = Ledger(Path(args.data_dir))
    # La început de an catalogul anului nou poate lipsi: atunci se ia anul precedent.
    for an in [args.year] if args.year else [date.today().year, date.today().year - 1]:
        receipt, content = ledger.fetch(sd.SOURCE_ID, API.format(an=an), suffix=".json")
        resurse = sd.resurse_directe(json.loads(content)["result"]) if content else []
        if resurse:
            break
        print(f"{an}: fără fișiere ({receipt.error or 'catalog fără achiziții directe'})")
    else:
        return 2
    agregat = sd.Agregat(str(an))
    fisiere: list[dict] = []
    lipsa: list[dict] = []
    for trim, url in resurse:
        r, fisier = ledger.fetch(sd.SOURCE_ID, url, suffix=".xlsx", timeout=900)
        if fisier is None:
            print(f"EROARE {an}-T{trim}: {r.error}", file=sys.stderr)
            lipsa.append({"an": an, "trimestru": trim, "url": url, "motiv": str(r.error)})
            continue
        try:
            n = sd.citeste(fisier, agregat)
        except sd.SicapFormatError as exc:
            print(f"EROARE {an}-T{trim}: {exc}", file=sys.stderr)
            lipsa.append({"an": an, "trimestru": trim, "url": url, "motiv": str(exc)[:200]})
            continue
        fisiere.append(
            {
                "an": an,
                "trimestru": trim,
                "url": url,
                "sha256": r.sha256,
                "fetchedAt": r.fetched_at,
                "rows": n,
            }
        )
        print(f"{an}-T{trim}: {n} rânduri", file=sys.stderr)
    if not fisiere:
        return 2
    acum = datetime.now(UTC).isoformat(timespec="seconds")
    snap = sd.instantaneu(agregat, fisiere, acum, lipsa)
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(
        f"{snap['count']} achiziții directe în {an}, {snap['total']} lei "
        f"({snap['implausibleCount']} valori improbabile); {out} ({out.stat().st_size // 1024} KB)"
    )
    return 1 if lipsa else 0


def _cmd_cdep(args: argparse.Namespace) -> int:
    from .cdep import componenta as cc

    ledger = Ledger(Path(args.data_dir))
    pagini: dict[str, str] = {}
    chitante: dict[str, dict] = {}
    for cheie, url in (("lista", cc.URL_LISTA), ("grupuri", cc.URL_GRUPURI)):
        receipt, content = ledger.fetch(cc.SOURCE_ID, url, suffix=".html")
        if content is None:
            print(f"EROARE {cheie}: {receipt.error}", file=sys.stderr)
            return 2
        pagini[cheie] = content.decode("utf-8", errors="replace")
        chitante[cheie] = {"url": url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at}
    try:
        snap = cc.instantaneu(pagini["lista"], pagini["grupuri"], chitante)
    except cc.CdepFormatError as exc:
        print(f"EROARE format: {exc}", file=sys.stderr)
        return 1
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(
        f"{snap['seats']} deputați în {len(snap['groups'])} grupuri, "
        f"{len(snap['ended'])} mandate încetate; {out}"
    )
    return 0


def _cmd_cdep_voturi(args: argparse.Namespace) -> int:
    from .cdep import voturi as cv

    ledger = Ledger(Path(args.data_dir))
    web = Path(args.web)

    def pagina(idv: int) -> str | None:
        def incearca():
            time.sleep(args.pauza)
            receipt, content = ledger.fetch(
                cv.SOURCE_ID, cv.URL_VOT.format(idv=idv), suffix=".html"
            )
            return content, receipt.error

        # Fiecare încercare eșuată rămâne ca chitanță „eroare”.
        content = cv.cu_reincercari(
            incearca, scrie=lambda m: print(f"EROARE vot {idv}, {m}", file=sys.stderr)
        )
        return None if content is None else content.decode("utf-8", errors="replace")

    receipt, zi = ledger.fetch(cv.SOURCE_ID, cv.URL_ZI, suffix=".html")
    ultim = cv.ultimul_id(zi.decode("utf-8", errors="replace")) if zi else None
    if ultim is None:
        print(f"EROARE: pagina zilei nu listează voturi ({receipt.error})", file=sys.stderr)
        return 2

    voturi: list[dict] = []
    deputati: dict[str, dict] = {}
    sarite: list[int] = []
    respinse: list[dict] = []
    inceput = None
    if web.exists():
        prev = json.loads(web.read_text("utf-8"))
        complet = all("cast" in v for v in prev.get("votes", []))
        if prev.get("since") == args.since and prev.get("lastId") and complet:
            voturi = prev["votes"]
            deputati = {d["id"]: d for d in prev["deputies"]}
            sarite = [i for i in prev["skippedIds"] if i <= prev["lastId"]]
            respinse = [r for r in prev["rejected"] if int(r["id"]) <= prev["lastId"]]
            inceput = prev["lastId"] + 1
    if inceput is None:
        inceput = _prim_vot_dupa(args.since, ultim, pagina)
    print(f"voturi de la {inceput} până la {ultim} (maximum {args.max_noi} într-o rulare)")

    noi = 0
    for idv in range(inceput, ultim + 1):
        if noi >= args.max_noi:
            print(f"Oprit la {noi} voturi noi; restul la următoarea rulare.")
            break
        html = pagina(idv)
        if html is None:
            respinse.append({"id": str(idv), "motiv": "pagină indisponibilă"})
            continue
        try:
            vot = cv.citeste_vot(html, idv)
        except cv.VotFormatError as exc:
            print(f"RESPINS: {exc}", file=sys.stderr)
            respinse.append({"id": str(idv), "motiv": str(exc)[:200]})
            continue
        if vot is None:
            sarite.append(idv)
            continue
        if vot["at"][:10] < args.since:
            continue
        cv.adauga_in_totaluri(deputati, vot)
        voturi.append(vot)
        noi += 1
    if not voturi:
        return 2
    snap = cv.instantaneu(
        voturi,
        deputati,
        fetched_at=datetime.now(UTC).isoformat(timespec="seconds"),
        since=args.since,
        sarite=sarite,
        respinse=respinse,
    )
    web.parent.mkdir(parents=True, exist_ok=True)
    web.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(
        f"{len(snap['votes'])} voturi ({noi} noi), {len(snap['deputies'])} deputați, "
        f"{len(sarite)} id-uri sărite, {len(respinse)} respinse; {web}"
    )
    return 1 if len(respinse) * 50 > len(snap["votes"]) else 0


def _prim_vot_dupa(since: str, ultim: int, pagina: Callable[[int], str | None]) -> int:
    """Primul id al unui vot din ziua `since` sau mai târziu (căutare binară pe data votului)."""
    from .cdep import voturi as cv

    def la(idv: int) -> tuple[int, str] | None:
        for i in range(idv, min(idv + 15, ultim + 1)):
            html = pagina(i)
            try:
                vot = cv.citeste_vot(html, i) if html else None
            except cv.VotFormatError:
                continue
            if vot:
                return i, vot["at"][:10]
        return None

    jos, sus = 30000, ultim
    while sus - jos > 1:
        mijloc = (jos + sus) // 2
        gasit = la(mijloc)
        if gasit is None or gasit[1] >= since:
            sus = mijloc
        else:
            jos = mijloc
    return sus


def _cmd_drumuri_ted(args: argparse.Namespace) -> int:
    from .ted import drumuri

    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(drumuri.SOURCE_ID, drumuri.DATASET_URL, suffix=".json")
    if content is None:
        print(f"EROARE catalog: {receipt.error}", file=sys.stderr)
        return 2
    files = drumuri.year_files(json.loads(content))
    if not files:
        print("EROARE: catalogul nu are fișiere anuale de atribuiri", file=sys.stderr)
        return 2
    last = max(files)
    years: dict[int, dict] = {}
    awards: list = []
    for year in range(drumuri.FIRST_YEAR, last + 1):
        url = files.get(year)
        if url is None:
            years[year] = {"status": "lipsa"}
            print(f"{year}: fără fișier în catalog (lipsă, nu zero)")
            continue
        r, body = ledger.fetch(drumuri.SOURCE_ID, url, suffix=".zip", timeout=900.0)
        if body is None:
            years[year] = {"status": "eroare", "url": url, "error": r.error}
            print(f"EROARE {year}: {r.error}", file=sys.stderr)
            continue
        try:
            found, header, stats = drumuri.read_awards(body, year)
        except drumuri.DrumuriError as exc:
            years[year] = {"status": "eroare", "url": url, "sha256": r.sha256, "error": str(exc)}
            print(f"EROARE {year}: {exc}", file=sys.stderr)
            continue
        awards += found
        years[year] = {
            "status": "ok",
            "url": url,
            "sha256": r.sha256,
            "fetchedAt": r.fetched_at,
            **stats,
        }
        print(f"{year}: {stats} | antet: {', '.join(header)}")
    if not any(v["status"] == "ok" for v in years.values()):
        print("EROARE: niciun an citit", file=sys.stderr)
        return 2
    snap = drumuri.web_snapshot(
        awards,
        years,
        {"url": drumuri.DATASET_URL, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at},
    )
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(snap['rows'])} atribuiri de drumuri; {out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_carburanti(args: argparse.Namespace) -> int:
    from .energie import carburanti

    ledger = Ledger(Path(args.data_dir))
    receipt, page = ledger.fetch(carburanti.SOURCE_ID, carburanti.PAGE_URL, suffix=".html")
    if page is None:
        print(f"EROARE pagina: {receipt.error}", file=sys.stderr)
        return 2
    try:
        url = carburanti.history_url(page.decode("utf-8", "replace"))
    except carburanti.CarburantiError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    r, content = ledger.fetch(carburanti.SOURCE_ID, url, suffix=".xlsx", timeout=300.0)
    if content is None:
        print(f"EROARE fișier: {r.error}", file=sys.stderr)
        return 2
    try:
        rows = carburanti.parse(content)
    except carburanti.CarburantiError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    snap = carburanti.web_snapshot(
        rows, {"url": r.url, "sha256": r.sha256, "fetchedAt": r.fetched_at}
    )
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(rows)} săptămâni, ultima {rows[-1][0]}; {out}")
    return 0


def _cmd_drumuri_regiuni(args: argparse.Namespace) -> int:
    from .eurostat import drumuri_regiuni as dr

    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(dr.SOURCE_ID, dr.build_url(), suffix=".json")
    if content is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    try:
        snap = dr.web_snapshot(
            content, {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at}
        )
    except ValueError as exc:
        print(f"EROARE: {exc}", file=sys.stderr)
        return 2
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(snap['series'])} serii, anii {snap['years'][:1]}-{snap['years'][-1:]}; {out}")
    return 0


def _cmd_recente(args: argparse.Namespace) -> int:
    from .eurostat import recente

    ledger = Ledger(Path(args.data_dir))
    entries: list[dict] = []
    failed = 0
    for s in recente.SERIES:
        receipt, content = ledger.fetch(recente.SOURCE_ID, recente.build_url(s), suffix=".json")
        if content is None:
            print(f"EROARE {s.id}: {receipt.error}", file=sys.stderr)
            failed += 1
            continue
        meta = {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at}
        try:
            entries.append(recente.entry(s, content, meta))
        except ValueError as exc:
            print(f"EROARE {s.id}: {exc}", file=sys.stderr)
            failed += 1
            continue
        e = entries[-1]
        print(f"{s.id}: ultima perioadă {e['lastPeriod']} (Eurostat: {e['updated']})")
    if not entries:
        return 2
    snap = {"sourceId": recente.SOURCE_ID, "series": entries}
    out = Path(args.web)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{out} ({out.stat().st_size // 1024} KB); {failed} serii eșuate")
    return 2 if failed else 0


def _cmd_harta_regiuni(args: argparse.Namespace) -> int:
    from .geo import regiuni

    judete = json.loads(Path(args.judete).read_text("utf-8"))
    geo = regiuni.build(judete)
    geo["source"] = judete.get("source")
    out = Path(args.output)
    out.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(geo['features'])} regiuni în {out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_harta_comune(args: argparse.Namespace) -> int:
    from .geo import comune

    snap = json.loads(Path(args.bugete).read_text("utf-8"))
    county_of = {
        e["siruta"]: e["county"]
        for e in snap["entities"]
        if e.get("siruta") and e["kind"] != "judet"
    }
    ledger = Ledger(Path(args.data_dir))
    receipt, content = ledger.fetch(comune.SOURCE_ID, comune.URL, suffix=".geojson", timeout=600)
    if content is None:
        print(f"EROARE: {receipt.error}", file=sys.stderr)
        return 2
    del content  # citim în flux din fișierul salvat, nu din memorie
    with (Path(args.data_dir) / (receipt.storage_path or "")).open("rb") as fh:
        geo, signals = comune.build(comune.romanian_features(fh), county_of)
    for s_ in signals:
        print(f"SEMNAL: {s_}", file=sys.stderr)
    geo["source"] = {"url": receipt.url, "sha256": receipt.sha256, "fetchedAt": receipt.fetched_at}
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(geo['features'])} UAT-uri în {out} ({out.stat().st_size // 1024} KB)")
    return 0


def _cmd_populatie_tempo(args: argparse.Namespace) -> int:
    import httpx

    from .ins import tempo
    from .ledger import USER_AGENT

    with httpx.Client(headers={"user-agent": USER_AGENT}, timeout=120) as http:

        def get_json(url: str) -> dict:
            r = http.get(url)
            r.raise_for_status()
            return r.json()

        def post(url: str, body: dict) -> bytes:
            r = http.post(url, json=body)
            r.raise_for_status()
            return r.content

        a, _, b = args.years.partition("-")
        years = list(range(int(a), int(b or a) + 1))
        data, notes = tempo.population_by_locality(get_json, post, years)
    for n in notes[:50]:
        print(f"SEMNAL: {n}", file=sys.stderr)
    print(f"{len(data)} localități; ani: {sorted({y for v in data.values() for y in v})}")
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(
            {
                "source": "INS TEMPO POP107D",
                "matrix": "POP107D",
                "reference": "populația după domiciliu la 1 ianuarie",
                "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds"),
                "population": data,
            },
            separators=(",", ":"),
        ),
        "utf-8",
    )
    return 0 if data else 2


def _cmd_web_snapshot(args: argparse.Namespace) -> int:
    full = json.loads(Path(args.input).read_text(encoding="utf-8"))
    if full.get("receipt") is None:
        print("Instantaneele pentru site se fac doar din descărcări reale.", file=sys.stderr)
        return 1
    snap = cofog.web_snapshot(full)
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{len(snap['rows'])} rânduri în {out}")
    return 0


_VERIFICABILE = {
    "eurostat-cofog": "cofog.json",
    "eurostat-datorie": "datorie.json",
    "eurostat-indicatori": "indicatori.json",
    "eurostat-recente": "recente.json",
}
_WEB_DATA = Path(__file__).resolve().parents[3] / "apps" / "web" / "src" / "data"


def _ultimul_an(snap: dict) -> str:
    ani = sorted(str(a) for a in (snap.get("years") or {}))
    an = ani[-1] if ani else str(date.today().year - 1)
    return f"{an}-{an}"


def _luni_recente(_snap: dict) -> str:
    azi = date.today().replace(day=1)
    luna = azi.month - 2
    an = azi.year + (luna - 1) // 12
    return f"{an}-{(luna - 1) % 12 + 1:02d}"


def _ani_populatie(snap: dict) -> str:
    ani = sorted({a for v in snap["population"].values() for a in v})
    return f"{ani[0]}-{ani[-1]}"


_LIMITA_REPRODUCERE = 40 * 60

# Sursele verificate prin reproducere: instantaneul publicat și comanda ETL care îl reface
# (descărcare nouă) într-un fișier temporar. O fereastră mai scurtă decât cea publicată e
# suficientă: se compară doar valorile prezente în ambele.
_REPRODUCIBILE: dict[str, tuple[str, Callable[[Path, dict], list[str]]]] = {
    "mf-executie-bgc": (
        "bgc.json",
        lambda o, s: ["bgc", "--since", f"{date.today().year - 1}-01-01", "--web", str(o)],
    ),
    "mf-lista-entitati-publice": ("entitati.json", lambda o, s: ["entitati", "--web", str(o)]),
    "cdep-componenta": ("cdep.json", lambda o, s: ["cdep", "--web", str(o)]),
    "mdlpa-bugete-locale-uat": (
        "bugete-locale.json",
        lambda o, s: ["bugete-locale", "--years", _ultimul_an(s), "--web", str(o)],
    ),
    "ue-coeziune": ("fonduri.json", lambda o, s: ["fonduri", "--web", str(o)]),
    "kohesio-ro": (
        "proiecte-ue.json",
        lambda o, s: [
            "proiecte-ue",
            "--contururi",
            str(_WEB_DATA / "comune.geo.json"),
            "--judete",
            str(_WEB_DATA / "judete.geo.json"),
            "--web",
            str(o),
        ],
    ),
    "ted-csv": ("drumuri-ted.json", lambda o, s: ["drumuri-ted", "--web", str(o)]),
    "ted-ro": (
        "achizitii-ted.json",
        lambda o, s: ["ted", "--start", _luni_recente(s), "--web", str(o)],
    ),
    "ue-buletin-petrolier": ("carburanti.json", lambda o, s: ["carburanti", "--web", str(o)]),
    "anap-sicap": (
        "sicap.json",
        lambda o, s: [
            "sicap",
            "--years",
            f"{s['since'][:4]}-{date.today().year}",
            "--since",
            s["since"],
            "--web",
            str(o),
        ],
    ),
    "anap-achizitii-directe": (
        "achizitii-directe.json",
        lambda o, s: ["achizitii-directe", "--year", s["year"], "--web", str(o)],
    ),
    "eurostat-datorii-contingente": (
        "datorii-firme.json",
        lambda o, s: ["completari", "datorii-firme", "--web", str(o)],
    ),
    "eurostat-elevi": (
        "elevi.json",
        lambda o, s: ["completari", "elevi", "--web", str(o)],
    ),
    "senat-legis": (
        "senat-legi.json",
        lambda o, s: [
            "senat",
            "--years",
            f"{date.today().year}-{date.today().year}",
            "--web",
            str(o),
        ],
    ),
}


def _populatie_din_bugete(snap: dict) -> dict:
    """Populația INS din instantaneul bugetelor locale, în forma comenzii populatie-tempo."""
    meta = snap["population"]["byYear"]
    return {
        "sha256": meta["sha256"],
        "fetchedAt": meta["fetchedAt"],
        "population": {
            e["siruta"]: e["populationByYear"]
            for e in snap["entities"]
            if e.get("siruta") and e.get("populationByYear")
        },
    }


# Surse ale căror valori sunt publicate în instantaneul altei surse.
_REPRODUCIBILE["insse-tempo"] = (
    "bugete-locale.json",
    lambda o, s: [
        "populatie-tempo",
        "--years",
        _ani_populatie(s),
        "--output",
        str(o),
    ],
)
_EXTRAGERE: dict[str, Callable[[dict], dict]] = {"insse-tempo": _populatie_din_bugete}
_REPRODUCIBILE["mdlpa-plati-pnrr"] = (
    "plati-pnrr.json",
    lambda o, s: [
        "plati-pnrr",
        "--entitati",
        str(_WEB_DATA / "bugete-locale.json"),
        "--web",
        str(o),
    ],
)
_REPRODUCIBILE["eurostat-paine"] = (
    "paine.json",
    lambda o, s: ["paine", "--web", str(o)],
)
_REPRODUCIBILE["eurostat-trai"] = (
    "trai.json",
    lambda o, s: ["trai", "--web", str(o)],
)
_REPRODUCIBILE["eurostat-resurse"] = (
    "resurse.json",
    lambda o, s: ["resurse", "--web", str(o)],
)
_REPRODUCIBILE["mf-posturi"] = (
    "posturi.json",
    lambda o, s: ["posturi", "--web", str(o)],
)
_REPRODUCIBILE["mec-examene"] = (
    "examene.json",
    lambda o, s: ["examene", "--web", str(o)],
)
_REPRODUCIBILE["ue-justitie"] = (
    "justitie.json",
    lambda o, s: ["justitie", "--web", str(o)],
)
_REGISTRY = Path(__file__).resolve().parents[3] / "packages" / "registry" / "sources.json"


def _reproduce(sid: str, sursa: Any, data_dir: str, samanta: int) -> Any:
    """Reface instantaneul cu ETL-ul, din descărcare nouă, și îl compară cu cel publicat."""
    import subprocess
    import tempfile

    from .verificare import Raport
    from .verificare import reproducere as rep

    fisier, comanda = _REPRODUCIBILE[sid]
    publicat = json.loads((_WEB_DATA / fisier).read_text("utf-8"))
    publicat = _EXTRAGERE.get(sid, lambda s: s)(publicat)
    with tempfile.TemporaryDirectory() as tmp:
        iesire = Path(tmp) / fisier
        argv = ["--data-dir", data_dir, *comanda(iesire, publicat)]
        try:
            rulare = subprocess.run(
                [
                    sys.executable,
                    "-c",
                    "from udbn_etl.cli import main; raise SystemExit(main())",
                    *argv,
                ],
                capture_output=True,
                text=True,
                timeout=_LIMITA_REPRODUCERE,
                check=False,
            )
            cod: int | str = rulare.returncode
            eroare = rulare.stderr
        except subprocess.TimeoutExpired:
            cod, eroare = f"depășit {_LIMITA_REPRODUCERE // 60} min", ""
        reprodus = rep.citeste(iesire) if cod == 0 else None
    raport = Raport(
        source_id=sid,
        licenta=sursa.license,
        url_sursa=str(sursa.url),
        samanta=samanta,
        instantaneu_sha256=publicat.get("sha256"),
        instantaneu_fetched_at=publicat.get("fetchedAt"),
    )
    if reprodus is None:
        print(f"{sid}: reproducerea a eșuat ({cod})\n{eroare[-2000:]}", file=sys.stderr)
    return rep.compara(publicat, reprodus, raport, samanta=samanta, url_proba=str(sursa.url))


def _inregistreaza(
    raport: Any, out: Path, registru: str, aplica_: bool, azi: date
) -> tuple[str, dict]:
    from .verificare.registru import aplica

    (out / f"{raport.source_id}.json").write_text(
        json.dumps(raport.to_dict(), ensure_ascii=False, indent=2) + "\n", "utf-8"
    )
    schimbare = None
    if aplica_:
        registru, schimbare = aplica(registru, raport.source_id, raport.nivel, azi)
    print(f"{raport.nivel:6} {raport.source_id}: {'; '.join(raport.motive)}")
    return registru, {
        "sursa": raport.source_id,
        "nivel": raport.nivel,
        "motive": raport.motive,
        "temei": raport.temei,
        "schimbare": schimbare,
    }


def _cmd_verifica(args: argparse.Namespace) -> int:
    """Verificarea automată cu punctaj: verde / gri / roșu (docs/VERIFICARE.md)."""
    from .verificare import eurostat as ver_eurostat
    from .verificare.registru import aplica

    ledger = Ledger(Path(args.data_dir))
    reg = load_registry()
    azi = date.today()
    samanta = args.samanta if args.samanta is not None else int(azi.strftime("%Y%m%d"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    # Celulele Eurostat întâi, reproducerile ușoare apoi, cele lungi la final.
    lungi = (
        "mdlpa-bugete-locale-uat",
        "senat-legis",
        "anap-sicap",
        "anap-achizitii-directe",
    )
    surse = args.sursa or [
        *sorted(_VERIFICABILE),
        *sorted(x for x in _REPRODUCIBILE if x not in lungi),
        *[x for x in lungi if x in _REPRODUCIBILE],
        "cdep-voturi",
        "cnir-proiecte",
        "osm-autostrazi",
        "rezultatevot",
    ]
    if args.fara:
        surse = [x for x in surse if x not in args.fara]
    registru = _REGISTRY.read_text("utf-8")
    sumar: list[dict] = []
    # Un sumar gol încă de la început: fără surse de verificat, rapoartele vechi nu rămân.
    _salveaza(registru, sumar, out, False)

    for sid in surse:
        if sid == "cdep-voturi":
            from .verificare import voturi as ver_voturi

            sursa = reg.get(sid)

            def fetch_cv(url: str) -> tuple[bytes | None, str | None]:
                time.sleep(1.0)
                receipt, content = ledger.fetch("cdep-voturi", url, suffix=".html")
                return (content if receipt.status != "eroare" else None), receipt.sha256

            raport = ver_voturi.verifica(
                json.loads((_WEB_DATA / "cdep-voturi.json").read_text("utf-8")),
                fetch_cv,
                licenta=sursa.license,
                url_sursa=str(sursa.url),
                samanta=samanta,
            )
            registru, sumar_sursa = _inregistreaza(raport, out, registru, args.aplica, azi)
            sumar.append(sumar_sursa)
            _salveaza(registru, sumar, out, args.aplica)
            continue
        if sid == "osm-autostrazi":
            from .verificare import autostrazi as ver_autostrazi

            sursa = reg.get(sid)
            needed = ("autostrazi.json", "cnir-proiecte.json", "indicatori.json")
            if not all((_WEB_DATA / f).exists() for f in needed):
                print(f"{sid}: lipsesc instantaneele de comparat; nu se verifică", file=sys.stderr)
                continue

            def fetch_geo(url: str) -> tuple[bytes | None, str | None]:
                time.sleep(1.0)
                receipt, content = ledger.fetch("cnir-proiecte", url, suffix=".geojson")
                return (content if receipt.status != "eroare" else None), receipt.sha256

            raport = ver_autostrazi.verifica(
                *(json.loads((_WEB_DATA / f).read_text("utf-8")) for f in needed),
                fetch_geo,
                licenta=sursa.license,
                url_sursa=str(sursa.url),
                samanta=samanta,
            )
            registru, sumar_sursa = _inregistreaza(raport, out, registru, args.aplica, azi)
            sumar.append(sumar_sursa)
            _salveaza(registru, sumar, out, args.aplica)
            continue
        if sid == "cnir-proiecte":
            from .verificare import cnir as ver_cnir

            if not (_WEB_DATA / "cnir-proiecte.json").exists():
                print(f"{sid}: instantaneul nu e încă publicat; nu se verifică", file=sys.stderr)
                continue
            sursa = reg.get(sid)

            def fetch_cnir(url: str) -> tuple[bytes | None, str | None]:
                time.sleep(1.0)
                receipt, content = ledger.fetch("cnir-proiecte", url, suffix=".html")
                return (content if receipt.status != "eroare" else None), receipt.sha256

            raport = ver_cnir.verifica(
                json.loads((_WEB_DATA / "cnir-proiecte.json").read_text("utf-8")),
                fetch_cnir,
                licenta=sursa.license,
                url_sursa=str(sursa.url),
                samanta=samanta,
            )
            registru, sumar_sursa = _inregistreaza(raport, out, registru, args.aplica, azi)
            sumar.append(sumar_sursa)
            _salveaza(registru, sumar, out, args.aplica)
            continue
        if sid == "rezultatevot":
            from .verificare import alegeri as ver_alegeri

            sursa = reg.get(sid)
            bugete = json.loads((_WEB_DATA / "bugete-locale.json").read_text("utf-8"))
            county_of = {
                e["siruta"]: e["county"]
                for e in bugete["entities"]
                if e.get("siruta") and e["kind"] != "judet"
            }

            def fetch_rv(url: str) -> tuple[bytes | None, str | None]:
                time.sleep(1.0)
                receipt, content = ledger.fetch("rezultatevot", url, suffix=".json")
                return (content if receipt.status != "eroare" else None), receipt.sha256

            raport = ver_alegeri.verifica(
                json.loads((_WEB_DATA / "alegeri.json").read_text("utf-8")),
                fetch_rv,
                licenta=sursa.license,
                url_sursa=str(sursa.url),
                samanta=samanta,
                county_of=county_of,
            )
            registru, sumar_sursa = _inregistreaza(raport, out, registru, args.aplica, azi)
            sumar.append(sumar_sursa)
            _salveaza(registru, sumar, out, args.aplica)
            continue
        if sid not in _VERIFICABILE and sid not in _REPRODUCIBILE:
            print(f"{sid}: nu are încă un verificator automat", file=sys.stderr)
            return 2
        sursa = reg.get(sid)
        if sid in _REPRODUCIBILE:
            raport = _reproduce(sid, sursa, args.data_dir, samanta)
            registru, sumar_sursa = _inregistreaza(raport, out, registru, args.aplica, azi)
            sumar.append(sumar_sursa)
            _salveaza(registru, sumar, out, args.aplica)
            continue
        snap = json.loads((_WEB_DATA / _VERIFICABILE[sid]).read_text("utf-8"))

        def fetch(url: str, sid: str = sid) -> tuple[bytes | None, str | None]:
            receipt, content = ledger.fetch(sid, url, suffix=".json")
            return (content if receipt.status != "eroare" else None), receipt.sha256

        raport = ver_eurostat.verifica(
            sid,
            snap,
            fetch,
            licenta=sursa.license,
            url_sursa=str(sursa.url),
            n=args.n,
            samanta=samanta,
        )
        (out / f"{sid}.json").write_text(
            json.dumps(raport.to_dict(), ensure_ascii=False, indent=2) + "\n", "utf-8"
        )
        schimbare = None
        if args.aplica:
            registru, schimbare = aplica(registru, sid, raport.nivel, azi)
        sumar.append(
            {
                "sursa": sid,
                "nivel": raport.nivel,
                "motive": raport.motive,
                "temei": raport.temei,
                "schimbare": schimbare,
            }
        )
        print(f"{raport.nivel:6} {sid}: {'; '.join(raport.motive)}")
        _salveaza(registru, sumar, out, args.aplica)
    return 0


def _salveaza(registru: str, sumar: list[dict], out: Path, aplica_: bool) -> None:
    """Scrie după fiecare sursă: o rulare întreruptă păstrează ce s-a verificat deja."""
    if aplica_:
        _REGISTRY.write_text(registru, "utf-8")
    (out / "sumar.json").write_text(json.dumps(sumar, ensure_ascii=False, indent=2) + "\n", "utf-8")


def _cmd_aplica_verificare(args: argparse.Namespace) -> int:
    """Reaplică rezultatele unei rulări pe registrul curent de pe main și unește `sumar.json`.

    Publicarea nu face rebase pe fișiere comune: pornește de la main-ul de acum și reaplică doar
    schimbările de stare ale surselor verificate în această rulare.
    """
    from .verificare.registru import aplica

    noi = json.loads(Path(args.sumar).read_text("utf-8"))
    registru = _REGISTRY.read_text("utf-8")
    azi = date.today()
    for x in noi:
        registru, x["schimbare"] = aplica(registru, x["sursa"], x["nivel"], azi)
    _REGISTRY.write_text(registru, "utf-8")
    dest = Path(args.out) / "sumar.json"
    vechi = json.loads(dest.read_text("utf-8")) if dest.exists() else []
    ids = {x["sursa"] for x in noi}
    unit = [v for v in vechi if v["sursa"] not in ids] + noi
    dest.write_text(json.dumps(unit, ensure_ascii=False, indent=2) + "\n", "utf-8")
    print("; ".join(x["schimbare"] for x in noi if x.get("schimbare")) or "rapoarte noi")
    return 0


def _cmd_parquet(args: argparse.Namespace) -> int:
    from .parquet import ParquetError, build

    try:
        manifest = build(Path(args.date), Path(args.out), args.set or None)
    except ParquetError as e:
        print(f"conversia a fost oprită: {e}", file=sys.stderr)
        return 1
    tables = [t for d in manifest["datasets"] for t in d["tables"]]
    rows = sum(t["rows"] for t in tables)
    size = sum(t["bytes"] for t in tables)
    print(f"{len(tables)} tabele, {rows} rânduri, {size / 1_000_000:.1f} MB în {args.out}")
    return 0


def _cmd_arhiva(args: argparse.Namespace) -> int:
    from .arhiva import ArchiveError, S3Store, archive_originals, archive_parquet, config_from_env

    cfg = config_from_env()
    if cfg is None:
        print("Arhiva nu e configurată (ARHIVA_S3_*); nu s-a încărcat nimic.")
        return 0
    store = S3Store(cfg)
    try:
        if args.originale:
            rep = archive_originals(Path(args.data_dir) / "raw", store)
            print(
                f"originale: {rep.uploaded} încărcate ({rep.bytes} octeți), {rep.present} existau"
            )
        if args.parquet:
            stamp = args.eticheta or datetime.now(UTC).strftime("%Y-%m-%dT%H%M%SZ")
            rep = archive_parquet(Path(args.parquet), store, stamp)
            print(f"parquet/{stamp}: {rep.uploaded} încărcate, {rep.present} existau")
    except ArchiveError as e:
        print(f"arhivarea a fost oprită: {e}", file=sys.stderr)
        return 1
    return 0


def _cmd_autostrazi(args: argparse.Namespace) -> int:
    from .osm import autostrazi as a

    ledger = Ledger(Path(args.data_dir))
    judete_geo = json.loads(Path(args.judete).read_text(encoding="utf-8"))
    if args.pbf:
        pbf = Path(args.pbf)
        meta: dict[str, Any] = {
            "url": a.URL,
            "sha256": hashlib.sha256(pbf.read_bytes()).hexdigest(),
        }
        osm_time = None
    else:
        from .cdep.voturi import cu_reincercari

        def fetch(
            url: str, suffix: str, timeout: float = 60.0
        ) -> tuple[FetchReceipt, bytes | None]:
            # Erorile de rețea ale runner-ului sunt trecătoare: patru încercări, pauză crescătoare.
            # Fiecare încercare eșuată rămâne în chitanțe.
            last: list[FetchReceipt] = []

            def once() -> tuple[bytes | None, str | None]:
                r, body = ledger.fetch(a.SOURCE_ID, url, suffix=suffix, timeout=timeout)
                last.append(r)
                return body, r.error

            body = cu_reincercari(once, incercari=4, pauza=args.pauza)
            return last[-1], body

        r_md5, md5_body = fetch(a.URL_MD5, ".md5")
        _, state_body = fetch(a.URL_STATE, ".txt")
        r_pbf, pbf_body = fetch(a.URL, ".osm.pbf", timeout=900.0)
        for r, body in ((r_md5, md5_body), (r_pbf, pbf_body)):
            if body is None:
                print(f"EROARE {r.url}: {r.error}", file=sys.stderr)
                return 2
        assert r_pbf.storage_path is not None and md5_body is not None
        pbf = Path(args.data_dir) / r_pbf.storage_path
        expected = a.parse_md5(md5_body.decode("utf-8", "replace"))
        actual = a.md5_file(pbf)
        if actual != expected:
            print(f"EROARE: MD5 {actual}, publicat {expected}", file=sys.stderr)
            return 2
        osm_time = (
            a.parse_state_timestamp(state_body.decode("utf-8", "replace")) if state_body else None
        )
        meta = {
            "url": r_pbf.url,
            "sha256": r_pbf.sha256,
            "md5": expected,
            "bytes": r_pbf.bytes,
            "fetchedAt": r_pbf.fetched_at,
        }
    result = a.build(a.read_ways(pbf), a.country_shape(judete_geo))
    snap = {
        "sourceId": a.SOURCE_ID,
        **meta,
        "osmTimestamp": osm_time,
        "license": a.LICENSE,
        "attribution": a.ATTRIBUTION,
        **result,
    }
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(a.summary(result))
    t = result["totals"]
    print(
        f"{len(result['roads'])} drumuri, {result['ways']} căi; autostrăzi în exploatare "
        f"{t['autostrada']['exploatare']} km, în construcție {t['autostrada']['constructie']} km; "
        f"drumuri expres în exploatare {t['drum_expres']['exploatare']} km "
        f"({out.stat().st_size // 1024} KB)"
    )
    return 0


def _cmd_cnir(args: argparse.Namespace) -> int:
    from .cdep.voturi import cu_reincercari
    from .cnir import proiecte as cp

    ledger = Ledger(Path(args.data_dir))

    def fetch(url: str, suffix: str) -> tuple[FetchReceipt | None, bytes | None]:
        last: list[FetchReceipt] = []

        def once() -> tuple[bytes | None, str | None]:
            r, body = ledger.fetch(cp.SOURCE_ID, url, suffix=suffix)
            last.append(r)
            return body, r.error

        body = cu_reincercari(once, incercari=3, pauza=args.pauza)
        return (last[-1] if last else None), body

    r_list, body = fetch(cp.URL_LIST, ".json")
    if body is None or r_list is None:
        print("EROARE: lista de proiecte CNIR nu s-a putut descărca", file=sys.stderr)
        return 2
    try:
        projects = cp.parse_list(body)
    except cp.CnirError as e:
        print(f"EROARE: {e}", file=sys.stderr)
        return 2
    missing = 0
    for p in projects:
        time.sleep(args.pauza / 5)
        r_page, page = fetch(p["link"], ".html")
        if page is None or r_page is None:
            missing += 1
            p.update({"pageSha256": None, "lengthKm": None, "value": None, "progress": None})
            continue
        p.update(cp.parse_page(page.decode("utf-8", "replace")))
        p["pageSha256"] = r_page.sha256
    if missing > len(projects) // 5:
        print(f"EROARE: {missing} pagini de proiect lipsă din {len(projects)}", file=sys.stderr)
        return 2
    snap = {
        "sourceId": cp.SOURCE_ID,
        "url": cp.URL_LIST,
        "sha256": r_list.sha256,
        "fetchedAt": r_list.fetched_at,
        "missingPages": missing,
        "projects": projects,
    }
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(snap, ensure_ascii=False, indent=1) + "\n", "utf-8")
    with_value = sum(1 for p in projects if p.get("value"))
    print(
        f"{len(projects)} proiecte CNIR, {with_value} cu valoarea contractului, "
        f"{sum(1 for p in projects if p.get('lengthKm'))} cu lungimea lotului, "
        f"{missing} pagini lipsă"
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="udbn-etl")
    parser.add_argument("--data-dir", default=str(DEFAULT_DATA_DIR))
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("registry", help="afișează registrul surselor").set_defaults(func=_cmd_registry)

    p = sub.add_parser("cofog", help="Eurostat gov_10a_exp (COFOG)")
    p.add_argument(
        "--geo", default=",".join(cofog.DEFAULT_GEOS), help="coduri separate prin virgulă"
    )
    p.add_argument("--fixture", help="parsează un fișier local în loc să descarce")
    p.add_argument("--export", help="scrie un instantaneu JSON normalizat (valori ca text)")
    p.set_defaults(func=_cmd_cofog)

    b = sub.add_parser("bgc", help="MF: execuția bugetului general consolidat (lunar)")
    b.add_argument("--since", type=date.fromisoformat, default=date(2024, 1, 1))
    b.add_argument("--web", help="scrie instantaneul compact pentru site")
    b.set_defaults(func=_cmd_bgc)

    e = sub.add_parser("entitati", help="MF: lista entităților publice")
    e.add_argument("--web", help="scrie instantaneul compact pentru site")
    e.set_defaults(func=_cmd_entitati)

    bl = sub.add_parser("bugete-locale", help="MDLPA: venituri și cheltuieli pe UAT")
    bl.add_argument("--years", help="ex. 2021-2025")
    bl.add_argument("--web", help="scrie instantaneul compact pentru site")
    bl.add_argument("--populatie-tempo", help="ieșirea comenzii populatie-tempo (populația pe ani)")
    bl.set_defaults(func=_cmd_bugete_locale)

    t = sub.add_parser("ted", help="TED: anunțurile de atribuire din România")
    t.add_argument("--start", help="AAAA-LL (implicit 2024-01)")
    t.add_argument("--end", help="AAAA-LL (implicit luna curentă)")
    t.add_argument("--web", help="scrie instantaneul compact pentru site")
    t.set_defaults(func=_cmd_ted)

    se = sub.add_parser("senat", help="Senat: fișele inițiativelor legislative")
    se.add_argument("--years", default="2021-2026")
    se.add_argument("--previous", help="instantaneul anterior (fișele finale nu se recitesc)")
    se.add_argument("--web", help="scrie instantaneul compact pentru site")
    se.set_defaults(func=_cmd_senat)

    al = sub.add_parser("alegeri", help="rezultatele alegerilor pe județ și UAT (Rezultate Vot)")
    al.add_argument("--ids", required=True, help="id-urile alegerilor, ex. 93,94")
    al.add_argument("--bugete", required=True, help="instantaneul bugetelor locale (SIRUTA)")
    al.add_argument("--web", required=True)
    al.set_defaults(func=_cmd_alegeri)

    h = sub.add_parser("harta-judete", help="contururile județelor (GISCO NUTS 3)")
    h.add_argument("--input", help="fișier GeoJSON local în loc de descărcare")
    h.add_argument("--output", required=True)
    h.set_defaults(func=_cmd_harta_judete)

    dt = sub.add_parser("datorie", help="Eurostat: datoria publică, deficitul, dobânzile")
    dt.add_argument("--web", required=True)
    dt.set_defaults(func=_cmd_datorie)

    ind = sub.add_parser("indicatori", help="Eurostat: sărăcie, sănătate, educație, pensii")
    ind.add_argument("--web", required=True)
    ind.set_defaults(func=_cmd_indicatori)

    rec = sub.add_parser("recente", help="Eurostat: cele mai recente serii lunare și trimestriale")
    rec.add_argument("--web", required=True)
    rec.set_defaults(func=_cmd_recente)

    dr = sub.add_parser("drumuri-ted", help="Contractele de drumuri ale CNAIR din TED CSV")
    dr.add_argument("--web", required=True)
    dr.set_defaults(func=_cmd_drumuri_ted)
    cb = sub.add_parser("carburanti", help="Prețurile carburanților (buletinul petrolier UE)")
    cb.add_argument("--web", required=True)
    cb.set_defaults(func=_cmd_carburanti)
    drg = sub.add_parser("drumuri-regiuni", help="Eurostat: km de autostradă pe regiuni")
    drg.add_argument("--web", required=True)
    drg.set_defaults(func=_cmd_drumuri_regiuni)
    sic = sub.add_parser("sicap", help="SEAP/SICAP: contractele atribuite (data.gov.ro, ADR)")
    sic.add_argument("--years", default=f"2025-{date.today().year}", help="ex. 2025-2026")
    # 2024 pe data.gov.ro e trunchiat la 64.999 de rânduri pe trimestru (limita exportului xls).
    sic.add_argument("--since", default="2025-01-01", help="doar contractele de la această dată")
    sic.add_argument("--web", required=True)
    sic.set_defaults(func=_cmd_sicap)

    ad = sub.add_parser("achizitii-directe", help="SEAP: achizițiile directe (data.gov.ro, ADR)")
    ad.add_argument("--year", type=int, default=0, help="implicit anul curent sau precedent")
    ad.add_argument("--web", default="../apps/web/src/data/achizitii-directe.json")
    ad.set_defaults(func=_cmd_achizitii_directe)

    co = sub.add_parser("completari", help="Eurostat: firme de stat și cheltuiala pe elev")
    co.add_argument("set", choices=["datorii-firme", "elevi"])
    co.add_argument("--web", required=True)
    co.set_defaults(func=_cmd_completari)

    cd = sub.add_parser("cdep", help="Camera Deputaților: grupuri parlamentare și deputați")
    cd.add_argument("--web", required=True, help="instantaneul pentru site")
    cd.set_defaults(func=_cmd_cdep)

    cv_ = sub.add_parser("cdep-voturi", help="Camera Deputaților: voturile electronice")
    cv_.add_argument("--web", required=True, help="instantaneul (citit și rescris, incremental)")
    cv_.add_argument("--since", default="2024-12-20", help="prima zi citită (AAAA-LL-ZZ)")
    cv_.add_argument("--max-noi", type=int, default=3500, help="voturi noi pe rulare")
    cv_.add_argument("--pauza", type=float, default=1.0, help="secunde între cereri")
    cv_.set_defaults(func=_cmd_cdep_voturi)
    fon = sub.add_parser("fonduri", help="Fonduri UE de coeziune 2014-2020 (date deschise CE)")
    fon.add_argument("--web", required=True)
    fon.set_defaults(func=_cmd_fonduri)

    pu = sub.add_parser("proiecte-ue", help="proiectele de coeziune din România, pe localitate")
    pu.add_argument("--web", required=True)
    pu.add_argument("--contururi", required=True, help="contururile UAT (comune.geo.json)")
    pu.add_argument("--judete", required=True, help="contururile județelor (București)")
    pu.set_defaults(func=_cmd_proiecte_ue)

    pp = sub.add_parser("plati-pnrr", help="plățile PNRR ale MDLPA către localități")
    pp.add_argument("--web", required=True)
    pp.add_argument("--entitati", required=True, help="instantaneul bugetelor locale (numele)")
    pp.set_defaults(func=_cmd_plati_pnrr)

    pn = sub.add_parser("paine", help="Eurostat: grâu, făină, pâine")
    pn.add_argument("--web", required=True)
    pn.set_defaults(func=_cmd_paine)

    tr = sub.add_parser("trai", help="Eurostat: costul traiului")
    tr.add_argument("--web", required=True)
    tr.set_defaults(func=_cmd_trai)

    rs = sub.add_parser("resurse", help="Eurostat: gaz, țiței, curent, lemn, aur")
    rs.add_argument("--web", required=True)
    rs.set_defaults(func=_cmd_resurse)

    po = sub.add_parser("posturi", help="posturi ocupate în instituțiile publice (MF)")
    po.add_argument("--web", required=True)
    po.set_defaults(func=_cmd_posturi)

    ex = sub.add_parser("examene", help="bacalaureat și evaluare națională, pe județe")
    ex.add_argument("--web", required=True)
    ex.set_defaults(func=_cmd_examene)

    ju = sub.add_parser("justitie", help="tabloul de bord UE privind justiția")
    ju.add_argument("--web", required=True)
    ju.set_defaults(func=_cmd_justitie)

    hr = sub.add_parser("harta-regiuni", help="regiunile NUTS 2 din contururile județelor")
    hr.add_argument("--judete", required=True)
    hr.add_argument("--output", required=True)
    hr.set_defaults(func=_cmd_harta_regiuni)

    hc = sub.add_parser("harta-comune", help="contururile UAT-urilor (GISCO LAU)")
    hc.add_argument(
        "--bugete", required=True, help="instantaneul bugetelor locale (SIRUTA → județ)"
    )
    hc.add_argument("--output", required=True)
    hc.set_defaults(func=_cmd_harta_comune)

    pt = sub.add_parser("populatie-tempo", help="INS TEMPO: populația pe localitate și an")
    pt.add_argument("--years", default="2021-2026")
    pt.add_argument("--output", required=True)
    pt.set_defaults(func=_cmd_populatie_tempo)

    w = sub.add_parser("web-cofog", help="instantaneu COFOG compact pentru site")
    w.add_argument("--input", required=True)
    w.add_argument("--output", required=True)
    w.set_defaults(func=_cmd_web_snapshot)

    v = sub.add_parser("verifica", help="verificarea automată a surselor, cu punctaj")
    v.add_argument("--sursa", action="append", help="id-ul sursei (implicit: toate verificabile)")
    v.add_argument("--fara", action="append", help="id de exclus din verificarea implicită")
    v.add_argument("--n", type=int, default=12, help="câte celule se compară pe sursă")
    v.add_argument("--samanta", type=int, help="sămânța eșantionului (implicit: data de azi)")
    v.add_argument("--out", required=True, help="dosarul rapoartelor")
    v.add_argument("--aplica", action="store_true", help="scrie verde/roșu în registru")
    v.set_defaults(func=_cmd_verifica)

    av = sub.add_parser("aplica-verificare", help="reaplică rezultatele unei verificări pe main")
    av.add_argument("--sumar", required=True, help="sumar.json al rulării")
    av.add_argument("--out", required=True, help="dosarul rapoartelor din depozit")
    av.set_defaults(func=_cmd_aplica_verificare)

    pq = sub.add_parser("parquet", help="instantaneele site-ului ca tabele Parquet, cu manifest")
    pq.add_argument(
        "--date", default=str(Path(__file__).resolve().parents[3] / "apps/web/src/data")
    )
    pq.add_argument("--out", required=True, help="dosarul tabelelor Parquet")
    pq.add_argument("--set", action="append", help="doar acest instantaneu (de ex. cofog.json)")
    pq.set_defaults(func=_cmd_parquet)

    ar = sub.add_parser("arhiva", help="copia originalelor și a tabelelor Parquet în stocarea S3")
    ar.add_argument("--originale", action="store_true", help="fișierele din <data-dir>/raw")
    ar.add_argument("--parquet", help="dosarul produs de `udbn-etl parquet`")
    ar.add_argument("--eticheta", help="subdosarul versiunii Parquet (implicit: ora UTC)")
    ar.set_defaults(func=_cmd_arhiva)

    au = sub.add_parser("autostrazi", help="autostrăzile și drumurile expres din OpenStreetMap")
    au.add_argument("--output", required=True)
    au.add_argument("--pbf", help="un extras .osm.pbf/.osm local, în loc de descărcare")
    au.add_argument("--pauza", type=float, default=30.0, help="secunde între încercări (crește)")
    au.add_argument(
        "--judete",
        default=str(Path(__file__).resolve().parents[3] / "apps/web/src/data/judete.geo.json"),
        help="contururile județelor (GISCO), pentru tăierea la granița țării",
    )
    au.set_defaults(func=_cmd_autostrazi)

    cn = sub.add_parser(
        "cnir", help="proiectele CNIR (cnir.ro): stare, lungime, valoare, antreprenor"
    )
    cn.add_argument("--output", required=True)
    cn.add_argument("--pauza", type=float, default=5.0, help="secunde între reîncercări")
    cn.set_defaults(func=_cmd_cnir)

    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())

__all__ = ["FetchReceipt", "main"]
