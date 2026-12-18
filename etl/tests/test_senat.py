"""Senat: fișe sintetice, construite aici după structura paginii (nu sunt date reale)."""

from udbn_etl.senat import fise


def sheet(number=7, year=2025, stage="în lucru, la comisii", title=None, events=""):
    title = title or (
        "Proiect de lege privind aprobarea Ordonanţei de urgenţã a Guvernului nr.12/2024 "
        "pentru modificarea unui act normativ"
    )
    return f"""
<h4>
  <a target="_blank" href='/legis/lista.aspx?nr_cls=L{number}&an_cls={year}' title='1'>
    L{number}/{year}
  </a>
</h4>
<p>
  {title}
</p>
<table><tbody>
<tr><td>Număr de înregistrare Senat:</td><td><a href='x'>L{number}/{year}</a></td></tr>
<tr><td>Număr de înregistrare Camera Deputaților:</td><td><a href="y">PLX9/{year}</a></td></tr>
<tr><td>Prima cameră:</td><td>Senat</td></tr>
<tr><td>Tip inițiativă:</td><td>Proiect de lege</td></tr>
<tr><td>Inițiatori:</td><td>Guvernul României</td></tr>
<tr><td>Procedura de urgență:</td><td>Da</td></tr>
<tr><td>Stadiu:</td><td>{stage}</td></tr>
<tr><td>Caracterul legii:</td><td>-</td></tr>
</tbody></table>
<table class="display responsive-table legislative-procedure-table"><tbody>
<tr class='SE-row'><td>17-12-2024</td><td>Înregistrat la Senat pentru dezbatere
<br /><input type="hidden" value="AD" />
<a id="a" href="/legis/PDF/2025/25L007AD.PDF?nocache=true"><img alt='adresa'/>&nbsp;adresa</a>
</td><td>SE</td></tr>
{events}
</tbody></table>
"""


def test_parse_sheet_reads_fields_and_events():
    b = fise.parse_sheet(sheet(), 7, 2025)
    assert b is not None
    assert b.id == "L7/2025" and b.cdep == "PLX9/2025"
    assert b.kind == "Proiect de lege" and b.urgent is True and b.character is None
    assert b.events[0].date == "2024-12-17" and b.events[0].chamber == "SE"
    assert b.events[0].documents == ["/legis/PDF/2025/25L007AD.PDF"]
    assert fise.initiator_type(b) == "guvern"


def test_other_number_on_page_means_missing():
    assert fise.parse_sheet(sheet(number=8), 7, 2025) is None
    assert fise.parse_sheet("<html>listă</html>", 7, 2025) is None


def test_law_votes_tacit_and_ordinance():
    events = """
<tr class='CD-row'><td>01-10-2025</td><td>adoptat de Camera Deputatilor<br/>rezultat vot<br/>
pentru=281, contra=0, abtineri=1</td><td>CD</td></tr>
<tr class='SE-row'><td>02-03-2025</td><td>adoptat tacit de Senat</td><td>SE</td></tr>
"""
    b = fise.parse_sheet(
        sheet(
            stage="A devenit Legea nr.165/23.10.2025 publicatã în M.O. nr.978/23.10.2025",
            events=events,
        ),
        7,
        2025,
    )
    assert b is not None
    assert fise.law(b) == {"number": 165, "date": "2025-10-23"}
    assert fise.votes(b) == [
        {"date": "2025-10-01", "chamber": "CD", "for": 281, "against": 0, "abstain": 1}
    ]
    assert fise.tacit(b) is True
    assert fise.approves_ordinance(b) == {"emergency": True, "number": 12, "year": 2024}
    assert fise.is_final(b.stage)
    row = fise.web_row(b)
    assert row["registered"] == "2024-12-17" and row["events"] == 3
    assert row["v"] == fise.ROW_VERSION


def test_initiator_types_and_not_final():
    b = fise.parse_sheet(
        sheet(title="Propunere legislativă privind ceva").replace(
            "Guvernul României", "Popescu Ion - senator PNL; Ionescu Ana - deputat PSD"
        ),
        7,
        2025,
    )
    assert b is not None
    assert fise.initiator_type(b) == "parlamentari"
    assert fise.approves_ordinance(b) is None
    assert not fise.is_final(b.stage)


def test_tacit_deadline_mentions_are_not_adoptions():
    events = """
<tr class='SE-row'><td>07-12-2026</td><td>solicitare prelungire termen de adoptare
tacită de la 45 la 60 de zile</td><td>SE</td></tr>
<tr class='SE-row'><td>07-12-2026</td><td>plenul Senatului aprobă prelungirea termenului de adoptare
tacită de la 45 la 60 de zile</td><td>SE</td></tr>
"""
    html = sheet(events=events).replace(
        "<tr><td>Caracterul legii:</td>",
        "<tr><td>Termen adoptare:</td><td>Termenul de adoptare tacită este de 60 de zile. "
        "Termenul se împlinește la data de 31.12.2026.</td></tr><tr><td>Caracterul legii:</td>",
    )
    b = fise.parse_sheet(html, 7, 2025)
    assert b is not None
    assert fise.tacit(b) is False
    assert fise.tacit_deadline(b) == "2026-12-31"
