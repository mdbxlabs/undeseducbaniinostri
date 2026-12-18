"""Încărcare idempotentă în Postgres (schema din packages/db)."""

from __future__ import annotations

from collections.abc import Iterable

import psycopg

from .eurostat.cofog import CofogRow
from .ledger import FetchReceipt


def insert_fetch(conn: psycopg.Connection, r: FetchReceipt) -> str:
    row = conn.execute(
        """
        insert into source_fetches (source_id, url, fetched_at, status, http_status, sha256,
          bytes, content_type, license, storage_path, parser_version, error, request_body)
        values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        returning id
        """,
        (
            r.source_id,
            r.url,
            r.fetched_at,
            r.status,
            r.http_status,
            r.sha256,
            r.bytes,
            r.content_type,
            r.license,
            r.storage_path,
            r.parser_version,
            r.error,
            r.request_body,
        ),
    ).fetchone()
    assert row is not None
    return str(row[0])


def upsert_cofog(conn: psycopg.Connection, rows: Iterable[CofogRow], fetch_id: str) -> int:
    n = 0
    with conn.cursor() as cur:
        for r in rows:
            cur.execute(
                """
                insert into cofog_expenditure
                  (geo, year, sector, cofog, na_item, unit, value, flag, fetch_id)
                values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                on conflict (geo, year, sector, cofog, na_item, unit) do update
                  set value = excluded.value, flag = excluded.flag, fetch_id = excluded.fetch_id
                """,
                (r.geo, r.year, r.sector, r.cofog, r.na_item, r.unit, r.value, r.flag, fetch_id),
            )
            n += 1
    return n
