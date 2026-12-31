from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.services.documents import SECTIONS


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Start(Payload):
    project_version: int = Field(ge=1)
    consent: Literal[True]


class Change(Payload):
    sequence: int = Field(ge=1)


class Followup(Change):
    consent: Literal[True]


def validate_text(text):
    if not text.strip() or "\x00" in text:
        raise ValueError("Enter non-empty text without null characters")
    return text


class Respond(Change):
    state: Literal["answered", "later", "skipped"]
    text: str = Field(default="", max_length=2000)
    client_confirmed: bool = False
    reviewed: bool = False

    @model_validator(mode="after")
    def coherent(self):
        if self.state == "answered":
            validate_text(self.text)
        elif self.text or self.client_confirmed or self.reviewed:
            raise ValueError("Provide an answer before confirming")
        return self


class EditBrief(Change):
    sections: dict[str, str]

    @field_validator("sections")
    @classmethod
    def validate_sections(cls, data):
        if not data or set(data) - set(SECTIONS):
            raise ValueError("Unknown or empty brief section")
        for text in data.values():
            validate_text(text)
            if len(text) > 12000:
                raise ValueError("Section exceeds 12,000 characters")
        return data


class Summary(BaseModel):
    id: UUID
    project_id: UUID
    project_version: int
    status: Literal[
        "queued",
        "reading",
        "extracting",
        "classifying",
        "validating",
        "questions",
        "brief",
        "completed",
        "failed",
        "cancelled",
        "outdated",
    ]
    error: str | None
    created_at: datetime
    updated_at: datetime
    sequence: int
    provider: str
    model: str
    outdated: bool


class Reference(BaseModel):
    quote: str
    start: int
    end: int
    source_type: Literal["request", "answer"]
    source_version: int
    answer_id: UUID | None
    requirement_id: UUID
    client_confirmed: bool


class RequirementOut(BaseModel):
    id: UUID
    category: Literal["confirmed", "unclear", "missing", "suggested"]
    original_kind: str
    roles: list[str]
    initial_category: str
    kind: str
    text: str
    initial_text: str
    warning: str | None
    evidence: list[Reference]


class AnswerOut(BaseModel):
    id: UUID
    text: str
    version: int
    client_confirmed: bool
    reviewed: bool


class QuestionSource(BaseModel):
    origin: str
    study_id: UUID
    subject: str
    requirement_ids: list[UUID]
    created: bool


class QuestionOut(BaseModel):
    sources: list[QuestionSource] = Field(default_factory=list)
    id: UUID
    requirement_id: UUID
    parent_id: UUID | None
    category: str
    text: str
    priority: str
    state: str
    answer: AnswerOut | None
    previous_text: str | None
    conflict: str | None
    settled: bool
    followup_note: str | None
    reviewed_version: int | None


class RevisionOut(BaseModel):
    version: int
    origin: str
    edited: list[str]
    sections: dict[str, str]
    created_at: datetime


class SourceLink(BaseModel):
    requirement_id: UUID
    question_id: UUID | None


class BriefOut(BaseModel):
    sources: dict[str, list[SourceLink]]
    revision: int
    needs_update: bool
    revisions: list[RevisionOut]


class Result(Summary):
    original_request: str
    findings: list[RequirementOut]
    questions: list[QuestionOut]
    brief: BriefOut | None
