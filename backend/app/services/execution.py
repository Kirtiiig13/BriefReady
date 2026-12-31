"""Bounded local worker. No database connection is held while waiting for inference."""

import asyncio
import logging
from uuid import UUID

from sqlalchemy.orm.exc import StaleDataError

from app.agents.contracts import Source
from app.agents.intake import Pipeline
from app.core.config import settings
from app.database.session import SessionFactory
from app.models.analysis import AnalysisRun
from app.models.project import Project, utcnow
from app.services import providers
from app.services.llm import PreflightPipeline
from app.services.providers import AIError
from app.services.records import stamp, store_result

TERMINAL = {"completed", "cancelled", "failed", "outdated"}
log = logging.getLogger("uvicorn.error")


class Stopped(Exception):
    pass


def fail(run, detail, status="failed"):
    run.status = status
    run.slot = None
    run.error = detail


def expiry(db, run):
    if (
        run.status not in TERMINAL
        and (utcnow() - stamp(run.created_at)).total_seconds() > settings.ai_run_timeout_seconds + 5
    ):
        fail(run, "Analysis timed out or the local worker stopped. Please retry.")
        db.commit()


def valid(db, id):
    run = db.get(AnalysisRun, id)
    if not run or run.status in TERMINAL:
        raise Stopped
    expiry(db, run)
    if run.status in TERMINAL:
        raise Stopped
    project = db.get(Project, run.project_id)
    if not project or project.workspace_id != run.workspace_id:
        raise Stopped
    if run.project_version != project.version:
        fail(run, "Project changed while analysing. Start a new run.", "outdated")
        db.commit()
        raise Stopped
    return run


async def execute(id: UUID):
    def stage(name):
        with SessionFactory() as db:
            run = valid(db, id)
            run.status = name
            db.commit()
            return run

    try:
        async with asyncio.timeout(settings.ai_run_timeout_seconds):
            run = stage("reading")
            source = Source(
                project_id=run.project_id,
                version=run.project_version,
                original_request=run.original_request,
            )
            pipeline: PreflightPipeline = Pipeline(providers.provider(), stage)
            items, questions = await pipeline.review(source)
            stage("brief")
            with SessionFactory() as db:
                run = valid(db, id)
                store_result(db, run, items, questions)
                run.status = "completed"
                db.commit()
        return
    except (Stopped, StaleDataError):
        return
    except TimeoutError:
        detail = "Analysis timed out. Check provider availability before retrying."
    except AIError as exc:
        detail = exc.detail
    except Exception as exc:
        log.error("Preflight worker failed (%s)", type(exc).__name__)
        detail = "Could not complete the analysis. No partial results were published."
    with SessionFactory() as db:
        run = db.get(AnalysisRun, id)
        if run and run.status not in TERMINAL:
            fail(run, detail)
            try:
                db.commit()
            except StaleDataError:
                db.rollback()


def start_worker(id):
    # A synchronous FastAPI background task runs in the thread pool, independent of API polling.
    from app.services.studies import gate

    with gate:
        asyncio.run(execute(id))
