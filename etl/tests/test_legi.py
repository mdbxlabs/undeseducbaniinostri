"""Teste ale motorului de analiză a legilor, pe texte SINTETICE.

Actele de mai jos sunt inventate (numere și conținut), scrise după formulele
Legii nr. 24/2000 privind normele de tehnică legislativă. Nu sunt acte reale.
"""

from datetime import date

from udbn_etl.legi.controale import (
    CcrDecision,
    broken_references,
    implementing_obligations,
    missing_implementing_acts,
    repealed_articles,
    unapplied_ccr_decisions,
)
from udbn_etl.legi.model import ActKey, ArticleId
from udbn_etl.legi.modificari import operations
from udbn_etl.legi.structura import parse_act
from udbn_etl.legi.trimiteri import act_refs, references

LEGE_A = ActKey("lege", 1, 2030)  # număr și an fictive
LEGE_B = ActKey("lege", 2, 2031)

TEXT_A = """Articolul 1 - Obiect
(1) Prezenta lege reglementează un domeniu de test.
(2) Definițiile sunt prevăzute la art. 3 din prezenta lege.
Articolul 2
(1) Autoritatea aplică dispozițiile art. 7 alin. (2) din prezenta lege.
(2) În termen de 60 de zile de la data intrării în vigoare a prezentei legi,
Guvernul aprobă, prin hotărâre, normele metodologice de aplicare.
Articolul 3 - Definiții
În sensul prezentei legi:
a) termenul unu;
b) termenul doi.
Art. 9. - (1) Text care va fi abrogat.
"""

TEXT_B = """Articolul I
Legea nr. 1/2030 privind un domeniu de test, publicată în Monitorul Oficial,
se modifică și se completează după cum urmează:
1. Articolul 1 se modifică și va avea următorul cuprins:
2. La articolul 2, alineatul (1) se abrogă.
3. Articolul 9 se abrogă.
4. După articolul 3 se introduce un nou articol, articolul 3^1, cu următorul cuprins:
Articolul II
Trimitere către art. 99 din Legea nr. 1/2030 și către art. 9 din Legea nr. 1/2030.
Trimitere la art. 3 alin. (5) din Legea nr. 1/2030.
Trimitere la art. 4 din Codul fiscal, care nu e un act numerotat.
"""


def corpus():
    a = parse_act(LEGE_A, "Lege de test", TEXT_A, in_force=date(2030, 1, 1))
    b = parse_act(LEGE_B, "Lege pentru modificarea Legii nr. 1/2030", TEXT_B)
    return {a.key: a, b.key: b}


def test_structura():
    a = corpus()[LEGE_A]
    assert [x.id.raw for x in a.articles] == ["1", "2", "3", "9"]
    assert a.articles[0].title == "Obiect"
    assert [p.number for p in a.articles[1].paragraphs] == [1, 2]
    assert a.articles[2].paragraphs[-1].letters == ["a", "b"]
    assert a.article(ArticleId("9")).paragraphs[0].number == 1


def test_acte_mentionate_inclusiv_oug_si_hg():
    text = "conform OUG nr. 57/2019 și Hotărârii Guvernului nr. 1/2016, precum și Legii nr. 24/2000"
    assert [k for k, _, _ in act_refs(text)] == [
        ActKey("oug", 57, 2019),
        ActKey("hg", 1, 2016),
        ActKey("lege", 24, 2000),
    ]


def test_trimiteri():
    refs = references(
        "potrivit art. 5 alin. (2) lit. b) din Legea nr. 98/2016 și art. 3 din prezenta lege"
    )
    assert refs[0].act == ActKey("lege", 98, 2016)
    assert (refs[0].article.raw, refs[0].paragraph, refs[0].letter) == ("5", 2, "b")
    assert refs[1].internal and refs[1].act is None


def test_trimitere_catre_act_nenumit_nu_e_ghicita():
    assert references("art. 4 din Codul fiscal") == []


def test_operatii_de_modificare():
    ops = operations(TEXT_B)
    assert {(o.op, o.article.raw, o.paragraph) for o in ops} == {
        ("modifica", "1", None),
        ("abroga", "2", 1),
        ("abroga", "9", None),
        ("insereaza", "3^1", None),
    }
    assert all(o.target == LEGE_A for o in ops)
    assert repealed_articles(ops) == {(LEGE_A, ArticleId("9"))}  # alineatul abrogat nu contează


def test_trimiteri_rupte_si_abrogate():
    c = corpus()
    sig = broken_references(c, repealed_articles(operations(TEXT_B)))
    kinds = sorted((s.kind, s.message.split(",")[0]) for s in sig)
    # art. 7 nu există în Legea 1/2030; art. 99 nici; art. 9 e abrogat; art. 3 nu are alin. (5)
    assert ("trimitere-ruptă", "art. 2 trimite la art. 7 din acest act") in kinds
    assert any("art. 99" in s.message for s in sig)
    assert any(s.kind == "trimitere-abrogată" and "art. 9" in s.message for s in sig)
    assert any("alin. (5)" in s.message for s in sig)
    assert not any("art. 3 din acest act" in s.message for s in sig)  # trimitere corectă


def test_norma_de_aplicare_lipsa_si_gasita():
    c = corpus()
    obs = implementing_obligations(c[LEGE_A])
    assert len(obs) == 1 and obs[0].days == 60 and obs[0].due == date(2030, 3, 2)
    assert missing_implementing_acts(obs, c, today=date(2030, 2, 1)) == []  # încă în termen
    assert len(missing_implementing_acts(obs, c, today=date(2030, 6, 1))) == 1
    hg = parse_act(
        ActKey("hg", 5, 2030),
        "Hotărâre pentru aprobarea Normelor metodologice de aplicare a Legii nr. 1/2030",
        "Articolul 1\nSe aprobă normele.",
    )
    c[hg.key] = hg
    assert missing_implementing_acts(obs, c, today=date(2030, 6, 1)) == []


def test_decizie_ccr_neaplicata():
    d = CcrDecision(ActKey("decizie-ccr", 10, 2030), date(2030, 1, 10), LEGE_A, ArticleId("2"))
    assert len(unapplied_ccr_decisions([d], [], today=date(2030, 4, 1))) == 1
    assert unapplied_ccr_decisions([d], [], today=date(2030, 1, 20)) == []  # termenul curge încă
    op = operations(TEXT_B)[1]  # abrogă alin. (1) al art. 2
    assert unapplied_ccr_decisions([d], [(date(2030, 2, 1), op)], today=date(2030, 4, 1)) == []


def test_titlul_actului_nu_e_inlocuit_de_titlul_ultimului_articol():
    a = parse_act(LEGE_A, "Titlul actului", "Articolul 1\nText.\nArticolul 2 - Final\nText.")
    assert a.title == "Titlul actului"
    assert a.articles[1].title == "Final"
