"""Phase 4. Scope payloads are insert-only. Decisions and links are separate."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base
from app.models.analysis import Child, Record


class PlanItem(Child, Base):
    __tablename__ = "planning_items"
    __table_args__ = (UniqueConstraint("run_id", "identity", name="uq_plan_identity"),)
    kind: Mapped[str] = mapped_column(String(18))
    requirement_id: Mapped[UUID] = mapped_column(
        ForeignKey("requirements.id", ondelete="CASCADE"), index=True
    )
    source: Mapped[UUID | None] = mapped_column(
        ForeignKey("intelligence_runs.id", ondelete="SET NULL")
    )
    identity: Mapped[str] = mapped_column(String(64))
    details: Mapped[dict] = mapped_column(JSON)
    revision: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": revision}


class ScopeVersion(Child, Base):
    __tablename__ = "scope_versions"
    __table_args__ = (UniqueConstraint("project_id", "number", name="uq_scope_number"),)
    project_id: Mapped[UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    revision_id: Mapped[UUID] = mapped_column(ForeignKey("brief_revisions.id", ondelete="CASCADE"))
    number: Mapped[int]
    actor: Mapped[str] = mapped_column(String(100))
    reason: Mapped[str] = mapped_column(Text)
    origin: Mapped[str] = mapped_column(String(24))
    parent: Mapped[UUID | None] = mapped_column(
        ForeignKey("scope_versions.id", ondelete="SET NULL")
    )
    anchor: Mapped[str] = mapped_column(String(64))
    snapshot: Mapped[dict] = mapped_column(JSON)
    shared: Mapped[dict] = mapped_column(JSON)


class ReviewLink(Record, Base):
    __tablename__ = "scope_links"
    version_id: Mapped[UUID] = mapped_column(
        ForeignKey("scope_versions.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    state: Mapped[str] = mapped_column(String(16), default="active")
    revision: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": revision}


class Approval(Record, Base):
    __tablename__ = "scope_approvals"
    __table_args__ = (UniqueConstraint("version_id", "role", name="uq_approval_role"),)
    version_id: Mapped[UUID] = mapped_column(ForeignKey("scope_versions.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(String(16))
    actor: Mapped[str] = mapped_column(String(100))
    feedback: Mapped[str] = mapped_column(Text)
    link_id: Mapped[UUID | None] = mapped_column(ForeignKey("scope_links.id", ondelete="SET NULL"))


class ChangeRequest(Child, Base):
    __tablename__ = "scope_changes"
    __table_args__ = (UniqueConstraint("study_id", "subject", name="uq_shield_change"),)
    version_id: Mapped[UUID] = mapped_column(ForeignKey("scope_versions.id", ondelete="CASCADE"))
    study_id: Mapped[UUID] = mapped_column(ForeignKey("intelligence_runs.id", ondelete="CASCADE"))
    subject: Mapped[str] = mapped_column(String(50))
    status: Mapped[str] = mapped_column(String(32))
    data: Mapped[dict] = mapped_column(JSON)
    simulation_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("intelligence_runs.id", ondelete="SET NULL")
    )
    result_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("scope_versions.id", ondelete="SET NULL")
    )
    revision: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": revision}


class ScopeEvent(Child, Base):
    __tablename__ = "scope_events"
    __table_args__ = (Index("ix_scope_events_version", "version_id", "created_at"),)
    version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("scope_versions.id", ondelete="CASCADE")
    )
    change_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("scope_changes.id", ondelete="CASCADE"), index=True
    )
    action: Mapped[str] = mapped_column(String(36))
    actor: Mapped[str] = mapped_column(String(100))
    note: Mapped[str] = mapped_column(Text)
    details: Mapped[dict] = mapped_column(JSON)
