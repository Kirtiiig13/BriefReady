"""Recover abandoned reservations without replaying inference or cancelling a fresh rolling deploy."""

import asyncio
import json
import logging
from datetime import timedelta

from sqlalchemy import update
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.database.session import SessionFactory
from app.models.analysis import AnalysisRun
from app.models.intelligence import Study
from app.models.project import utcnow
from app.services.execution import TERMINAL
from app.services.studies import PENDING

log = logging.getLogger("uvicorn.error")


def reconcile():
    now = utcnow()
    budget = settings.ai_run_timeout_seconds
    message = "The operation was interrupted or exceeded the time limit. Review the saved input before retrying."
    with SessionFactory() as db:
        core = db.execute(
            update(AnalysisRun)
            .where(
                AnalysisRun.status.not_in(TERMINAL),
                AnalysisRun.created_at < now - timedelta(seconds=budget + 5),
            )
            .values(
                status="failed",
                slot=None,
                error=message,
                sequence=AnalysisRun.sequence + 1,
                updated_at=now,
            )
        )
        studies = 0
        for queued in (False, True):
            states = ["queued"] if queued else [s for s in PENDING if s != "queued"]
            deadline = now - timedelta(seconds=budget * (3 if queued else 1) + 15)
            # Run-all batches can legitimately have two lengthy operations ahead of this one.
            result = db.execute(
                update(Study)
                .where(Study.status.in_(states), Study.updated_at < deadline)
                .values(
                    status="failed",
                    slot=None,
                    error=message,
                    revision=Study.revision + 1,
                    updated_at=now,
                )
            )
            studies += result.rowcount
        db.commit()
        return core.rowcount, studies


async def recover_forever():
    while True:
        try:
            runs, studies = await asyncio.to_thread(reconcile)
            if runs or studies:
                log.info(json.dumps(dict(event="expired_jobs", analyses=runs, studies=studies)))
        except SQLAlchemyError as exc:
            log.warning(json.dumps(dict(event="recovery_unavailable", category=type(exc).__name__)))
        await asyncio.sleep(30)
