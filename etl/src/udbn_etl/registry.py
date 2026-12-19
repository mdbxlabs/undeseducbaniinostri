"""Citește registrul comun al surselor (packages/registry/sources.json).

Aceleași reguli ca validarea TypeScript: id-uri unice, o sursă activă are verifiedAt.
"""

from __future__ import annotations

import json
from datetime import date
from functools import cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, HttpUrl, field_validator, model_validator

REGISTRY_PATH = Path(__file__).resolve().parents[3] / "packages" / "registry" / "sources.json"


class Localized(BaseModel):
    ro: str
    en: str


class Source(BaseModel):
    id: str
    domain: Literal[
        "buget",
        "achizitii",
        "firme",
        "statistici",
        "legi",
        "parlament",
        "integritate",
        "fonduri",
        "presa",
        "infrastructura",
    ]
    phase: int
    status: Literal["planificat", "in-lucru", "activ", "suspendat"]
    institution: str
    name: Localized
    url: HttpUrl
    measures: Localized
    notMeasured: Localized
    access: Literal["api", "bulk", "scrape", "pdf"]
    format: list[str]
    license: str
    frequency: Literal["zilnic", "săptămânal", "lunar", "trimestrial", "anual"]
    verifiedAt: date | None
    # Cine a verificat: un om sau verificatorul automat (docs/VERIFICARE.md, „verde”).
    verifiedBy: Literal["om", "automat"] | None = None

    @field_validator("id")
    @classmethod
    def _slug(cls, v: str) -> str:
        if not v or not all(c.islower() or c.isdigit() or c == "-" for c in v):
            raise ValueError(f"id invalid: {v!r}")
        return v

    @model_validator(mode="after")
    def _active_is_verified(self) -> Source:
        if self.status == "activ" and self.verifiedAt is None:
            raise ValueError(f"sursa activă {self.id} nu are verifiedAt")
        return self


class Registry(BaseModel):
    sources: list[Source]

    @model_validator(mode="after")
    def _unique(self) -> Registry:
        ids = [s.id for s in self.sources]
        if len(ids) != len(set(ids)):
            raise ValueError("id-uri duplicate în registru")
        return self

    def get(self, source_id: str) -> Source:
        for s in self.sources:
            if s.id == source_id:
                return s
        raise KeyError(f"sursa {source_id!r} nu există în registru")


@cache
def load_registry(path: Path = REGISTRY_PATH) -> Registry:
    data = json.loads(path.read_text(encoding="utf-8"))
    return Registry.model_validate({"sources": data["sources"]})
