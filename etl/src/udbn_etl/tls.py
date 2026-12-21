"""Lanț de certificate incomplet: unele servere publice nu trimit certificatul intermediar.

Facem ce fac browserele (AIA fetching): citim din certificatul serverului adresa
emitentului („CA Issuers”), descărcăm intermediarul și verificăm lanțul complet
față de autoritățile de încredere obișnuite (certifi). Verificarea rămâne activă:
nu acceptăm niciodată un certificat nevalid.
"""

from __future__ import annotations

import socket
import ssl
from functools import cache
from urllib.parse import urlparse

import certifi
import httpx
from cryptography import x509
from cryptography.hazmat.primitives.serialization import Encoding
from cryptography.x509.oid import AuthorityInformationAccessOID, ExtensionOID


def _leaf_certificate(host: str, port: int) -> x509.Certificate:
    # Doar citim certificatul prezentat, ca să aflăm emitentul; nu trimitem date.
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with (
        socket.create_connection((host, port), timeout=20) as sock,
        ctx.wrap_socket(sock, server_hostname=host) as tls,
    ):
        der = tls.getpeercert(binary_form=True)
    if der is None:
        raise ssl.SSLError("serverul nu a prezentat un certificat")
    return x509.load_der_x509_certificate(der)


def _issuer_urls(cert: x509.Certificate) -> list[str]:
    try:
        aia = cert.extensions.get_extension_for_oid(ExtensionOID.AUTHORITY_INFORMATION_ACCESS)
    except x509.ExtensionNotFound:
        return []
    return [
        d.access_location.value
        for d in aia.value
        if d.access_method == AuthorityInformationAccessOID.CA_ISSUERS
    ]


@cache
def context_with_intermediates(url: str) -> ssl.SSLContext:
    """Context SSL cu verificare completă + intermediarii lipsă ai serverului din `url`."""
    parsed = urlparse(url)
    host = parsed.hostname or ""
    port = parsed.port or 443
    ctx = ssl.create_default_context(cafile=certifi.where())
    cert = _leaf_certificate(host, port)
    for _ in range(3):  # urcăm cel mult trei niveluri
        urls = _issuer_urls(cert)
        if not urls:
            break
        raw = httpx.get(urls[0], timeout=20, follow_redirects=True).content
        try:
            issuer = x509.load_der_x509_certificate(raw)
        except ValueError:
            issuer = x509.load_pem_x509_certificate(raw)
        ctx.load_verify_locations(cadata=issuer.public_bytes(Encoding.PEM).decode())
        if issuer.issuer == issuer.subject:
            break
        cert = issuer
    return ctx
