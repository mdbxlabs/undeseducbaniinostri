"""Registrul descărcărilor: fiecare fișier descărcat primește o chitanță verificabilă.

Fișierul brut se păstrează după hash (conținut adresabil), astfel încât o cifră
de pe site poate fi urmărită până la fișierul exact din care provine.
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal

import httpx

from . import PARSER_VERSION, politici
from .registry import load_registry

DEFAULT_DATA_DIR = Path(__file__).resolve().parents[2] / "data"
USER_AGENT = (
    "undeseducbaniinostri-etl/0.1 "
    "(+https://github.com/mdbxlabs/undeseducbaniinostri; contact@undeseducbaniinostri.ro)"
)

FetchStatus = Literal["ok", "eroare", "neschimbat"]

# Ultima cerere reală către fiecare gazdă, pentru intervalul minim cerut de politica resursei
# (de exemplu Crawl-Delay din robots.txt). Un fetch pe gazdă o dată, în ordine.
_ULTIMA_CERERE: dict[str, float] = {}
_SOMN = time.sleep
# Pauze între reîncercări după o eroare de rețea (nu și după un răspuns HTTP).
_REINCERCARI = (2.0, 10.0, 30.0)


@dataclass(frozen=True)
class FetchReceipt:
    source_id: str
    url: str
    status: FetchStatus
    license: str
    parser_version: str
    fetched_at: str = field(default_factory=lambda: datetime.now(UTC).isoformat())
    http_status: int | None = None
    sha256: str | None = None
    bytes: int | None = None
    content_type: str | None = None
    storage_path: str | None = None
    error: str | None = None
    # Pentru cereri POST (API-uri de căutare): corpul exact trimis, ca text JSON canonic.
    request_body: str | None = None


class Ledger:
    def __init__(self, data_dir: Path = DEFAULT_DATA_DIR) -> None:
        self.data_dir = data_dir
        self.raw_dir = data_dir / "raw"
        self.receipts_path = data_dir / "receipts.jsonl"

    def last_receipt(
        self, source_id: str, url: str, request_body: str | None = None
    ) -> FetchReceipt | None:
        if not self.receipts_path.exists():
            return None
        last = None
        with self.receipts_path.open(encoding="utf-8") as fh:
            for line in fh:
                row = json.loads(line)
                if (
                    row["source_id"] == source_id
                    and row["url"] == url
                    and row.get("request_body") == request_body
                    and row["sha256"]
                ):
                    last = FetchReceipt(**row)
        return last

    def record(self, receipt: FetchReceipt) -> FetchReceipt:
        self.receipts_path.parent.mkdir(parents=True, exist_ok=True)
        with self.receipts_path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(asdict(receipt), ensure_ascii=False) + "\n")
        return receipt

    def store(self, source_id: str, content: bytes, suffix: str) -> tuple[str, Path]:
        digest = hashlib.sha256(content).hexdigest()
        path = self.raw_dir / source_id / f"{digest}{suffix}"
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(path.suffix + ".tmp")
            tmp.write_bytes(content)
            tmp.replace(path)  # scriere atomică
        return digest, path

    def fetch(
        self,
        source_id: str,
        url: str,
        *,
        suffix: str = "",
        client: httpx.Client | None = None,
        timeout: float = 60.0,
        json_body: dict | None = None,
        resource_id: str | None = None,
    ) -> tuple[FetchReceipt, bytes | None]:
        """Descarcă `url` pentru sursa `source_id`. O eroare devine chitanță, nu excepție tăcută.

        Înainte de orice cerere de rețea se verifică politica resursei (`resource_id`, implicit
        sursa): o resursă blocată, în carantină sau fără politică nu se descarcă, iar refuzul
        rămâne ca o chitanță `eroare` cu motivul, nu ca un zero.
        """
        source = load_registry().get(source_id)
        decision = (
            politici.authorize_resource(resource_id, "acquire")
            if resource_id
            else politici.authorize_source(source_id, "acquire")
        )
        if not decision.ok:
            return self.record(
                FetchReceipt(
                    source_id=source_id,
                    url=url,
                    status="eroare",
                    license=source.license,
                    parser_version=PARSER_VERSION,
                    error=f"POLITICA: {decision.reason}",
                )
            ), None
        own = client is None
        http = client or httpx.Client(
            headers={"user-agent": USER_AGENT}, timeout=timeout, follow_redirects=True
        )
        body = (
            json.dumps(json_body, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
            if json_body is not None
            else None
        )
        base = {
            "source_id": source_id,
            "url": url,
            "license": source.license,
            "parser_version": PARSER_VERSION,
            "request_body": body,
        }

        interval = politici.min_interval(resource_id or source_id) if own else 0.0

        def send(c: httpx.Client) -> httpx.Response:
            if interval:
                host = httpx.URL(url).host
                wait = _ULTIMA_CERERE.get(host, 0.0) + interval - time.monotonic()
                if wait > 0:
                    _SOMN(wait)
                _ULTIMA_CERERE[host] = time.monotonic()
            if body is None:
                return c.get(url)
            return c.post(url, content=body, headers={"content-type": "application/json"})

        def send_with_retry(c: httpx.Client) -> httpx.Response:
            for pauza in _REINCERCARI:
                try:
                    return send(c)
                except httpx.TransportError as exc:
                    if "CERTIFICATE_VERIFY_FAILED" in str(exc):
                        raise
                    _SOMN(pauza)
            return send(c)

        try:
            try:
                resp = send_with_retry(http)
            except httpx.ConnectError as exc:
                if "CERTIFICATE_VERIFY_FAILED" not in str(exc):
                    raise
                # Server cu lanț de certificate incomplet: completăm intermediarul (AIA),
                # verificarea rămâne activă.
                from .tls import context_with_intermediates

                with httpx.Client(
                    headers={"user-agent": USER_AGENT},
                    timeout=timeout,
                    follow_redirects=True,
                    verify=context_with_intermediates(url),
                ) as strict:
                    resp = send_with_retry(strict)
            resp.raise_for_status()
        except httpx.HTTPError as exc:
            status = getattr(getattr(exc, "response", None), "status_code", None)
            return self.record(
                FetchReceipt(**base, status="eroare", http_status=status, error=repr(exc))
            ), None
        finally:
            if own:
                http.close()

        content = resp.content
        digest, path = self.store(source_id, content, suffix)
        previous = self.last_receipt(source_id, url, body)
        receipt = FetchReceipt(
            **base,
            status="neschimbat" if previous and previous.sha256 == digest else "ok",
            http_status=resp.status_code,
            sha256=digest,
            bytes=len(content),
            content_type=resp.headers.get("content-type"),
            storage_path=str(path.relative_to(self.data_dir)),
        )
        return self.record(receipt), content
