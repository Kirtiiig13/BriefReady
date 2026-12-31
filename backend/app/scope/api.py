"""Project-scoped private routes. Anonymous clients only reach the separate review API."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks
from sqlalchemy import select, update

from app.api.analysis import RUN, Pair, writable
from app.models.intelligence import PromptLink, Study
from app.models.project import utcnow
from app.models.scope import Approval, ChangeRequest, PlanItem, ReviewLink, ScopeEvent
from app.schemas import scope as S
from app.scope import changes, jobs, review
from app.scope import core as C
from app.scope import readiness as R
from app.scope import versions as V
from app.services.records import stamp
from app.services.studies import PENDING, capture, expire, outdated
from app.services.workspaces import DB, Owner

router = APIRouter(prefix=RUN + "/scope", tags=["Scope controls"])


def guard(db, pair, b):
    C.serialize(db, *pair)
    return writable(pair, b)


def done(db, row, status=None, q=None):
    db.commit()
    return dict(id=row.id, status=status or row.status, question_id=q)


@router.get("", response_model=S.Dashboard)
def board(db: DB, pair: Pair):
    p, r = pair
    raw = capture(db, r)
    vlist = db.scalars(C.timeline(p)).all()
    versions = []
    events = [
        dict(
            action=e.action,
            actor=e.actor,
            note=e.note,
            created_at=stamp(e.created_at),
            version=str(e.version_id or ""),
            change=str(e.change_id or ""),
            details=e.details,
        )
        for e in db.scalars(
            select(ScopeEvent)
            .where((ScopeEvent.run_id == r.id) | (ScopeEvent.version_id.in_([v.id for v in vlist])))
            .order_by(ScopeEvent.created_at.desc())
        )
    ]
    for i, v in enumerate(vlist):
        rows = V.approvals(db, v)
        valid = i == 0 and V.active(db, p, r, v)
        locked = len(rows) == 2
        status = (
            "Mutually approved"
            if locked
            else "Superseded"
            if not valid
            else "Changes requested"
            if V.requested(db, v)
            else "Awaiting client review"
            if rows
            else "Awaiting freelancer approval"
        )
        links = [
            dict(
                id=link.id,
                expires_at=stamp(link.expires_at),
                state=link.state
                if link.state != "active"
                else "expired"
                if stamp(link.expires_at) <= utcnow()
                else "active"
                if valid
                else "superseded",
            )
            for link in db.scalars(
                select(ReviewLink)
                .where(ReviewLink.version_id == v.id)
                .order_by(ReviewLink.created_at.desc())
            )
        ]
        versions.append(
            dict(
                id=v.id,
                number=v.number,
                actor=v.actor,
                origin=v.origin,
                reason=v.reason,
                created_at=stamp(v.created_at),
                current=valid,
                status=status,
                locked=locked,
                approvals=[V.approval_data(a) for a in rows],
                links=links,
                events=[e for e in events if e["version"] == str(v.id)],
                shared=v.shared,
                snapshot=v.snapshot,
                parent=v.parent,
            )
        )
    entries = db.scalars(
        select(Study)
        .where(Study.run_id == r.id, Study.kind.in_(S.KINDS))
        .order_by(Study.created_at.desc())
    ).all()
    old = next((x for x in entries if x.kind == "readiness"), None)
    readiness = R.assess(db, p, r, raw, old.options if old else {})
    history = []
    runs = []
    for s in entries:
        expire(db, s)
        common = dict(id=s.id, created_at=stamp(s.created_at))
        if s.kind == "readiness":
            history.append(
                dict(**common, **s.result, stale=readiness["signature"] != s.result["signature"])
            )
        else:
            links = {
                link.subject: str(link.question_id)
                for link in db.scalars(select(PromptLink).where(PromptLink.study_id == s.id))
            }
            runs.append(
                dict(
                    **common,
                    kind=s.kind,
                    status=s.status,
                    revision=s.revision,
                    provider=s.provider,
                    model=s.model,
                    options=s.options,
                    result=s.result,
                    error=s.error,
                    stale=outdated(db, p, r, s),
                    links=links,
                )
            )
    requests = [
        dict(
            id=c.id,
            status=c.status,
            revision=c.revision,
            version_id=c.version_id,
            created_at=stamp(c.created_at),
            data=c.data,
            simulation_id=c.simulation_id,
            result_id=c.result_id,
            subject=c.subject,
            next=changes.NEXT.get(c.status, []),
        )
        for c in db.scalars(
            select(ChangeRequest)
            .where(ChangeRequest.run_id == r.id)
            .order_by(ChangeRequest.created_at.desc())
        )
    ]
    t = jobs.time_study(db, r)
    return dict(
        versions=versions,
        events=events,
        jobs=runs,
        items=C.project_items(db, r),
        changes=requests,
        assessments=history,
        readiness=readiness,
        preview=C.present(db, r, C.latest(db, r)),
        facts=raw["facts"],
        risks=t.result["risks"] if t else [],
        baseline=next((str(v["id"]) for v in versions if v["locked"]), ""),
    )


@router.post("/assess", response_model=S.Ack)
def assess(body: S.Assess, db: DB, pair: Pair):
    r = guard(db, pair, body)
    inputs = capture(db, r)
    result = R.assess(db, *pair, inputs, body.exclusions)
    s = Study(
        run_id=r.id,
        kind="readiness",
        provider="local",
        model="coverage-v1",
        status="completed",
        options=body.exclusions,
        result=result,
        inputs=inputs,
        answer_version=r.answer_version,
    )
    db.add(s)
    return done(db, s)


@router.post("/jobs", response_model=S.Ack, status_code=202)
def analyse(body: S.Job, db: DB, pair: Pair, owner: Owner, tasks: BackgroundTasks):
    guard(db, pair, body)
    return done(db, jobs.prepare(db, *pair, body, owner, tasks))


@router.post("/jobs/{id}/cancel", response_model=S.Ack)
def cancel(id: UUID, body: S.Change, db: DB, pair: Pair):
    s = jobs.job(db, guard(db, pair, body), id)
    db.execute(
        update(Study)
        .where(Study.id == s.id, Study.status.in_(PENDING))
        .values(
            slot=None,
            status="cancelled",
            revision=Study.revision + 1,
            error="Cancelled. Requests already sent may use credits.",
        )
    )
    db.refresh(s)
    return done(db, s)


@router.patch("/jobs/{id}/review", response_model=S.Ack)
def review_finding(id: UUID, body: S.FindingAction, db: DB, pair: Pair):
    s = jobs.job(db, guard(db, pair, body), id)
    q = jobs.decide(db, *pair, s, body)
    return done(db, s, body.action, q)


@router.post("/items", response_model=S.Ack)
@router.patch("/items/{id}", response_model=S.Ack)
def plan_item(body: S.SaveItem, db: DB, pair: Pair, id: UUID | None = None):
    r = guard(db, pair, body)
    item = None
    if id:
        item = db.get(PlanItem, id)
        C.check(item and item.run_id == r.id, "Planning item not found", 404)
        C.check(item.revision == body.revision and item.kind == body.data.kind)
    f = next(
        (
            f
            for f in capture(db, r)["facts"]
            if f["id"] == body.data.requirement and f["category"] != "suggested"
        ),
        None,
    )
    C.check(
        f and (body.data.kind == "owners" or R.eligible(f)), "Select a relevant requirement", 422
    )
    C.check(body.confirm or body.data.status not in C.AGREED, "Explicit agreement required", 422)
    item = C.write_item(db, r, body.data.model_dump(), item)
    return done(db, item, body.data.status)


@router.post("/versions", response_model=S.Ack)
def save_version(body: S.Freeze, pair: Pair, db: DB):
    guard(db, pair, body)
    return done(db, V.freeze(db, *pair, body), "draft")


@router.get("/compare", response_model=S.Comparison)
def compare(left: UUID, right: UUID, pair: Pair, db: DB):
    return V.compare(db, pair[0], left, right)


@router.post("/versions/{id}/restore", response_model=S.Ack)
def restore(id: UUID, body: S.Confirm, pair: Pair, db: DB):
    guard(db, pair, body)
    v = C.version(db, pair[0], id)
    return done(db, V.draft(db, *pair, v, body.actor, f"Restored v{v.number}"), "draft")


@router.post("/versions/{id}/approve", response_model=S.Ack)
def approve(id: UUID, body: S.Confirm, pair: Pair, db: DB):
    r = guard(db, pair, body)
    v = C.version(db, pair[0], id)
    C.check(V.active(db, *pair, v) and not V.requested(db, v))
    if not V.approvals(db, v):
        db.add(Approval(version_id=v.id, role="Freelancer", actor=body.actor, feedback=""))
        C.event(db, r, "Freelancer approved", body.actor, v=v)
    return done(db, v, "approved")


@router.post("/versions/{id}/links", response_model=S.LinkOut)
def issue(id: UUID, body: S.Issue, pair: Pair, db: DB):
    guard(db, pair, body)
    return review.issue(db, *pair, C.version(db, pair[0], id), body)


@router.post("/links/{id}/revoke", response_model=S.Ack)
def revoke(id: UUID, body: S.Change, pair: Pair, db: DB):
    r = guard(db, pair, body)
    link = db.get(ReviewLink, id)
    C.check(link, "Link not found", 404)
    v = C.version(db, pair[0], link.version_id)
    if link.state == "active":
        link.state = "revoked"
        C.event(db, r, "link revoked", v=v)
    return done(db, link, link.state)


@router.get("/versions/{id}/export")
def export(id: UUID, pair: Pair, db: DB, format: Literal["md", "pdf"] = "pdf"):
    return review.export(db, C.version(db, pair[0], id), format)


@router.post("/changes", response_model=S.Ack)
def create_change(body: S.CreateChange, pair: Pair, db: DB):
    guard(db, pair, body)
    return done(db, changes.create(db, *pair, body))


@router.patch("/changes/{id}", response_model=S.Ack)
def update_change(id: UUID, body: S.Transition, pair: Pair, db: DB):
    c = db.get(ChangeRequest, id)
    C.check(c and c.run_id == pair[1].id, "Change not found", 404)
    if c.status == "applied" and body.status == "applied":
        return done(db, c)
    guard(db, pair, body)
    return done(db, changes.transition(db, *pair, c, body))
