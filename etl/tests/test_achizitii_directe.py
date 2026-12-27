"""Date sintetice, construite în test."""

import io
import zipfile

from udbn_etl.sicap import directe as sd

ANTET = [
    "Autoritate contractanta",
    "CUI autoritate contractanta",
    "Numar achizitie directa",
    "Data publicare",
    "Denumire achizitie",
    "Cod CPV",
    "Denumire CPV",
    "Tip contract",
    "Data finalizare",
    "Valoare achizitie (RON)",
    "Ofertant castigator",
    "CUI ofertant castigator",
]


def rand(numar: str, valoare: str, firma: str = "Firma Sintetica SRL", cf: str = "222222"):
    return [
        "Primaria Sintetica",
        "111111",
        numar,
        "46023.5",
        "obiect",
        "42900000-5",
        "Utilaje",
        "Servicii",
        "46027.9",
        valoare,
        firma,
        cf,
    ]


def xlsx(randuri: list[list[str]]) -> bytes:
    def cell(v: str) -> str:
        return f'<c t="inlineStr"><is><t>{v}</t></is></c>'

    rows = "".join(f"<row>{''.join(cell(v) for v in r)}</row>" for r in randuri)
    ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("xl/workbook.xml", "<workbook/>")
        z.writestr(
            "xl/worksheets/sheet1.xml",
            f'<worksheet xmlns="{ns}"><sheetData>{rows}</sheetData></worksheet>',
        )
    return buf.getvalue()


def test_agregare_dedup_improbabil_si_persoane():
    a = sd.Agregat("2026")
    n = sd.citeste(
        xlsx(
            [
                ANTET,
                rand("DA1", "100.00000000000000001"),
                rand("DA1", "100"),
                rand("DA2", "50.50", "Ion Sintetic PFA", "333333"),
                rand("DA3", "9000000"),
                rand("DA4", ""),
            ]
        ),
        a,
    )
    s = sd.instantaneu(a, [], "2026-01-01T00:00:00+00:00", [])
    assert n == 5
    assert (s["count"], s["total"], s["repeatedRows"]) == (2, "150.50", 1)
    assert (s["implausibleCount"], s["withoutValue"]) == (1, 1)
    assert [w["cui"] for w in s["winners"]] == ["222222"]
    assert s["winnerCount"] == 2
    assert all(r["numeCastigator"] != "Ion Sintetic PFA" for r in s["largest"])
    assert s["quarters"]["2026-T1"][0]["numar"] == 2


def test_resurse():
    pachet = {
        "resources": [
            {"name": "Achizitii directe TII 2026", "url": "b"},
            {"name": "Achizitii directe TI 2026", "url": "a"},
            {"name": "Notificari de atribuire la cumpararea directa TI 2026", "url": "x"},
        ]
    }
    assert sd.resurse_directe(pachet) == [(1, "a"), (2, "b")]
