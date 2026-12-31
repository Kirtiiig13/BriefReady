"""Validated inputs, model envelopes and response projections."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field, SecretStr, StringConstraints, model_validator

from app.schemas.analysis import Change
from app.schemas.intelligence import Index, Line, Prompt, Schema, Severity, Short, clean, text


def optional(n):
    return Annotated[
        str, StringConstraints(max_length=n, strip_whitespace=True), AfterValidator(clean)
    ]


def uuid_text(v):
    if v:
        return str(UUID(v))
    return v


Key = Annotated[str, AfterValidator(uuid_text)]
Note = optional(1200)
Priority = Literal["high", "medium", "low"]
OwnerType = Literal["Client", "Freelancer", "Shared", "Third party", "Unassigned"]
Tool = Literal["hidden", "stress", "owners", "criteria", "shield", "explain"]
KINDS = ("hidden", "stress", "owners", "criteria", "shield", "explain", "readiness")


class Idea(Schema):
    name: Short
    description: Line
    requirement: Index
    priority: Priority


class Hidden(Idea):
    relevance: Line
    category: Short
    owner: OwnerType
    consequence: Line
    question: Prompt


class Discovery(Schema):
    items: list[Hidden] = Field(max_length=12)


class Responsibility(Idea):
    owner: OwnerType
    resources: optional(500)
    dependencies: optional(500)


class Assignments(Schema):
    items: list[Responsibility] = Field(max_length=16)


class Criterion(Idea):
    given: Line
    when: Line
    then: Line


class Criteria(Schema):
    items: list[Criterion] = Field(max_length=20)


class Stress(Schema):
    name: Short
    category: Short
    condition: Line
    requirement: Index
    risk: int
    severity: Severity
    coverage: Literal[
        "addressed", "partially addressed", "not addressed", "uncertain", "not applicable"
    ]
    section: optional(90)
    quote: optional(600)
    weakness: Line
    consequence: Line
    question: Prompt
    mitigation: Line


class Scenarios(Schema):
    items: list[Stress] = Field(max_length=12)


class Delta(Schema):
    excerpt: Line
    baseline: int
    classification: Literal[
        "already in scope",
        "clarification",
        "potential new scope",
        "modification",
        "removal",
        "contradiction",
        "insufficient information",
    ]
    explanation: Line
    action: Line
    impact: Line
    question: Prompt


class Deltas(Schema):
    items: list[Delta] = Field(min_length=1, max_length=16)


class Explanation(Schema):
    explanation: Line
    recommendation: Line


class Job(Change):
    kind: Tool
    consent: Literal[True]
    regenerate: bool = False
    version_id: Key = ""
    request: optional(5000) = ""
    missing_only: bool = False


class ItemData(Schema):
    kind: Literal["owners", "criteria"]
    requirement: Key
    name: text(180)
    description: Note = ""
    priority: Priority = "medium"
    owner: OwnerType = "Unassigned"
    resources: Note = ""
    dependencies: Note = ""
    due: optional(10) = ""
    missing: bool = False
    essential: bool = True
    given: Note = ""
    when: Note = ""
    then: Note = ""
    deliverable: optional(400) = ""
    notes: Note = ""
    status: Short
    record: Note = ""

    @model_validator(mode="after")
    def rules(self):
        if self.due:
            date.fromisoformat(self.due)
        roles = self.kind == "owners"
        valid = (
            ("unassigned", "proposed", "agreed", "in progress", "completed", "blocked")
            if roles
            else ("suggested", "proposed", "reviewed", "agreed", "rejected")
        )
        if self.status not in valid or not self.requirement:
            raise ValueError("Select a valid status and requirement")
        if self.status in ("agreed", "in progress", "completed") and (
            not self.record or roles and self.owner == "Unassigned"
        ):
            raise ValueError("Record the agreement and owner first")
        if roles and self.status == "unassigned" and self.owner != "Unassigned":
            raise ValueError("Choose proposed or agreed for an assigned owner")
        if not roles and (self.given or self.when) and not (self.given and self.when and self.then):
            raise ValueError("Complete Given, When and Then, or use a single checklist outcome")
        if not roles and not self.then:
            raise ValueError("Describe the observable result")
        return self


class SaveItem(Change):
    data: ItemData
    revision: int = 0
    confirm: bool = False


class FindingAction(Change):
    revision: int
    subject: text(50)
    action: Literal[
        "proposed",
        "rejected",
        "reviewed",
        "mitigated",
        "open",
        "question",
        "graph",
        "relink",
        "assign",
    ]
    note: Note = ""
    requirement: Key = ""
    owner: OwnerType = "Unassigned"


class Assess(Change):
    exclusions: dict[Short, text(300)] = Field(default_factory=dict, max_length=5)


class Freeze(Change):
    actor: text(100)
    reason: Line
    parent: Key = ""
    omit: list[Short] = Field(default_factory=list, max_length=24)
    extras: dict[Short, optional(4000)] = Field(default_factory=dict, max_length=4)
    priorities: dict[Key, Priority] = Field(default_factory=dict, max_length=112)
    confirm: Literal[True]


class Confirm(Change):
    actor: text(100)
    confirm: Literal[True]


class Issue(Change):
    hours: int | None = Field(default=None, ge=1, le=168)


class Public(Schema):
    token: SecretStr = Field(min_length=40, max_length=64)


class Respond(Public):
    actor: text(100)
    decision: Literal["feedback", "changes", "accept"]
    feedback: optional(3000) = ""
    confirm: bool = False
    version_id: Key


class CreateChange(Change):
    study_id: Key
    subject: text(50)
    requested_by: text(100)
    reason: Line
    wording: text(2400)
    operation: Literal["add", "modify", "remove"]
    target: optional(100) = ""
    simulation_id: Key = ""
    delivery: Note = ""


class Transition(Change):
    status: Literal[
        "draft",
        "under review",
        "clarification required",
        "proposed",
        "accepted",
        "rejected",
        "superseded",
        "applied",
    ]
    revision: int
    note: Note = ""
    actor: text(100)
    confirm: bool = False
    simulation_id: Key | None = None


class PublicView(BaseModel):
    version_id: UUID
    number: int
    sections: dict[str, str]
    status: str
    expires_at: datetime
    message: str = ""


class LinkOut(BaseModel):
    id: UUID
    token: str
    expires_at: datetime


class Ack(BaseModel):
    id: UUID
    status: str
    question_id: UUID | None = None


class VersionInfo(BaseModel):
    id: UUID
    number: int
    reason: str
    actor: str
    origin: str
    created_at: datetime
    status: str
    current: bool
    locked: bool
    shared: dict[str, str]
    approvals: list[dict]
    links: list[dict]
    events: list[dict]
    snapshot: dict
    parent: UUID | None


class Comparison(BaseModel):
    changes: list[dict]
    left: int
    right: int


class Dashboard(BaseModel):
    versions: list[VersionInfo]
    jobs: list[dict]
    items: list[dict]
    changes: list[dict]
    assessments: list[dict]
    readiness: dict
    preview: dict[str, str]
    facts: list[dict]
    risks: list[dict]
    baseline: str
    events: list[dict]
