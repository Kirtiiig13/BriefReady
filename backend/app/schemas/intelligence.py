"""Provider envelopes, validated storage projections and browser contracts."""

import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.schemas.analysis import Change, QuestionOut, RequirementOut

DEFAULT_STAGES = [
    "Discovery",
    "Planning",
    "Design",
    "Development",
    "Integration",
    "Testing",
    "Delivery",
    "Support",
]
Kind = Literal["time", "dual", "graph", "simulation"]
Severity = Literal["critical", "high", "medium", "low"]
Impact = Literal["minimal", "low", "moderate", "high", "uncertain"]
Relation = Literal[
    "requires",
    "depends on",
    "affects",
    "enables",
    "conflicts with",
    "requires testing",
    "requires security review",
]
ChangeKind = Literal["add", "remove", "modify", "constraint", "deadline", "integration"]


def clean(s):
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\u202a-\u202e\u2066-\u2069]", s):
        raise ValueError("Unsupported control character")
    return s


def text(n):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=n),
        AfterValidator(clean),
    ]


Short = text(110)
Line = text(600)
Prompt = text(400)
Index = Annotated[int, Field(ge=0, lt=144)]


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Risk(Schema):
    name: Short
    description: Line
    stage: Index
    requirements: list[Index] = Field(min_length=1, max_length=8)
    # Kept for historical studies and typed provider adapters. Hosted models
    # do not generate interview links. The server derives them from requirements.
    questions: list[Index] = Field(default_factory=list, max_length=8)
    trigger: Line
    consequence: Line
    severity: Severity
    likelihood: Literal["likely", "possible", "uncertain"]
    rationale: Line
    prevention: Line
    question: Prompt


class Risks(Schema):
    risks: list[Risk] = Field(max_length=12)


class Gap(Schema):
    requirement: Index
    client: Line
    freelancer: Line
    difference: Line
    severity: Severity
    consequence: Line
    question: Prompt
    resolution: Line


class Gaps(Schema):
    gaps: list[Gap] = Field(max_length=12)


class Addition(Schema):
    label: Short
    kind: Literal[
        "functional",
        "non-functional",
        "technical",
        "integration",
        "deliverable",
        "testing",
        "security",
        "constraint",
    ]
    reason: Line


class Dependency(Schema):
    source: Index
    target: Index
    relation: Relation
    explanation: Line


class Dependencies(Schema):
    extra: list[Addition] = Field(max_length=16)
    edges: list[Dependency] = Field(max_length=96)


class Explanation(Schema):
    impact: Impact
    scope: Line
    workload: Line
    testing: Line
    security: Line
    budget: Line
    timeline: Line
    new_dependencies: list[Short] = Field(max_length=8)
    obsolete: list[Short] = Field(max_length=8)
    questions: list[Prompt] = Field(max_length=6)


Metric = Annotated[float, Field(ge=0, le=1000000)]


class Task(Schema):
    node: text(48)
    low: Metric
    high: Metric

    @model_validator(mode="after")
    def valid_range(self):
        if self.high < self.low:
            raise ValueError("Maximum effort must be at least the minimum")
        return self


class Estimate(Schema):
    hours: Metric | None = None
    rate: Metric | None = None
    currency: Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")] = "INR"
    capacity: Annotated[float, Field(ge=0.01, le=24)] | None = None
    tasks: list[Task] = Field(default_factory=list, max_length=32)

    @model_validator(mode="after")
    def distinct(self):
        if len({x.node for x in self.tasks}) != len(self.tasks):
            raise ValueError("One effort range per affected task")
        if self.tasks and self.hours is not None:
            raise ValueError("Use total hours or task ranges separately")
        return self


class Simulation(Schema):
    graph_id: text(36)
    graph_revision: int = Field(ge=1)
    target: text(48)
    change: ChangeKind
    description: text(2000)
    include_suggested: bool = True
    estimate: Estimate = Field(default_factory=Estimate)


class Launch(Change):
    consent: Literal[True]
    kind: Literal["time", "dual", "graph", "simulation", "all"]
    regenerate: bool = False
    stages: list[text(38)] = Field(
        default_factory=lambda: DEFAULT_STAGES.copy(), min_length=2, max_length=12
    )
    simulation: Simulation | None = None

    @model_validator(mode="after")
    def check_input(self):
        if (self.kind == "simulation") != (self.simulation is not None):
            raise ValueError("Supply a simulation only for change analysis")
        if len(set(s.casefold() for s in self.stages)) != len(self.stages):
            raise ValueError("Use distinct stages")
        return self


class ChangeStudy(Change):
    revision: int = Field(ge=1)


class Act(ChangeStudy):
    subject: text(64)
    action: Literal[
        "acknowledged",
        "mitigated",
        "open",
        "proposed",
        "rejected",
        "agreed",
        "confirm",
        "reject",
        "edit",
        "restore",
    ]
    note: Annotated[
        str, StringConstraints(strip_whitespace=True, max_length=2000), AfterValidator(clean)
    ] = ""
    relation: Relation | None = None
    reverse: bool = False
    confirmation: bool = False


class AskFrom(ChangeStudy):
    subject: text(64)


class Apply(ChangeStudy):
    confirm: Literal[True]
    request: text(50000)


class Item(Schema):
    label: text(1200)
    done: bool


class ListState(Schema):
    revision: int = Field(ge=0)
    items: list[Item] = Field(max_length=120)


class ListChange(ListState):
    sequence: int = Field(ge=1)


class History(BaseModel):
    stages: list[str] | None = None
    id: UUID
    kind: Kind
    status: Literal[
        "queued",
        "reading",
        "analysing",
        "validating",
        "saving",
        "completed",
        "cancelled",
        "failed",
        "outdated",
        "discarded",
    ]
    answer_version: int
    revision: int
    created_at: datetime
    model: str
    provider: str
    error: str | None
    saved: bool
    stale: bool
    counts: dict[str, int]
    highest: Severity | None
    label: str


class Trace(Schema):
    id: str
    label: str
    kind: str
    category: str
    provenance: Literal["analysis", "ai"]
    reason: str
    deliverable: bool = False


class Edge(Schema):
    id: str
    source: str
    target: str
    relation: Relation
    explanation: Line
    provenance: Literal["ai", "reviewer"]
    status: Literal["suggested", "confirmed", "rejected"]
    requirements: list[str]


class RiskResult(Risk):
    id: str
    requirement_ids: list[str]
    question_ids: list[str]
    status: Literal["open", "acknowledged", "mitigated"]
    note: str


class GapResult(Gap):
    id: str
    requirement_ids: list[str]
    status: Literal["open", "proposed", "rejected", "agreed"]
    note: str


class ImpactReport(Schema):
    levels: dict[str, int]
    deliverables: list[str]
    paths: dict[str, str]
    new_links: list[str]
    obsolete_links: list[str]
    hours: list[str]
    cost: list[str]
    days: list[str]
    currency: str


class ResultSet(Schema):
    risks: list[RiskResult] = Field(default_factory=list)
    gaps: list[GapResult] = Field(default_factory=list)
    nodes: list[Trace] = Field(default_factory=list)
    edges: list[Edge] = Field(default_factory=list)
    report: ImpactReport | None = None
    explanation: Explanation | None = None


class Ledger(BaseModel):
    subject: str
    action: str
    note: str
    details: dict
    created_at: datetime


class IntelligenceInput(BaseModel):
    """Typed Phase 2 projection used by every intelligence role before inference."""

    facts: list[RequirementOut] = Field(min_length=1, max_length=112)
    questions: list[QuestionOut]
    pending: str


class StudyOut(History):
    options: dict
    result: ResultSet
    facts: list[RequirementOut]
    questions: list[QuestionOut]
    links: dict[str, str]
    events: list[Ledger]


class Added(BaseModel):
    question_id: UUID
    reused: bool
