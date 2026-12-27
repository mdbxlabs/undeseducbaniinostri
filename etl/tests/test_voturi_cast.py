"""Date sintetice, construite în test."""

from udbn_etl.cdep.voturi import voturile_deputatilor


def test_un_caracter_pe_deputat_dupa_id():
    lista = [("3", "C", "G", "nu"), ("1", "A", "G", "da"), ("4", "D", "G", "nevot")]
    assert voturile_deputatilor(lista) == "d.n-"
    assert voturile_deputatilor([]) == ""
