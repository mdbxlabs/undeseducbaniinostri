"""Test de integrare: migrațiile Drizzle + încărcarea Python pe aceeași schemă."""

import os
import uuid
from decimal import Decimal
from pathlib import Path

import pytest

from udbn_etl.db import insert_fetch, upsert_cofog
from udbn_etl.eurostat import cofog
from udbn_etl.ledger import FetchReceipt

ADMIN_URL = os.environ.get("TEST_DATABASE_URL")
MIGRATIONS = Path(__file__).resolve().parents[2] / "packages" / "db" / "drizzle"

pytestmark = pytest.mark.skipif(not ADMIN_URL, reason="TEST_DATABASE_URL lipsește")


@pytest.fixture
def conn():
    import psycopg

    name = f"udbn_py_{uuid.uuid4().hex[:8]}"
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f"create database {name}")
    url = ADMIN_URL.rsplit("/", 1)[0] + f"/{name}"
    try:
        with psycopg.connect(url) as c:
            for sql_file in sorted(MIGRATIONS.glob("*.sql")):
                for stmt in sql_file.read_text().split("--> statement-breakpoint"):
                    if stmt.strip():
                        c.execute(stmt)
            c.commit()
            yield c
    finally:
        with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
            admin.execute(f"drop database if exists {name} with (force)")


def test_incarcare_idempotenta(conn, cofog_doc):
    receipt = FetchReceipt(
        source_id="eurostat-cofog",
        url="https://example.invalid",
        status="ok",
        license="CC BY 4.0",
        parser_version="test",
        sha256="b" * 64,
    )
    rows = cofog.parse(
        cofog_doc({("MIO_NAC", "GF07", "2023"): 10.5, ("MIO_NAC", "GF09", "2023"): 7})
    )
    fid = insert_fetch(conn, receipt)
    assert upsert_cofog(conn, rows, fid) == 2
    assert upsert_cofog(conn, rows, fid) == 2  # a doua rulare nu dublează
    count, total = conn.execute("select count(*), sum(value) from cofog_expenditure").fetchone()
    assert count == 2 and total == Decimal("17.5")
