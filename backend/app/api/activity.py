"""A bounded dashboard projection. Saved scores are snapshots, never live assessments."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import and_, func, select

from app.models.analysis import AnalysisRun as Run
from app.models.intelligence import Study
from app.models.project import Project
from app.models.scope import Approval, ChangeRequest, ScopeVersion
from app.scope.changes import NEXT
from app.services.workspaces import DB, Owner

router = APIRouter(tags=["Workspace"])


class Activity(BaseModel):
    description: str
    analysis: UUID | None
    state: str
    score: int | None = None
    assessed: datetime | None = None
    blockers: int | None = None
    scope: int | None = None
    approved: int | None = None
    approvals: int = 0
    pending: int = 0


@router.get("/workspace-activity")
def activity(owner: Owner, db: DB) -> dict[UUID, Activity]:
    """Read summaries with a fixed number of owner-filtered queries. Never start jobs."""
    rank = func.row_number().over(
        partition_by=Run.project_id, order_by=(Run.created_at.desc(), Run.id.desc())
    )
    latest = (
        select(Run.project_id, Run.id, Run.status, Run.project_version, rank.label("position"))
        .where(Run.workspace_id == owner.id)
        .subquery()
    )
    data = {}
    live = {}
    for pid, version, description, rid, status, revision in db.execute(
        select(
            Project.id,
            Project.version,
            func.substr(Project.description, 1, 118),
            latest.c.id,
            latest.c.status,
            latest.c.project_version,
        )
        .outerjoin(latest, and_(latest.c.project_id == Project.id, latest.c.position == 1))
        .where(Project.workspace_id == owner.id)
    ):
        data[pid] = Activity(
            description=description,
            analysis=rid,
            state=("outdated" if rid and revision != version else status or "draft"),
        )
        if rid and version == revision:
            live[rid] = data[pid]
    if not data:
        return {}
    approved = func.count(Approval.id)
    for pid, number, count in db.execute(
        select(Project.id, ScopeVersion.number, approved)
        .join(ScopeVersion, ScopeVersion.project_id == Project.id)
        .outerjoin(Approval, Approval.version_id == ScopeVersion.id)
        .where(Project.workspace_id == owner.id)
        .group_by(Project.id, ScopeVersion.number)
        .order_by(ScopeVersion.number.desc())
    ):
        item = data.get(pid)
        if item is None:
            continue
        if item.scope is None:
            item.scope, item.approvals = number, count
        if count == 2 and item.approved is None:
            item.approved = number
    if live:
        rank = func.row_number().over(
            partition_by=Study.run_id, order_by=(Study.created_at.desc(), Study.id.desc())
        )
        scores = (
            select(Study.run_id, Study.result, Study.created_at, rank.label("position"))
            .join(Run, Run.id == Study.run_id)
            .where(
                Run.workspace_id == owner.id, Study.kind == "readiness", Study.status == "completed"
            )
            .subquery()
        )
        for rid, result, stamp in db.execute(
            select(scores.c.run_id, scores.c.result, scores.c.created_at).where(
                scores.c.position == 1
            )
        ):
            if rid in live:
                item = live[rid]
                item.score, item.blockers = result["score"], result["blockers"]
                item.assessed = stamp if stamp.tzinfo else stamp.replace(tzinfo=timezone.utc)
        for rid, count in db.execute(
            select(ChangeRequest.run_id, func.count(ChangeRequest.id))
            .join(Run, Run.id == ChangeRequest.run_id)
            .where(Run.workspace_id == owner.id, ChangeRequest.status.in_(list(NEXT)))
            .group_by(ChangeRequest.run_id)
        ):
            if rid in live:
                live[rid].pending = count
    return data
