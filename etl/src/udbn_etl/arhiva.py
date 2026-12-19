"""Copia de arhivă: fișierele originale și tabelele Parquet într-un spațiu de stocare S3.

Fișierele originale se păstrează după hash, deci încărcarea e idempotentă: un fișier deja
arhivat nu se mai trimite. Înainte de încărcare se verifică faptul că hash-ul conținutului
corespunde numelui; un fișier alterat oprește arhivarea.

Configurația vine din mediul de rulare și este opțională. Fără ea, comanda nu face nimic și
spune de ce: arhiva este o copie, nu o condiție pentru publicare.

    ARHIVA_S3_ENDPOINT   adresa serviciului (de exemplu https://<cont>.r2.cloudflarestorage.com)
    ARHIVA_S3_BUCKET     numele bucket-ului
    ARHIVA_S3_KEY_ID     cheia de acces
    ARHIVA_S3_SECRET     secretul cheii
    ARHIVA_S3_REGION     opțional, implicit „auto”
"""

from __future__ import annotations

import hashlib
import mimetypes
import os
from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

ENV_KEYS = ("ARHIVA_S3_ENDPOINT", "ARHIVA_S3_BUCKET", "ARHIVA_S3_KEY_ID", "ARHIVA_S3_SECRET")
ORIGINALS_PREFIX = "originale"
PARQUET_PREFIX = "parquet"


class ArchiveError(RuntimeError):
    """Un fișier nu poate fi arhivat fără risc (de exemplu, conținut diferit de hash)."""


class Store(Protocol):
    """Partea din clientul S3 folosită aici; testele dau o implementare în memorie."""

    def exists(self, key: str) -> bool: ...

    def put(self, key: str, path: Path, content_type: str, sha256: str) -> None: ...


@dataclass(frozen=True)
class Config:
    endpoint: str
    bucket: str
    key_id: str
    secret: str
    region: str = "auto"


def config_from_env(env: Mapping[str, str] | None = None) -> Config | None:
    env = os.environ if env is None else env
    if not all(env.get(k) for k in ENV_KEYS):
        return None
    return Config(
        endpoint=env["ARHIVA_S3_ENDPOINT"],
        bucket=env["ARHIVA_S3_BUCKET"],
        key_id=env["ARHIVA_S3_KEY_ID"],
        secret=env["ARHIVA_S3_SECRET"],
        region=env.get("ARHIVA_S3_REGION") or "auto",
    )


class S3Store:
    def __init__(self, cfg: Config) -> None:
        import boto3
        from botocore.config import Config as BotoConfig

        self._bucket = cfg.bucket
        self._s3: Any = boto3.client(
            "s3",
            endpoint_url=cfg.endpoint,
            aws_access_key_id=cfg.key_id,
            aws_secret_access_key=cfg.secret,
            region_name=cfg.region,
            config=BotoConfig(retries={"max_attempts": 5, "mode": "standard"}),
        )

    def exists(self, key: str) -> bool:
        from botocore.exceptions import ClientError

        try:
            self._s3.head_object(Bucket=self._bucket, Key=key)
        except ClientError as e:
            if e.response.get("Error", {}).get("Code") in ("404", "NoSuchKey", "NotFound"):
                return False
            raise
        return True

    def put(self, key: str, path: Path, content_type: str, sha256: str) -> None:
        self._s3.upload_file(
            str(path),
            self._bucket,
            key,
            ExtraArgs={"ContentType": content_type, "Metadata": {"sha256": sha256}},
        )


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def originals(raw_dir: Path) -> Iterator[tuple[str, Path, str]]:
    """(sursă, fișier, hash declarat în nume) pentru fiecare fișier original."""
    if not raw_dir.exists():
        return
    for src in sorted(p for p in raw_dir.iterdir() if p.is_dir()):
        for f in sorted(src.iterdir()):
            if not f.is_file() or f.name.endswith(".tmp"):
                continue
            digest = f.name.split(".", 1)[0]
            if len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
                raise ArchiveError(f"{f}: numele nu este un hash SHA-256")
            yield src.name, f, digest


@dataclass
class Report:
    uploaded: int = 0
    present: int = 0
    bytes: int = 0


def archive_originals(raw_dir: Path, store: Store) -> Report:
    rep = Report()
    for source, path, digest in originals(raw_dir):
        key = f"{ORIGINALS_PREFIX}/{source}/{path.name}"
        if store.exists(key):
            rep.present += 1
            continue
        actual = sha256_file(path)
        if actual != digest:
            raise ArchiveError(f"{path}: conținutul are hash-ul {actual}, nu {digest}")
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        store.put(key, path, ctype, actual)
        rep.uploaded += 1
        rep.bytes += path.stat().st_size
    return rep


def archive_parquet(parquet_dir: Path, store: Store, stamp: str) -> Report:
    """Tabelele și manifestul, sub `parquet/<stamp>/`; versiunile vechi rămân."""
    rep = Report()
    files = sorted(parquet_dir.glob("*.parquet"))
    manifest = parquet_dir / "manifest.json"
    if not manifest.exists():
        raise ArchiveError(f"lipsește {manifest}")
    for path in [*files, manifest]:
        key = f"{PARQUET_PREFIX}/{stamp}/{path.name}"
        if store.exists(key):
            rep.present += 1
            continue
        ctype = "application/json" if path.suffix == ".json" else "application/vnd.apache.parquet"
        store.put(key, path, ctype, sha256_file(path))
        rep.uploaded += 1
        rep.bytes += path.stat().st_size
    return rep
