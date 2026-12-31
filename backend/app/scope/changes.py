from sqlalchemy import select

from app.models.scope import ChangeRequest
from app.scope.core import baseline, check, event, key, timeline, version
from app.scope.jobs import job, target
from app.scope.versions import active, draft
from app.services.decisions import item_for
from app.services.studies import lookup, outdated

NEXT = {
    "draft": ["under review", "rejected", "superseded"],
    "under review": ["clarification required", "proposed", "rejected", "superseded"],
    "clarification required": ["under review", "rejected", "superseded"],
    "proposed": ["accepted", "rejected", "clarification required", "superseded"],
    "accepted": ["applied", "superseded"],
}


def attach(db, p, r, c, id):
    s = lookup(db, r, key(id))
    check(
        s.kind == "simulation" and s.status == "completed" and not outdated(db, p, r, s),
        "Choose a current Ripple simulation.",
    )
    report = s.result["report"]
    c.simulation_id = s.id
    estimate = " · ".join(
        "–".join(report[field]) + " " + unit
        for field, unit in [
            ("hours", "hours"),
            ("cost", report["currency"]),
            ("days", "working days"),
        ]
        if report[field]
    )
    c.data = {
        **c.data,
        "simulation": dict(
            description=s.options["simulation"]["description"],
            report=report,
            target=s.options["simulation"]["target"],
        ),
        "estimate": estimate,
    }
    s.saved = True


def create(db, p, r, b):
    s = job(db, r, b.study_id)
    check(s.kind == "shield" and s.status == "completed" and s.answer_version == r.answer_version)
    x = item_for(s, b.subject)
    v, approved = target(db, p, s.options["version"])
    check(approved == s.options["approved"])
    if b.operation != "add":
        check(
            b.target in v.snapshot["requirements"], "Select a requirement from this version.", 422
        )
    existing = db.scalar(
        select(ChangeRequest).where(
            ChangeRequest.study_id == s.id, ChangeRequest.subject == b.subject
        )
    )
    if existing:
        return existing
    c = ChangeRequest(
        run_id=r.id,
        version_id=v.id,
        study_id=s.id,
        subject=b.subject,
        status="draft",
        data=dict(
            requested_by=b.requested_by,
            reason=b.reason,
            wording=b.wording,
            operation=b.operation,
            target=b.target,
            original=x["excerpt"],
            classification=x["classification"],
            approved=approved,
            delivery=b.delivery,
            number=v.number,
        ),
    )
    if b.simulation_id:
        attach(db, p, r, c, b.simulation_id)
    db.add(c)
    db.flush()
    event(db, r, "draft", b.requested_by, b.reason, v, c)
    return c


def transition(db, p, r, c, b):
    if c.status == "applied" and b.status == "applied":
        return c
    check(
        b.revision == c.revision and b.status in NEXT.get(c.status, []),
        "The change has moved on or this transition is unavailable.",
    )
    v = version(db, p, c.version_id)
    if b.status in ("accepted", "applied"):
        check(b.confirm, "Explicit confirmation is required.", 422)
    if b.simulation_id:
        check(c.status != "accepted", "Do not change the estimate after acceptance.")
        attach(db, p, r, c, b.simulation_id)
    if b.status == "applied":
        base = baseline(db, p)
        check(
            (not base or base.id == v.id)
            and db.scalar(timeline(p)).id == v.id
            and active(db, p, r, v),
            "The baseline or working draft changed. Recompare and review.",
        )
        if c.simulation_id:
            attach(db, p, r, c, c.simulation_id)
        v = draft(db, p, r, v, b.actor, c.data["reason"], c)
        c.result_id = v.id
    c.status = b.status
    event(db, r, b.status, b.actor, b.note, v, c)
    return c
