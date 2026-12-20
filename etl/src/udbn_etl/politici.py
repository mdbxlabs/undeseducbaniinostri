"""Politica de acces și reutilizare a resurselor (packages/registry/politici.json).

Aceeași logică și aceleași cazuri ca în TypeScript (`packages/registry/src/politici.ts`,
`politici.cazuri.json`). `unknown` și `denied` refuză; `conditional` acceptă și întoarce
condițiile; o resursă fără politică este refuzată. Nu este un aviz juridic: vezi
docs/legal/LEGAL-AUDIT.md.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict

POLITICI_PATH = Path(__file__).resolve().parents[3] / "packages" / "registry" / "politici.json"

Permission = Literal["allowed", "conditional", "denied", "unknown"]
Action = Literal["acquire", "classify", "display", "redistribute", "archive"]
Level = Literal["allowed", "conditional", "denied"]


class Policy(BaseModel):
    acquire: Permission
    automatedAccess: Permission
    classify: Permission
    display: Permission
    redistribute: Permission
    commercialUse: Permission
    archive: Permission


class Access(BaseModel):
    mode: Literal["api", "bulk", "scrape", "pdf"] | None
    pollIntervalSeconds: int | None
    minRequestIntervalSeconds: int | None = None
    maxConcurrency: int


class Resource(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    sourceId: str | None
    publisher: str
    status: Literal["allowed", "conditional", "link_only", "quarantined", "blocked"]
    certainty: Literal["A", "B", "C", "D"]
    policy: Policy
    conditions: list[str]
    allowedFields: list[str]
    attribution: str | None
    access: Access
    retentionDays: int | None
    licenseId: str | None = None


@dataclass(frozen=True)
class Decision:
    ok: bool
    level: Level
    reason: str
    conditions: tuple[str, ...] = ()


class PoliticaRefuzata(RuntimeError):
    """Acțiunea nu este permisă de politica resursei."""


def _deny(reason: str) -> Decision:
    return Decision(False, "denied", reason)


def authorize(
    r: Resource,
    action: Action,
    *,
    fields: list[str] | None = None,
    commercial_context: bool = False,
    automated: bool = True,
) -> Decision:
    if r.status == "blocked":
        return _deny(f"{r.id}: resursă blocată")
    if r.status == "quarantined":
        return _deny(f"{r.id}: resursă în carantină, neaprobată")
    if r.status == "link_only" and action != "display":
        return _deny(f"{r.id}: doar legătură, fără {action}")
    level = getattr(r.policy, action)
    if level == "denied":
        return _deny(f"{r.id}: {action} refuzat")
    if level == "unknown":
        return _deny(f"{r.id}: {action} neconfirmat (unknown nu este permisiune)")
    if action == "acquire" and automated and r.policy.automatedAccess in ("denied", "unknown"):
        return _deny(f"{r.id}: accesul automat nu e permis")
    if commercial_context and r.policy.commercialUse in ("denied", "unknown"):
        return _deny(f"{r.id}: uz comercial neconfirmat")
    if fields is not None and r.allowedFields:
        extra = [f for f in fields if f not in r.allowedFields]
        if extra:
            return _deny(f"{r.id}: câmpuri neautorizate: {', '.join(extra)}")
    conditional = level == "conditional" or r.status == "conditional"
    return Decision(
        True,
        "conditional" if conditional else "allowed",
        f"{r.id}: {action} permis",
        tuple(r.conditions) if conditional else (),
    )


@cache
def load_resources(path: Path = POLITICI_PATH) -> tuple[Resource, ...]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return tuple(Resource.model_validate(x) for x in data["resources"])


def resource(resource_id: str) -> Resource | None:
    return next((r for r in load_resources() if r.id == resource_id), None)


def resources_of(source_id: str) -> list[Resource]:
    return [r for r in load_resources() if r.id == source_id or r.sourceId == source_id]


def authorize_source(source_id: str, action: Action, **kw) -> Decision:
    """Cea mai permisivă decizie dintre resursele sursei; fără politică, refuz."""
    own = resources_of(source_id)
    if not own:
        return _deny(f"{source_id}: nu are politică; refuz implicit")
    decisions = [authorize(r, action, **kw) for r in own]
    return next(
        (d for d in decisions if d.level == "allowed"),
        next((d for d in decisions if d.level == "conditional"), decisions[0]),
    )


def authorize_resource(resource_id: str, action: Action, **kw) -> Decision:
    r = resource(resource_id)
    if r is None:
        return _deny(f"{resource_id}: nu are politică; refuz implicit")
    return authorize(r, action, **kw)


def require(resource_id: str, action: Action, **kw) -> Decision:
    """Ca `authorize_resource`, dar ridică `PoliticaRefuzata` la refuz."""
    d = authorize_resource(resource_id, action, **kw)
    if not d.ok:
        raise PoliticaRefuzata(d.reason)
    return d


def min_interval(resource_id: str) -> float:
    r = resource(resource_id)
    return float(r.access.minRequestIntervalSeconds or 0) if r else 0.0
