"""Copia de arhivă, cu un spațiu de stocare în memorie. Fișierele sunt SINTETICE."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest

from udbn_etl.arhiva import (
    ArchiveError,
    archive_originals,
    archive_parquet,
    config_from_env,
)


class MemoryStore:
    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, str, str]] = {}

    def exists(self, key: str) -> bool:
        return key in self.objects

    def put(self, key: str, path: Path, content_type: str, sha256: str) -> None:
        self.objects[key] = (path.read_bytes(), content_type, sha256)


def _original(raw: Path, source: str, content: bytes, suffix: str = ".csv") -> Path:
    digest = hashlib.sha256(content).hexdigest()
    path = raw / source / f"{digest}{suffix}"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    return path


def test_fara_configuratie_nu_face_nimic() -> None:
    assert config_from_env({}) is None
    assert config_from_env({"ARHIVA_S3_ENDPOINT": "x", "ARHIVA_S3_BUCKET": "b"}) is None
    cfg = config_from_env(
        {
            "ARHIVA_S3_ENDPOINT": "https://e",
            "ARHIVA_S3_BUCKET": "b",
            "ARHIVA_S3_KEY_ID": "k",
            "ARHIVA_S3_SECRET": "s",
        }
    )
    assert cfg is not None and cfg.region == "auto"


def test_originalele_se_incarca_o_singura_data(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    a = _original(raw, "sursa-a", b"a,b\n1,2\n")
    _original(raw, "sursa-b", b"<xml/>", ".xml")
    (raw / "sursa-a" / "partial.tmp").write_bytes(b"x")
    store = MemoryStore()
    first = archive_originals(raw, store)
    assert (first.uploaded, first.present) == (2, 0)
    key = f"originale/sursa-a/{a.name}"
    content, ctype, digest = store.objects[key]
    assert content == a.read_bytes()
    assert ctype == "text/csv"
    assert digest == a.name.split(".")[0]
    second = archive_originals(raw, store)
    assert (second.uploaded, second.present) == (0, 2)


def test_fisier_alterat_opreste_arhivarea(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    path = _original(raw, "sursa", b"original")
    path.write_bytes(b"modificat")
    store = MemoryStore()
    with pytest.raises(ArchiveError, match="hash"):
        archive_originals(raw, store)
    assert store.objects == {}


def test_nume_care_nu_e_hash_e_refuzat(tmp_path: Path) -> None:
    (tmp_path / "raw" / "sursa").mkdir(parents=True)
    (tmp_path / "raw" / "sursa" / "date.csv").write_bytes(b"x")
    with pytest.raises(ArchiveError, match="SHA-256"):
        archive_originals(tmp_path / "raw", MemoryStore())


def test_parquet_sub_eticheta_cu_manifest(tmp_path: Path) -> None:
    (tmp_path / "t.parquet").write_bytes(b"PAR1")
    (tmp_path / "manifest.json").write_text("{}")
    store = MemoryStore()
    rep = archive_parquet(tmp_path, store, "2026-01-01T000000Z")
    assert rep.uploaded == 2
    assert set(store.objects) == {
        "parquet/2026-01-01T000000Z/t.parquet",
        "parquet/2026-01-01T000000Z/manifest.json",
    }


def test_parquet_fara_manifest_e_refuzat(tmp_path: Path) -> None:
    (tmp_path / "t.parquet").write_bytes(b"PAR1")
    with pytest.raises(ArchiveError, match="manifest"):
        archive_parquet(tmp_path, MemoryStore(), "x")
