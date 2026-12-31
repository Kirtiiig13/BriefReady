"""Snapshot, reservation, execution and read models for Project Intelligence."""

import asyncio
from collections import Counter
from threading import BoundedSemaphore
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm.exc import StaleDataError

from app.agents.contracts import Source
from app.agents.intelligence import Analyst, audit
from app.core.config import settings
from app.database.session import SessionFactory
from app.models.analysis import AnalysisRun
from app.models.intelligence import Decision, PromptLink, Study
from app.models.project import Project, utcnow
from app.schemas.intelligence import History, IntelligenceInput, StudyOut
from app.services import providers
from app.services.composition import compose
from app.services.providers import AIError
from app.services.records import resolve, stamp

PENDING = ("queued", "reading", "analysing", "validating", "saving")
gate = BoundedSemaphore(2)


def history_query(run):
    return (
        select(Study)
        .where(
            Study.run_id == run.id,
            Study.status != "discarded",
            Study.kind.in_(["time", "dual", "graph", "simulation"]),
        )
        .order_by(Study.created_at.desc(), Study.id.desc())
    )


def lookup(db, run, study_id):
    s = db.get(Study, study_id)
    if (
        not s
        or s.kind not in ("time", "dual", "graph", "simulation")
        or s.run_id != run.id
        or s.status == "discarded"
    ):
        raise HTTPException(404, "Intelligence run not found")
    return s


def expire(db, s):
    if s.status in PENDING and (utcnow() - stamp(s.updated_at)).total_seconds() > (
        settings.ai_run_timeout_seconds * (3 if s.status == "queued" else 1) + 15
    ):
        s.status = "failed"
        s.error = "Analysis expired. Please retry."
        s.slot = None
        db.commit()


def outdated(db, p, run, s):
    if (
        p.version != run.project_version
        or run.answer_version != s.answer_version
        or s.status == "outdated"
    ):
        return True
    from app.scope.jobs import stale

    if stale(db, p, run, s):
        return True
    if s.kind == "simulation":
        plan = s.options["simulation"]
        graph = db.get(Study, UUID(plan["graph_id"]))
        if not graph or graph.revision != plan["graph_revision"] or graph.run_id != s.run_id:
            return True
    if s.kind == "simulation" or s.status == "completed":
        source = graph if s.kind == "simulation" else s
        return (
            db.scalar(
                select(Study.id)
                .where(
                    Study.run_id == s.run_id,
                    Study.kind == source.kind,
                    Study.status == "completed",
                    Study.created_at > source.created_at,
                )
                .limit(1)
            )
            is not None
        )
    return False


def summary(db, pair, s):
    result = s.result
    counts = Counter()
    highest = None
    if s.kind in ("time", "dual"):
        items = result.get("risks" if s.kind == "time" else "gaps", [])
        counts["total"] = len(items)
        for item in items:
            counts[item["status"]] += 1
            if item["status"] not in ("mitigated", "agreed", "rejected"):
                counts["pending"] += 1
                counts[item["severity"]] += 1
        highest = next((x for x in ["critical", "high", "medium", "low"] if counts[x]), None)
    if s.kind == "graph":
        counts.update(
            nodes=len(result.get("nodes", [])),
            edges=len(result.get("edges", [])),
            pending=sum(e["status"] == "suggested" for e in result.get("edges", [])),
        )
    label = s.options.get("simulation", {}).get("description", "")
    return History(
        stages=s.options.get("stages"),
        id=s.id,
        kind=s.kind,
        status=s.status,
        answer_version=s.answer_version,
        revision=s.revision,
        created_at=stamp(s.created_at),
        provider=s.provider,
        model=s.model,
        error=s.error,
        saved=s.saved,
        stale=outdated(db, *pair, s),
        counts=dict(counts),
        highest=highest,
        label=label,
    )


def view(db, pair, s):
    d = summary(db, pair, s)
    events = db.scalars(
        select(Decision).where(Decision.study_id == s.id).order_by(Decision.created_at.desc())
    ).all()
    links = db.scalars(select(PromptLink).where(PromptLink.study_id == s.id)).all()
    return StudyOut(
        **d.model_dump(),
        options=s.options,
        result=s.result,
        facts=s.inputs["facts"],
        questions=s.inputs["questions"],
        links={x.subject: str(x.question_id) for x in links},
        events=[
            dict(
                subject=e.subject,
                action=e.action,
                note=e.note,
                details=e.details,
                created_at=stamp(e.created_at),
            )
            for e in events
        ],
    )


def capture(db, run):
    facts, qs = resolve(db, run)
    pending = compose(run.title, facts, qs).sections["Pending information"]
    try:
        snapshot = IntelligenceInput(facts=facts, questions=qs, pending=pending).model_dump(
            mode="json"
        )
        audit(snapshot, run.original_request, run.project_version)
    except ValueError:
        raise HTTPException(
            409, "Source evidence could not be verified. Review the saved analysis."
        ) from None
    return snapshot


class Stopped(Exception):
    pass


def checkpoint(key, state, result=None, error=None):
    with SessionFactory() as db:
        s = db.get(Study, key)
        if not s or s.status not in PENDING:
            raise Stopped
        expire(db, s)
        if s.status not in PENDING:
            raise Stopped
        run = db.get(AnalysisRun, s.run_id)
        if not run:
            raise Stopped
        p = db.get(Project, run.project_id)
        if not p or p.workspace_id != run.workspace_id:
            raise Stopped
        if outdated(db, p, run, s):
            s.status = "outdated"
            s.error = "Source changed during analysis. Reassess against the latest version."
            s.slot = None
            db.commit()
            raise Stopped
        if result is not None:
            from app.scope.agents import publish

            publish(db, s, run, result)
            s.result = result
        s.status = state
        s.error = error
        if state not in PENDING:
            s.slot = None
        db.commit()
        return s, run


async def execute(key):
    try:
        s, r = checkpoint(key, "reading")
        audit(s.inputs, r.original_request, r.project_version)
        from app.scope.agents import TASKS, ControlAnalyst

        agent = ControlAnalyst if s.kind in TASKS else Analyst
        a = agent(
            providers.provider(),
            Source(
                project_id=r.project_id,
                version=r.project_version,
                original_request=r.original_request,
            ),
            s.inputs,
            s.options,
        )
        checkpoint(key, "analysing")
        async with asyncio.timeout(settings.ai_run_timeout_seconds):
            raw = await a.infer(s.kind)
        checkpoint(key, "validating")
        result = a.project(raw)
        checkpoint(key, "saving")
        checkpoint(key, "completed", result=result)
        return
    except (Stopped, StaleDataError):
        return
    except AIError as exc:
        message = exc.detail
    except TimeoutError:
        message = "Provider timed out. Retry after checking the connection."
    except (IndexError, KeyError, ValueError):
        message = "Invalid response or unsupported reference. No findings were published. Try a shorter request or regenerate."
    except Exception:
        message = "Analysis failed. Your request and prior results are unchanged."
    try:
        checkpoint(key, "failed", error=message)
    except (Stopped, StaleDataError):
        pass


def worker(key):
    # FastAPI BackgroundTasks runs each batch in order. Limit aggregate calls across tabs.
    with gate:
        asyncio.run(execute(key))
