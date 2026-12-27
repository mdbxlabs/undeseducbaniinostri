"""Subvenții pentru partide (pagini sintetice)."""

from decimal import Decimal

import pytest

from udbn_etl.aep import subventii


def page(total: str) -> bytes:
    return (
        "<article><table><tr><td>Nr.crt.</td><td>Partid</td></tr>"
        "<tr><td>1</td><td><p>PARTIDUL A</p></td><td>1.000,50</td><td>10.09.2030</td></tr>"
        "<tr><td>2</td><td>PARTIDUL B</td><td>2,00</td><td>10.09.2030</td></tr>"
        f"<tr><td></td><td>TOTAL</td><td>{total}</td></tr></table></article>"
    ).encode()


def test_platile_unei_luni():
    payments = subventii.parse(page("1.002,50"))
    assert [p.amount for p in payments] == [Decimal("1000.50"), Decimal("2.00")]
    snap = subventii.web_snapshot({"2030-09": ("u", payments)}, {})
    assert snap["total"] == "1002.50"
    assert snap["parties"][0]["name"] == "PARTIDUL A"


def test_total_gresit_este_respins():
    with pytest.raises(ValueError, match="diferă"):
        subventii.parse(page("1,00"))


def test_comunicatele_din_cautare():
    base = subventii.BASE
    html = (
        f'<a href="{base}/comunicat-de-presa/subventii-in-luna-mai-2030/">x</a>'
        f'<a href="{base}/comunicat-de-presa/subventii-in-luna-mai-2019/">y</a>'
    ).encode()
    assert subventii.releases(html) == {
        "2030-05": f"{base}/comunicat-de-presa/subventii-in-luna-mai-2030/"
    }
