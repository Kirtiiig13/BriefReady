"""Versioned intelligence attached to an owned Phase 2 analysis.

Bounded, validated result documents retain the precise inputs of historical runs.
Human actions are append-only and never overwrite those snapshots.
"""

from datetime import datetime
from uuid import UUID

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base
from app.models.analysis import Child, Record
from app.models.project import utcnow


class Study(Child, Base):
    __tablename__ = "intelligence_runs"
    __table_args__ = (
        UniqueConstraint("run_id", "slot", name="uq_intelligence_active"),
        Index("ix_study_history", "run_id", "kind", "created_at"),
    )
    kind: Mapped[str] = mapped_column(String(16))
    slot: Mapped[str | None] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(20))
    answer_version: Mapped[int]
    provider: Mapped[str] = mapped_column(String(40))
    model: Mapped[str] = mapped_column(String(180))
    options: Mapped[dict] = mapped_column(JSON)
    inputs: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    error: Mapped[str | None] = mapped_column(String(300))
    saved: Mapped[bool] = mapped_column(default=True)
    revision: Mapped[int] = mapped_column(default=1)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
    __mapper_args__ = {"version_id_col": revision}


class Decision(Record, Base):
    __tablename__ = "intelligence_decisions"
    study_id: Mapped[UUID] = mapped_column(
        ForeignKey("intelligence_runs.id", ondelete="CASCADE"), index=True
    )
    subject: Mapped[str] = mapped_column(String(60))
    action: Mapped[str] = mapped_column(String(24))
    note: Mapped[str] = mapped_column(Text)
    details: Mapped[dict] = mapped_column(JSON, default=dict)


class PromptLink(Record, Base):
    __tablename__ = "intelligence_questions"
    __table_args__ = (UniqueConstraint("study_id", "subject", name="uq_innovation_prompt"),)
    study_id: Mapped[UUID] = mapped_column(ForeignKey("intelligence_runs.id", ondelete="CASCADE"))
    subject: Mapped[str] = mapped_column(String(60))
    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("clarification_questions.id", ondelete="CASCADE"), index=True
    )
    origin: Mapped[str] = mapped_column(String(16))
    requirement_ids: Mapped[list] = mapped_column(JSON)
    created_question: Mapped[bool]


class Checklist(Child, Base):
    __tablename__ = "delivery_checklists"
    __table_args__ = (UniqueConstraint("run_id", name="uq_delivery_analysis"),)
    items: Mapped[list] = mapped_column(JSON)
    revision: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": revision}
