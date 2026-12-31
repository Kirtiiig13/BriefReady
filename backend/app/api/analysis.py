"""All run reads start with the existing anonymous workspace guard."""

import asyncio
import json
import re
from collections import defaultdict, deque
from threading import Lock
from time import monotonic
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.agents.contracts import Source
from app.agents.intake import REVIEW, Review, normalized
from app.agents.questions import clean_question, equivalent
from app.api.projects import owned
from app.core.capacity import ai_capacity
from app.core.config import settings
from app.models.analysis import AnalysisRun, Answer, Citation, Inquiry, Requirement
from app.models.project import Project, utcnow
from app.schemas.analysis import (
    BriefOut,
    Change,
    EditBrief,
    Followup,
    QuestionOut,
    RequirementOut,
    Respond,
    Result,
    Start,
    Summary,
)
from app.services import providers
from app.services.documents import get_doc, markdown, pdf, revisions, save_revision
from app.services.execution import TERMINAL, expiry, start_worker
from app.services.providers import AIError
from app.services.records import meta, regenerate, resolve, rows, snapshot
from app.services.workspaces import DB, Owner

router = APIRouter(tags=["Preflight"])
RUNS = "/projects/{project_id}/analyses"
RUN = RUNS + "/{analysis_id}"
rates = defaultdict(deque)
reviewing = set()
lock = Lock()


def limit(owner):
    now = monotonic()
    with lock:
        for key in [k for k, d in rates.items() if not d or d[-1] <= now - 60]:
            del rates[key]
        times = rates[owner.id]
        while times and times[0] <= now - 60:
            times.popleft()
        if len(times) >= settings.ai_requests_per_minute:
            raise HTTPException(
                429, "Too many AI requests. Wait a minute and retry.", headers={"Retry-After": "60"}
            )
        ai_capacity()
        times.append(now)


def scope(project_id: UUID, analysis_id: UUID, db: DB, owner: Owner):
    project = owned(project_id, owner, db)
    run = db.scalar(
        select(AnalysisRun).where(
            AnalysisRun.id == analysis_id,
            AnalysisRun.project_id == project.id,
            AnalysisRun.workspace_id == owner.id,
        )
    )
    if not run:
        raise HTTPException(404, "Analysis not found")
    expiry(db, run)
    return project, run


Pair = Annotated[tuple[Project, AnalysisRun], Depends(scope)]


def writable(pair, change: Change):
    p, run = pair
    if run.status != "completed" or p.version != run.project_version:
        raise HTTPException(409, "Run is incomplete or outdated. Analyse the saved request again.")
    if change.sequence != run.sequence:
        raise HTTPException(
            409, "Analysis changed in another tab. Reload to get its latest version."
        )
    return run


def commit(db, pair):
    project, run = pair
    run.updated_at = utcnow()
    db.flush()
    if db.scalar(select(Project.version).where(Project.id == project.id)) != run.project_version:
        db.rollback()
        raise HTTPException(409, "The project has changed. Reload before continuing.")
    db.commit()
    return snapshot(db, run, project)


@router.get("/ai/status")
def ai_status():
    return providers.status()


@router.post("/ai/check")
async def ai_check(owner: Owner, db: DB):
    limit(owner)
    db.commit()
    try:
        async with asyncio.timeout(
            35 if settings.app_env == "production" else settings.ai_run_timeout_seconds
        ):
            return await providers.ChatProvider().models()
    except TimeoutError:
        raise AIError("Model discovery timed out. Try again later.", 504) from None


@router.get(RUNS, response_model=list[Summary])
def history(project_id: UUID, db: DB, owner: Owner):
    p = owned(project_id, owner, db)
    runs = db.scalars(
        select(AnalysisRun)
        .where(AnalysisRun.project_id == p.id, AnalysisRun.workspace_id == owner.id)
        .order_by(AnalysisRun.created_at.desc())
    ).all()
    for r in runs:
        expiry(db, r)
    return [meta(r, p) for r in runs]


@router.post(RUNS, response_model=Summary, status_code=202)
def start(
    project_id: UUID, body: Start, db: DB, owner: Owner, tasks: BackgroundTasks, response: Response
):
    p = owned(project_id, owner, db)
    if p.version != body.project_version:
        raise HTTPException(409, "Project changed. Reopen it before running analysis.")
    if not p.original_request.strip():
        raise HTTPException(422, "Save a client request first.")
    current = select(AnalysisRun).where(
        AnalysisRun.project_id == p.id,
        AnalysisRun.workspace_id == owner.id,
        AnalysisRun.slot == p.version,
    )
    existing = db.scalar(current)
    if existing:
        expiry(db, existing)
        if existing.slot is not None:
            response.status_code = 200
            return meta(existing, p)
    providers.config()
    limit(owner)
    run = AnalysisRun(
        project_id=p.id,
        workspace_id=owner.id,
        project_version=p.version,
        slot=p.version,
        original_request=p.original_request,
        title=p.name,
        provider=settings.ai_provider,
        model=settings.ai_model,
    )
    db.add(run)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(current)
        if not existing:
            raise HTTPException(409, "Could not reserve this version. Reload and retry.") from None
        response.status_code = 200
        return meta(existing, p)
    tasks.add_task(start_worker, run.id)
    return meta(run, p)


@router.get(RUN, response_model=Result)
def detail(pair: Pair, db: DB):
    p, run = pair
    return snapshot(db, run, p)


@router.post(RUN + "/cancel", response_model=Result)
def cancel(pair: Pair, db: DB):
    p, run = pair
    # Conditional write so that interleaved stage transitions do not cancel a finished job
    # or lose a cancel request to a harmless progress update.
    db.execute(
        update(AnalysisRun)
        .where(AnalysisRun.id == run.id, AnalysisRun.status.not_in(TERMINAL))
        .values(
            status="cancelled",
            slot=None,
            error="Cancelled. A request already sent to the provider may still be billed.",
            sequence=AnalysisRun.sequence + 1,
        )
    )
    db.commit()
    db.refresh(run)
    return snapshot(db, run, p)


@router.get(RUN + "/requirements", response_model=list[RequirementOut])
def requirements(pair: Pair, db: DB):
    return resolve(db, pair[1])[0]


@router.get(RUN + "/questions", response_model=list[QuestionOut])
def questions(pair: Pair, db: DB):
    return resolve(db, pair[1])[1]


def lookup(db, run, id):
    q = db.get(Inquiry, id)
    if not q or q.run_id != run.id:
        raise HTTPException(404, "Question not found")
    answer = db.scalar(
        select(Answer)
        .where(Answer.run_id == run.id, Answer.question_id == q.id)
        .order_by(Answer.version.desc())
        .limit(1)
    )
    return q, answer


def conflict(db, run, q, previous, text):
    f = db.get(Requirement, q.requirement_id)
    if q.conflict:
        return q.conflict
    if f.warning and not previous:
        return f.warning
    if previous and normalized(previous.text) != normalized(text):
        return (
            "This replaces an earlier answer. Check the earlier value before using this decision."
        )
    if f.kind in ("budget", "timeline"):
        numbers = set(re.findall(r"\d+", text))
        for other in rows(db, Requirement, run):
            if other.kind != f.kind or other.category != "confirmed":
                continue
            values = set(re.findall(r"\d+", other.text))
            if values and numbers and not values.intersection(numbers):
                return (
                    "This value differs from the original request. Confirm which one is intended."
                )
    if re.search(r"\b(yes|include|allow)\b", text, re.I) and re.search(
        r"\b(no|exclude|disallow)\b", text, re.I
    ):
        return (
            "This answer contains potentially conflicting directions. Review it before confirming."
        )
    return None


@router.patch(RUN + "/questions/{question_id}", response_model=Result)
def answer(question_id: UUID, body: Respond, pair: Pair, db: DB):
    run = writable(pair, body)
    q, prev = lookup(db, run, question_id)
    if body.state != "answered":
        if prev:
            raise HTTPException(409, "Edit the saved answer instead of skipping it.")
    else:
        issue = conflict(db, run, q, prev, body.text)
        if body.reviewed and (not q.conflict or not prev or prev.text != body.text):
            raise HTTPException(409, "Save the new answer first, then review the conflict.")
        q.conflict = None if body.reviewed else issue
        if prev and prev.text != body.text:
            for child in rows(db, Inquiry, run):
                if child.parent_id == q.id and child.state == "answered":
                    child.conflict = "The parent decision changed. Review this follow-up."
        q.followup_note = None
        a = Answer(
            run_id=run.id,
            question_id=q.id,
            version=prev.version + 1 if prev else 1,
            text=body.text,
            client_confirmed=body.client_confirmed,
            reviewed=body.reviewed,
        )
        db.add(a)
        db.flush()
        db.add(
            Citation(
                run_id=run.id,
                requirement_id=q.requirement_id,
                answer_id=a.id,
                source_type="answer",
                source_version=a.version,
                start=0,
                end=len(a.text),
                quote=a.text,
            )
        )
        run.answer_version += 1
    q.state = body.state
    return commit(db, pair)


@router.post(RUN + "/questions/{question_id}/follow-up", response_model=Result)
async def follow_up(question_id: UUID, body: Followup, pair: Pair, db: DB, owner: Owner):
    p, run = pair
    writable(pair, body)
    q, prev = lookup(db, run, question_id)
    if not prev:
        raise HTTPException(422, "Save an answer first.")
    if q.reviewed_version == prev.version:
        return snapshot(db, run, p)
    if q.parent_id:
        raise HTTPException(422, "One follow-up level is available.")
    # The Phase 2 server is single-process. Coalesce simultaneous review clicks across tabs.
    key = (q.id, prev.version)
    with lock:
        if key in reviewing:
            raise HTTPException(409, "This follow-up is already being checked. Reload shortly.")
        reviewing.add(key)
    try:
        return await review_once(pair, body, db, owner, q, prev)
    finally:
        with lock:
            reviewing.discard(key)


async def review_once(pair, body, db, owner, q, prev):
    p, run = pair
    model = providers.provider()
    limit(owner)
    _, qs = resolve(db, run)
    context = {
        "question": q.text,
        "answer": prev.text,
        "interview": [
            [item["text"], item["answer"]["text"] if item["answer"] else None] for item in qs
        ],
    }
    src = Source(
        project_id=p.id,
        version=p.version,
        original_request=run.original_request,
        context=json.dumps(context, ensure_ascii=False),
    )
    run_id = run.id
    q_id = q.id
    db.commit()
    try:
        async with asyncio.timeout(
            min(settings.ai_run_timeout_seconds, 85)
            if settings.app_env == "production"
            else settings.ai_run_timeout_seconds
        ):
            result = await model.generate(instruction=REVIEW, source=src, schema=Review)
    except TimeoutError:
        raise AIError("Follow-up timed out. Saved answers are unchanged.", 504) from None
    # The project or run may have been deleted while the request was in flight.
    db.expire_all()
    p, run = scope(src.project_id, run_id, db, owner)
    pair = (p, run)
    writable(pair, body)
    q, prev = lookup(db, run, q_id)
    q.reviewed_version = prev.version
    if result.conflict:
        q.conflict = (
            result.reason.strip() or "The answer may contradict an earlier decision. Review both."
        )
        run.answer_version += 1
    fresh = clean_question(result.followup)
    if fresh and len(qs) < 64 and not any(equivalent(fresh, x["text"]) for x in qs):
        db.add(
            Inquiry(
                run_id=run.id,
                parent_id=q.id,
                requirement_id=q.requirement_id,
                position=len(qs),
                text=fresh,
                priority=result.priority,
                category=result.category,
            )
        )
        q.followup_note = "Follow-up added to the interview."
        run.answer_version += 1
    else:
        q.followup_note = "Review complete. No new question added."
    return commit(db, pair)


@router.get(RUN + "/brief", response_model=BriefOut)
def brief(pair: Pair, db: DB):
    result = detail(pair, db)["brief"]
    if not result:
        raise HTTPException(404, "Brief not available yet.")
    return result


@router.post(RUN + "/brief/generate", response_model=Result)
def generate(body: Change, pair: Pair, db: DB):
    run = writable(pair, body)
    regenerate(db, run)
    return commit(db, pair)


@router.patch(RUN + "/brief", response_model=Result)
def edit(body: EditBrief, pair: Pair, db: DB):
    run = writable(pair, body)
    doc = get_doc(db, run)
    if doc.answer_version != run.answer_version:
        raise HTTPException(409, "Update the brief from the latest answers before editing.")
    latest = revisions(db, doc)[0]
    sections = {**latest.sections, **body.sections}
    if sum(map(len, sections.values())) > 260000:
        raise HTTPException(422, "Brief too long. Shorten your edits.")
    save_revision(db, run, sections, "user", sorted(set(latest.edited) | set(body.sections)))
    return commit(db, pair)


@router.get(RUN + "/brief/export", response_class=Response)
def export(pair: Pair, db: DB, format: Literal["pdf", "md"] = "pdf", revision: int | None = None):
    doc = brief(pair, db)
    if pair[0].version != pair[1].project_version or doc["needs_update"]:
        raise HTTPException(
            409, "This brief is outdated. Update the analysis or regenerate the brief."
        )
    if revision and revision != doc["revision"]:
        raise HTTPException(409, "Reload the latest saved brief.")
    latest = doc["revisions"][0]
    is_pdf = format == "pdf"
    content = (pdf if is_pdf else markdown)(latest["sections"], latest["edited"])
    return Response(
        content,
        media_type="application/pdf" if is_pdf else "text/markdown",
        headers={
            "Content-Disposition": f'attachment; filename="BriefReady-v{doc["revision"]}.{format}"'
        },
    )
