"""Sonda: descarcă pagini și răspunsuri API ca să vedem formatul real al surselor.

Rulează în GitHub Actions (unde sursele românești sunt accesibile) și scrie în
`probe-out/`, pe care workflow-ul îl publică pe ramura `date`. Nu produce date
pentru site: e doar un instrument de explorare.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import tomllib
from pathlib import Path

import httpx

from .ledger import USER_AGENT
from .tls import context_with_intermediates

MAX_BYTES = 4_000_000
MAX_BYTES_SONDA = 40_000_000


def run(probe_files: list[Path], out: Path) -> int:
    out.mkdir(parents=True, exist_ok=True)
    summary = []
    with httpx.Client(
        headers={"user-agent": USER_AGENT, "accept-language": "ro,en;q=0.8"},
        timeout=45,
        follow_redirects=True,
        verify=True,
    ) as http:
        for pf in probe_files:
            for p in tomllib.loads(pf.read_text(encoding="utf-8"))["probe"]:
                pid = p["id"]
                d = out / pid
                d.mkdir(parents=True, exist_ok=True)
                meta: dict = {"id": pid, "url": p["url"], "method": p.get("method", "GET")}
                try:
                    body_json = p.get("json")
                    if "json_file" in p:
                        body_json = json.loads((pf.parent / p["json_file"]).read_text("utf-8"))
                    with http.stream(
                        meta["method"],
                        p["url"],
                        json=body_json,
                        data=p.get("form"),
                        content=p.get("content"),
                        headers=p.get("headers"),
                    ) as r:
                        body = b""
                        # O sondă poate cere un plafon mai mare (fișiere xlsx: arhiva trunchiată
                        # nu se poate citi), dar nu peste 40 MB, sub limita ramurii `date`.
                        plafon = min(int(p.get("max_bytes", MAX_BYTES)), MAX_BYTES_SONDA)
                        for chunk in r.iter_bytes():
                            body += chunk
                            if len(body) >= plafon:
                                meta["truncated"] = True
                                break
                        meta.update(
                            status=r.status_code,
                            final_url=str(r.url),
                            headers=dict(r.headers),
                            bytes=len(body),
                            sha256=hashlib.sha256(body).hexdigest(),
                        )
                        (d / "body").write_bytes(body)
                except httpx.ConnectError as exc:
                    if "CERTIFICATE_VERIFY_FAILED" not in str(exc):
                        meta["error"] = repr(exc)
                    else:
                        # Lanț incomplet: completăm intermediarii (verificarea rămâne activă).
                        try:
                            ctx = context_with_intermediates(p["url"])
                            with httpx.Client(
                                headers={"user-agent": USER_AGENT},
                                timeout=45,
                                verify=ctx,
                                follow_redirects=True,
                            ) as h2:
                                r = h2.request(meta["method"], p["url"])
                            body = r.content[:MAX_BYTES]
                            meta.update(
                                status=r.status_code,
                                final_url=str(r.url),
                                headers=dict(r.headers),
                                bytes=len(body),
                                sha256=hashlib.sha256(body).hexdigest(),
                                tls_note="intermediar completat prin AIA",
                            )
                            (d / "body").write_bytes(body)
                        except Exception as exc2:
                            meta["error"] = f"{exc!r}; după AIA: {exc2!r}"
                except httpx.HTTPError as exc:
                    meta["error"] = repr(exc)
                (d / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2))
                summary.append(
                    f"{pid}\t{meta.get('status', 'ERR')}\t{meta.get('bytes', 0)}\t"
                    f"{meta.get('headers', {}).get('content-type', '')}\t{meta.get('error', '')}"
                )
    (out / "SUMMARY.tsv").write_text("\n".join(summary) + "\n", encoding="utf-8")
    print("\n".join(summary))
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="udbn-probe")
    ap.add_argument("files", nargs="+", type=Path)
    ap.add_argument("--out", type=Path, default=Path("probe-out"))
    a = ap.parse_args(argv)
    return run(a.files, a.out)


if __name__ == "__main__":
    raise SystemExit(main())
