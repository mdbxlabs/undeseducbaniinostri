import datetime

from cryptography import x509
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import AuthorityInformationAccessOID, NameOID

from udbn_etl.tls import _issuer_urls


def _cert(with_aia: bool) -> x509.Certificate:
    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "test.invalid")])
    now = datetime.datetime.now(datetime.UTC)
    b = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(1)
        .not_valid_before(now)
        .not_valid_after(now + datetime.timedelta(days=1))
    )
    if with_aia:
        b = b.add_extension(
            x509.AuthorityInformationAccess(
                [
                    x509.AccessDescription(
                        AuthorityInformationAccessOID.CA_ISSUERS,
                        x509.UniformResourceIdentifier("http://ca.invalid/inter.crt"),
                    )
                ]
            ),
            critical=False,
        )
    return b.sign(key, hashes.SHA256())


def test_citeste_adresa_emitentului():
    assert _issuer_urls(_cert(True)) == ["http://ca.invalid/inter.crt"]


def test_fara_aia_lista_goala():
    assert _issuer_urls(_cert(False)) == []
