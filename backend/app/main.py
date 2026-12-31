import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm.exc import StaleDataError

from app.api.activity import router as activity_router
from app.api.analysis import router as analysis_router
from app.api.intelligence import router as intelligence_router
from app.api.projects import router
from app.core.boundary import Boundary
from app.core.config import settings
from app.core.health import ready
from app.scope.api import router as scope_router
from app.scope.review import public
from app.services import providers
from app.services.providers import AIError
from app.services.recovery import recover_forever
from app.services.workspaces import DB

log = logging.getLogger("uvicorn.error")
production = settings.app_env == "production"


@asynccontextmanager
async def lifespan(app):
    if not production:
        yield
        return
    if settings.ai_enabled:
        providers.config()
    cleanup = asyncio.create_task(recover_forever())
    try:
        yield
    finally:
        cleanup.cancel()
        with suppress(asyncio.CancelledError):
            await cleanup


app = FastAPI(
    title="BriefReady · Project Preflight",
    version="0.6.0",
    lifespan=lifespan,
    openapi_url=None if production else "/openapi.json",
    description="POST /api/v1/session once per browser before listing projects.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-Require-Workspace"],
)
app.include_router(router, prefix="/api/v1")
app.include_router(activity_router, prefix="/api/v1")


app.add_middleware(Boundary)


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    if production:
        return JSONResponse(
            {"detail": "Invalid input. Check the required fields and lengths."}, 422
        )
    field = str(first["loc"][-1]).replace("_", " ").capitalize()
    return JSONResponse({"detail": f"{field} — {first['msg']}"}, 422)


@app.exception_handler(StaleDataError)
async def conflict(_: Request, exc: StaleDataError):
    return JSONResponse({"detail": "Project changed. Refresh before editing."}, 409)


@app.exception_handler(SQLAlchemyError)
async def unavailable(_: Request, exc: SQLAlchemyError):
    log.error("Database operation failed (%s)", type(exc).__name__)
    return JSONResponse(
        {"detail": "Database unavailable. Check the connection and migrations."}, 503
    )


@app.get("/api/v1/health", tags=["System"])
def health(db: DB):
    if not ready(db):
        return JSONResponse({"status": "unavailable", "database": "not ready"}, 503)
    return {"status": "ok", "database": "connected"}


@app.get("/api/v1/live", tags=["System"])
def live():
    return {"status": "ok"}


app.include_router(analysis_router, prefix="/api/v1")


@app.exception_handler(AIError)
async def ai_failure(_: Request, exc: AIError):
    return JSONResponse({"detail": exc.detail}, exc.status)


@app.exception_handler(IntegrityError)
async def simultaneous(_: Request, exc: IntegrityError):
    return JSONResponse({"detail": "Record changed during this operation. Reload and retry."}, 409)


app.include_router(intelligence_router, prefix="/api/v1")

app.include_router(scope_router, prefix="/api/v1")
app.include_router(public, prefix="/api/v1")
