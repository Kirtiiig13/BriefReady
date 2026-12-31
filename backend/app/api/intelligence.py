"""Owned subresources of the existing completed analysis."""

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, HTTPException
from sqlalchemy import select, update

from app.api.analysis import RUN, Pair, answer, conflict, limit, writable
from app.core.config import settings
from app.models.intelligence import Checklist, Study
from app.models.project import utcnow
from app.schemas.analysis import Respond, Result
from app.schemas.intelligence import (
    Act,
    Added,
    Apply,
    AskFrom,
    ChangeStudy,
    History,
    Launch,
    ListChange,
    ListState,
    StudyOut,
)
from app.schemas.projects import ProjectOut
from app.services import providers
from app.services.decisions import add_question, change_result, decide, item_for, log
from app.services.records import resolve, snapshot
from app.services.ripple import simulate
from app.services.studies import (
    PENDING,
    capture,
    expire,
    history_query,
    lookup,
    outdated,
    summary,
    view,
    worker,
)
from app.services.workspaces import DB, Owner

router = APIRouter(prefix=RUN, tags=["Project Intelligence"])
ROOT = "/intelligence"
PATH = ROOT + "/{study_id}"


def guard(pair, db, study_id, body, allow_old=False):
    r = writable(pair, body)
    s = lookup(db, r, study_id)
    if s.status != "completed" or s.revision != body.revision:
        raise HTTPException(409, "Result changed. Reload before editing.")
    if not allow_old and outdated(db, *pair, s):
        raise HTTPException(409, "Result is outdated. Reassess first.")
    return r, s


@router.get(ROOT, response_model=list[History])
def intelligence_history(pair: Pair, db: DB):
    """Newest first. Summaries include computed unresolved counts and staleness."""
    results = db.scalars(history_query(pair[1])).all()
    for s in results:
        expire(db, s)
    return [summary(db, pair, s) for s in results]


@router.get(PATH, response_model=StudyOut)
def intelligence_detail(study_id: UUID, pair: Pair, db: DB):
    s = lookup(db, pair[1], study_id)
    expire(db, s)
    return view(db, pair, s)


@router.post(ROOT, response_model=list[History], status_code=202)
def run_intelligence(body: Launch, pair: Pair, db: DB, owner: Owner, tasks: BackgroundTasks):
    """Use kind=all for a sequential batch. Explicit regenerate creates a new historical entry."""
    r = writable(pair, body)
    base = capture(db, r)
    queued = []
    results = []
    for kind in ["time", "dual", "graph"] if body.kind == "all" else [body.kind]:
        inputs = base.copy()
        options = {}
        if kind == "time":
            from app.scope.core import resources

            inputs["resources"] = resources(db, r)
            options["stages"] = body.stages
        if kind == "simulation":
            plan = body.simulation
            try:
                graph_id = UUID(plan.graph_id)
            except ValueError:
                raise HTTPException(422, "Invalid graph ID") from None
            g = lookup(db, r, graph_id)
            if (
                g.status != "completed"
                or g.kind != "graph"
                or outdated(db, *pair, g)
                or g.revision != plan.graph_revision
            ):
                raise HTTPException(409, "Choose a current, completed dependency graph.")
            if not any(
                f["id"] == plan.target and f["category"] != "suggested" for f in base["facts"]
            ):
                raise HTTPException(422, "Select a requirement from this analysis.")
            try:
                inputs["simulation"] = simulate(g.result, plan)
            except ValueError as e:
                raise HTTPException(422, str(e)) from None
            options["simulation"] = plan.model_dump()
        current = db.scalar(history_query(r).where(Study.kind == kind, Study.slot == kind))
        if current:
            expire(db, current)
            if current.status in PENDING:
                if current.options != options or outdated(db, *pair, current):
                    raise HTTPException(
                        409,
                        "This tool is already running. Cancel or wait before changing its inputs.",
                    )
                results.append(current)
                continue
        done = db.scalar(history_query(r).where(Study.kind == kind, Study.status == "completed"))
        if (
            done
            and not body.regenerate
            and done.options == options
            and not outdated(db, *pair, done)
        ):
            results.append(done)
            continue
        providers.config()
        limit(owner)
        s = Study(
            kind=kind,
            run_id=r.id,
            slot=kind,
            answer_version=r.answer_version,
            status="queued",
            options=options,
            provider=settings.ai_provider,
            model=settings.ai_model,
            inputs=inputs,
            saved=kind != "simulation",
        )
        db.add(s)
        queued.append(s)
        results.append(s)
    db.commit()
    for s in queued:
        tasks.add_task(worker, s.id)
    return [summary(db, pair, s) for s in results]


@router.post(PATH + "/cancel", response_model=History)
def cancel_intelligence(study_id: UUID, pair: Pair, db: DB):
    s = lookup(db, pair[1], study_id)
    db.execute(
        update(Study)
        .where(Study.id == s.id, Study.run_id == pair[1].id, Study.status.in_(PENDING))
        .values(
            slot=None,
            status="cancelled",
            revision=Study.revision + 1,
            error="Cancelled. Already sent requests may use credits.",
        )
    )
    db.commit()
    db.refresh(s)
    return summary(db, pair, s)


@router.patch(PATH + "/review", response_model=StudyOut)
def review_finding(study_id: UUID, body: Act, pair: Pair, db: DB):
    """Mitigate with a reason, propose or reject a reading, or review a graph relationship."""
    _, s = guard(pair, db, study_id, body)
    decide(db, s, body)
    db.commit()
    return view(db, pair, s)


@router.post(PATH + "/question", response_model=Added)
def interview_question(study_id: UUID, body: AskFrom, pair: Pair, db: DB):
    r, s = guard(pair, db, study_id, body)
    q, reused = add_question(db, r, s, body.subject)
    db.commit()
    return Added(question_id=q.id, reused=reused)


@router.post(PATH + "/agreement", response_model=Result)
def record_agreement(study_id: UUID, body: Act, pair: Pair, db: DB):
    """An explicit, separately typed client decision goes through normal answer validation."""
    r, s = guard(pair, db, study_id, body)
    if s.kind != "dual" or body.action != "agreed" or not body.confirmation or not body.note:
        raise HTTPException(422, "A separate client-confirmed decision is required.")
    gap = item_for(s, body.subject)
    q, reused = add_question(db, r, s, body.subject)
    if reused and q.text != gap["question"]:
        raise HTTPException(
            409, "Similar question found. Add the question and review it in Interview."
        )
    if q.state == "answered":
        existing = next(a for a in resolve(db, r)[1] if a["id"] == q.id)
        if not existing["settled"] or existing["answer"]["text"] != body.note:
            raise HTTPException(
                409, "A response already exists. Review it in Interview before reusing it."
            )
    from app.agents.decisions import clauses, deferred, responsibility, tentative
    from app.agents.intake import vague

    if q.state != "answered" and conflict(db, r, q, None, body.note):
        raise HTTPException(409, "Potentially conflicting decision. Review in Interview.")
    if (
        vague(body.note)
        or tentative(body.note)
        or not any(not deferred(part) or responsibility(part) for part in clauses(body.note))
    ):
        raise HTTPException(422, "Record a precise, confirmed interpretation.")
    change_result(s, body.subject, dict(status="agreed", note=body.note))
    log(db, s, body.subject, "agreed", body.note, question_id=str(q.id))
    if q.state == "answered":
        db.commit()
        return snapshot(db, r, pair[0])
    return answer(
        q.id,
        Respond(sequence=r.sequence, state="answered", text=body.note, client_confirmed=True),
        pair,
        db,
    )


@router.post(PATH + "/save", response_model=StudyOut)
def save_result(study_id: UUID, body: ChangeStudy, pair: Pair, db: DB):
    _, s = guard(pair, db, study_id, body, True)
    if not s.saved:
        s.saved = True
        log(db, s, "simulation", "saved")
        db.commit()
    return view(db, pair, s)


@router.post(PATH + "/discard", status_code=204)
def discard_simulation(study_id: UUID, body: ChangeStudy, pair: Pair, db: DB):
    _, s = guard(pair, db, study_id, body, True)
    if s.kind != "simulation":
        raise HTTPException(422, "Only simulations can be discarded")
    s.status = "discarded"
    log(db, s, "simulation", "discarded")
    db.commit()


@router.post(PATH + "/apply", response_model=ProjectOut)
def apply_change(study_id: UUID, body: Apply, pair: Pair, db: DB):
    """Apply only the explicitly reviewed request, retain the original and all prior revisions."""
    r, s = guard(pair, db, study_id, body)
    p = pair[0]
    if s.kind != "simulation" or body.request == p.original_request.strip():
        raise HTTPException(422, "Review a changed request before applying.")
    # Serialize with answers and graph edits as well as the versioned project update.
    g = lookup(db, r, UUID(s.options["simulation"]["graph_id"]))
    g.updated_at = utcnow()
    r.updated_at = utcnow()
    log(
        db,
        s,
        "simulation",
        "applied",
        s.options["simulation"]["description"],
        before=p.original_request,
        after=body.request,
        source_version=p.version,
        target_version=p.version + 1,
    )
    p.original_request = body.request
    s.saved = True
    db.commit()
    return p


@router.get("/deliverables", response_model=ListState)
def delivery_checklist(pair: Pair, db: DB):
    run = pair[1]
    if run.status != "completed":
        raise HTTPException(409, "Complete core analysis first.")
    row = db.scalar(select(Checklist).where(Checklist.run_id == run.id))
    if row:
        return ListState(revision=row.revision, items=row.items)
    labels = [
        f["text"][:1200]
        for f in resolve(db, run)[0]
        if f["category"] == "confirmed" and "deliverable" in f["roles"]
    ]
    return ListState(revision=0, items=[dict(label=x, done=False) for x in dict.fromkeys(labels)])


@router.patch("/deliverables", response_model=ListState)
def update_checklist(body: ListChange, pair: Pair, db: DB):
    r = writable(pair, body)
    row = db.scalar(select(Checklist).where(Checklist.run_id == r.id))
    if body.revision != (row.revision if row else 0):
        raise HTTPException(409, "Checklist changed. Reopen the brief.")
    if row is None:
        row = Checklist(run_id=r.id)
        db.add(row)
    row.items = [x.model_dump() for x in body.items]
    db.commit()
    return ListState(revision=row.revision, items=row.items)
