import pytest
from pydantic import ValidationError

from udbn_etl.registry import Registry, load_registry


def test_registrul_se_incarca():
    reg = load_registry()
    assert reg.get("eurostat-cofog").license


def test_sursa_activa_neverificata_e_respinsa():
    s = load_registry().sources[0].model_dump(mode="json")
    s["status"] = "activ"
    s["verifiedAt"] = None
    with pytest.raises(ValidationError):
        Registry.model_validate({"sources": [s]})


def test_id_duplicat_e_respins():
    s = load_registry().sources[0].model_dump(mode="json")
    with pytest.raises(ValidationError):
        Registry.model_validate({"sources": [s, s]})
