"""Project -> run is the ownership boundary for all immutable sources and later edits."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base
from app.models.project import utcnow


class Record:
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AnalysisRun(Record, Base):
    __tablename__ = "analysis_runs"
    __table_args__ = (
        UniqueConstraint("project_id", "slot", name="uq_current_run"),
        Index("ix_run_history", "workspace_id", "project_id", "created_at"),
    )
    project_id: Mapped[UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    workspace_id: Mapped[UUID] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"))
    project_version: Mapped[int]
    slot: Mapped[int | None]  # version reservation, released on failure or cancellation
    original_request: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(String(120))
    provider: Mapped[str] = mapped_column(String(40))
    model: Mapped[str] = mapped_column(String(180))
    status: Mapped[str] = mapped_column(String(32), default="queued")
    error: Mapped[str | None] = mapped_column(String(240))
    sequence: Mapped[int] = mapped_column(default=1)
    answer_version: Mapped[int] = mapped_column(default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
    __mapper_args__ = {"version_id_col": sequence}


class Child(Record):
    run_id: Mapped[UUID] = mapped_column(
        ForeignKey("analysis_runs.id", ondelete="CASCADE"), index=True
    )


class Requirement(Child, Base):
    __tablename__ = "requirements"
    position: Mapped[int]
    category: Mapped[str] = mapped_column(String(16))
    kind: Mapped[str] = mapped_column(String(32))
    text: Mapped[str] = mapped_column(Text)
    warning: Mapped[str | None] = mapped_column(Text)


class Inquiry(Child, Base):
    __tablename__ = "clarification_questions"
    requirement_id: Mapped[UUID] = mapped_column(ForeignKey("requirements.id", ondelete="CASCADE"))
    parent_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("clarification_questions.id", ondelete="CASCADE")
    )
    position: Mapped[int]
    text: Mapped[str] = mapped_column(Text)
    priority: Mapped[str] = mapped_column(String(10))
    category: Mapped[str] = mapped_column(String(30))
    state: Mapped[str] = mapped_column(String(12), default="open")
    conflict: Mapped[str | None] = mapped_column(Text)
    reviewed_version: Mapped[int | None]
    followup_note: Mapped[str | None] = mapped_column(Text)


class Answer(Child, Base):
    __tablename__ = "clarification_answers"
    __table_args__ = (UniqueConstraint("question_id", "version", name="uq_answer_version"),)
    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("clarification_questions.id", ondelete="CASCADE")
    )
    version: Mapped[int]
    text: Mapped[str] = mapped_column(Text)
    client_confirmed: Mapped[bool]
    reviewed: Mapped[bool] = mapped_column(default=False)


class Citation(Child, Base):
    __tablename__ = "evidence_references"
    requirement_id: Mapped[UUID] = mapped_column(ForeignKey("requirements.id", ondelete="CASCADE"))
    answer_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("clarification_answers.id", ondelete="CASCADE")
    )
    source_type: Mapped[str] = mapped_column(String(10))
    source_version: Mapped[int]
    start: Mapped[int]
    end: Mapped[int]
    quote: Mapped[str] = mapped_column(Text)


class Document(Child, Base):
    __tablename__ = "generated_briefs"
    __table_args__ = (UniqueConstraint("run_id", name="uq_document_run"),)
    revision: Mapped[int] = mapped_column(default=1)
    answer_version: Mapped[int]


class Revision(Record, Base):
    __tablename__ = "brief_revisions"
    __table_args__ = (UniqueConstraint("document_id", "version", name="uq_brief_version"),)
    document_id: Mapped[UUID] = mapped_column(ForeignKey("generated_briefs.id", ondelete="CASCADE"))
    version: Mapped[int]
    answer_version: Mapped[int]
    sections: Mapped[dict] = mapped_column(JSON)
    edited: Mapped[list] = mapped_column(JSON)
    origin: Mapped[str] = mapped_column(String(20))
