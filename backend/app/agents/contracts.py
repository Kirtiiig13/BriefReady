"""Typed handoff between the analysis pipeline and future scenario agents."""

from typing import Literal, Protocol
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Result(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Source(Result):
    project_id: UUID
    version: int
    original_request: str
    context: str = ""


class Evidence(Result):
    version: int
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    quote: str = Field(min_length=1)


class Candidate(Result):
    text: str
    evidence: tuple[Evidence, ...] = ()


class Finding(Candidate):
    category: Literal["confirmed", "unclear", "missing", "suggested"]
    kind: str = "functional"
    warning: str | None = None


class Question(Result):
    text: str
    priority: Literal["high", "medium", "low"]
    relates_to: tuple[int, ...]
    category: str = "features"


class Scenario(Result):
    trigger: str
    possible_impact: str
    question: str


class Perspectives(Result):
    client_hypothesis: str
    freelancer_hypothesis: str
    question: str


class Dependency(Result):
    source: str
    target: str
    possible_impact: str


class Brief(Result):
    proposed_scope: tuple[str, ...]
    open_questions: tuple[str, ...]
    deliverables: tuple[str, ...]


class Readiness(Result):
    score: int = Field(ge=0, le=100)
    reasons: tuple[str, ...]


Findings = tuple[Finding, ...]


class RequirementExtractor(Protocol):
    async def extract(self, source: Source) -> tuple[Candidate, ...]: ...


class ClassificationAgent(Protocol):
    async def classify(self, source: Source, items: tuple[Candidate, ...]) -> Findings: ...


class EvidenceValidator(Protocol):
    def validate(self, source: Source, findings: Findings) -> Findings: ...


class ClarificationAgent(Protocol):
    async def ask(self, items: Findings) -> tuple[Question, ...]: ...


class ProjectTimeMachine(Protocol):
    async def anticipate(self, items: Findings) -> tuple[Scenario, ...]: ...


class DualPerspectiveAgent(Protocol):
    async def compare(self, items: Findings) -> tuple[Perspectives, ...]: ...


class RippleEffectEngine(Protocol):
    async def dependencies(self, items: Findings) -> tuple[Dependency, ...]: ...


class BriefGenerator(Protocol):
    """Consumes resolved, evidence-linked projections, including confirmation and conflicts."""

    def draft_sections(
        self, title: str, findings: list[dict], questions: list[dict]
    ) -> dict[str, str]: ...


class ReadinessEvaluator(Protocol):
    async def evaluate(self, brief: Brief) -> Readiness: ...
