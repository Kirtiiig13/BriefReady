"""The cookie is a bearer secret. Never take workspace IDs from request bodies."""

import hashlib
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.capacity import new_workspace
from app.core.config import settings
from app.database.session import get_db
from app.models.project import Workspace, utcnow

DB = Annotated[Session, Depends(get_db)]
COOKIE = "__Host-br_workspace" if settings.cookie_secure else "br_workspace"
LIFETIME = timedelta(days=365)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def current_workspace(request: Request, response: Response, db: DB) -> Workspace:
    token = request.cookies.get(COOKIE)
    if token:
        workspace = db.scalar(
            select(Workspace).where(
                Workspace.token_hash == digest(token),
                Workspace.created_at > utcnow() - LIFETIME,
            )
        )
        if workspace:
            return workspace
    if request.headers.get("x-require-workspace") == "1":
        raise HTTPException(
            401, "Workspace cookie unavailable. Enable cookies and reload to reconnect."
        )
    if request.method != "POST" and not (
        request.method == "GET" and request.url.path == "/api/v1/projects"
    ):
        raise HTTPException(404, "Project not found")
    if settings.app_env == "production" and request.url.path != "/api/v1/session":
        raise HTTPException(401, "Open a browser workspace first.")
    new_workspace()
    token = secrets.token_urlsafe(32)
    workspace = Workspace(token_hash=digest(token))
    db.add(workspace)
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        max_age=int(LIFETIME.total_seconds()),
        path="/",
    )
    return workspace


Owner = Annotated[Workspace, Depends(current_workspace)]
