"""Review capabilities are sent once, out of URL paths and session cookies."""

from collections import deque
from datetime import timedelta
from secrets import token_urlsafe
from threading import Lock
from time import monotonic

from fastapi import APIRouter, Request, Response
from sqlalchemy import select

from app.core.config import settings
from app.models.analysis import AnalysisRun
from app.models.project import Project, utcnow
from app.models.scope import Approval, ReviewLink, ScopeVersion
from app.schemas.scope import Public, PublicView, Respond
from app.scope.core import check, event, serialize
from app.scope.versions import active, approvals, requested
from app.services.documents import pdf, safe
from app.services.records import stamp
from app.services.workspaces import DB, digest

public = APIRouter(prefix="/review", tags=["Client review"])
visitors = {}
lock = Lock()


def throttle(request: Request):
    address = request.client.host if request.client else "unknown"
    now = monotonic()
    with lock:
        for k in list(visitors):
            if not visitors[k] or visitors[k][-1] <= now - 60:
                visitors.pop(k)
        q = visitors.setdefault(address, deque())
        while q and q[0] <= now - 60:
            q.popleft()
        check(len(q) < settings.review_limit, "Too many attempts. Wait one minute.", 429)
        q.append(now)


def eligible(db, p, r, v):
    check(
        active(db, p, r, v) and not requested(db, v),
        "This version needs a fresh review. Save a new version.",
    )
    rows = approvals(db, v)
    check(
        len(rows) == 1 and rows[0].role == "Freelancer",
        "Freelancer approval required or review already complete.",
    )


def issue(db, p, r, v, b):
    eligible(db, p, r, v)
    for old in db.scalars(
        select(ReviewLink).where(ReviewLink.version_id == v.id, ReviewLink.state == "active")
    ):
        old.state = "revoked"
        event(db, r, "link replaced", v=v)
    t = token_urlsafe(32)
    link = ReviewLink(
        version_id=v.id,
        token_hash=digest(t),
        expires_at=utcnow() + timedelta(hours=b.hours or settings.review_hours),
    )
    db.add(link)
    event(db, r, "link issued", v=v)
    db.commit()
    return dict(id=link.id, token=t, expires_at=link.expires_at)


def access(db, request, body, writing=False):
    throttle(request)
    link = db.scalar(
        select(ReviewLink).where(ReviewLink.token_hash == digest(body.token.get_secret_value()))
    )
    check(link, "Review link unavailable.", 404)
    v = db.get(ScopeVersion, link.version_id)
    p, r = db.get(Project, v.project_id), db.get(AnalysisRun, v.run_id)
    if writing:
        serialize(db, p, r)
        db.refresh(link)
    check(
        link.state == "active" and stamp(link.expires_at) > utcnow(),
        "Review link expired, replaced or already used.",
        410,
    )
    eligible(db, p, r, v)
    return link, v, r


def display(link, v, status="Awaiting client review", message=""):
    return dict(
        version_id=v.id,
        number=v.number,
        sections=v.shared,
        status=status,
        expires_at=stamp(link.expires_at),
        message=message,
    )


@public.post("/open", response_model=PublicView)
def open_review(body: Public, request: Request, db: DB):
    link, v, _ = access(db, request, body)
    return display(link, v)


@public.post("/respond", response_model=PublicView)
def respond(body: Respond, request: Request, db: DB):
    link, v, r = access(db, request, body, True)
    check(str(v.id) == body.version_id, "This decision is for another version.")
    check(
        body.confirm if body.decision == "accept" else body.feedback,
        "Confirm approval or enter your feedback.",
        422,
    )
    action = {
        "accept": "Mutually approved",
        "changes": "changes requested",
        "feedback": "feedback received",
    }[body.decision]
    if body.decision == "accept":
        db.add(
            Approval(
                version_id=v.id,
                role="Client",
                actor=body.actor,
                feedback=body.feedback,
                link_id=link.id,
            )
        )
    if body.decision != "feedback":
        link.state = "used"
    event(db, r, action, body.actor, body.feedback, v)
    db.commit()
    return display(link, v, action, "Your response was recorded for this version.")


def export(db, v, fmt):
    rows = approvals(db, v)
    check(len(rows) == 2, "Both approvals are required for this export.")
    data = dict(v.shared)
    data["Approval record"] = (
        f"Scope v{v.number} · Mutually approved\n"
        + "\n".join(f"{a.role} · {a.actor} · {stamp(a.created_at).isoformat()}" for a in rows)
        + "\nSelf-reported names. Scope acknowledgement only, not a verified signature or legal agreement."
    )
    if fmt == "pdf":
        content = pdf(data, [], f"APPROVED SCOPE    /    V{v.number}")
    else:
        content = "\n\n".join(
            "## " + k + "\n\n" + "\n".join("    " + line for line in safe(val).splitlines())
            for k, val in data.items()
        )
    return Response(
        content,
        media_type="application/pdf" if fmt == "pdf" else "text/markdown",
        headers={
            "Content-Disposition": f'attachment; filename="BriefReady-approved-v{v.number}.{fmt}"'
        },
    )
