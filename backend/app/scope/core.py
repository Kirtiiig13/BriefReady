"""Ownership boundaries and the planning projection shared by analysis and briefing."""

import json
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select, update

from app.agents.intake import normalized
from app.models.analysis import AnalysisRun
from app.models.intelligence import Study
from app.models.project import Project
from app.models.scope import Approval, PlanItem, ScopeEvent, ScopeVersion
from app.schemas.scope import ItemData
from app.services.documents import get_doc, revisions
from app.services.records import stamp
from app.services.workspaces import digest

AGREED = ("agreed", "in progress", "completed")
PRIVATE = {"Optional AI suggestions", "Unconfirmed working notes", "Proposed responsibilities"}
EXTRAS = {"Exclusions", "Technical constraints", "Agreed risk mitigation"}
REQUIRED = {
    "Project title",
    "Open decisions",
    "Confirmed requirements",
    "Unresolved questions",
    "Pending information",
    "Scope changes",
    "Change history",
    "Scope amendment",
}


def check(condition, msg="The scope changed. Refresh before continuing.", code=409):
    if not condition:
        raise HTTPException(code, msg)


def key(v):
    try:
        return UUID(str(v))
    except ValueError:
        raise HTTPException(422, "Select a valid record") from None


def fingerprint(data):
    return digest(json.dumps(data, sort_keys=True, default=str))


def serialize(db, p, r):
    # No-op writes serialize the version check and decision on SQLite and PostgreSQL.
    for cls, row, field in ((Project, p, "version"), (AnalysisRun, r, "sequence")):
        db.execute(
            update(cls)
            .where(cls.id == row.id)
            .values(**{field: getattr(cls, field), "updated_at": cls.updated_at})
        )
        db.refresh(row)


def event(db, r, action, actor="Workspace", note="", v=None, c=None, **details):
    db.add(
        ScopeEvent(
            run_id=r.id,
            action=action,
            actor=actor,
            note=note,
            details=details,
            version_id=v.id if v else None,
            change_id=c.id if c else None,
        )
    )


def version(db, p, id):
    v = db.get(ScopeVersion, key(id))
    check(v and v.project_id == p.id, "Scope version not found", 404)
    return v


def timeline(p):
    return (
        select(ScopeVersion)
        .where(ScopeVersion.project_id == p.id)
        .order_by(ScopeVersion.number.desc())
    )


def baseline(db, p):
    return db.scalar(timeline(p).join(Approval).where(Approval.role == "Client"))


def recent(db, r, kind):
    return db.scalar(
        select(Study)
        .where(
            Study.kind == kind,
            Study.run_id == r.id,
            Study.status == "completed",
            Study.answer_version == r.answer_version,
        )
        .order_by(Study.created_at.desc())
    )


def planning(db, r):
    return db.scalars(
        select(PlanItem).where(PlanItem.run_id == r.id).order_by(PlanItem.created_at, PlanItem.id)
    ).all()


def project_items(db, r):
    return [
        dict(
            id=str(i.id),
            revision=i.revision,
            created_at=stamp(i.created_at).isoformat(),
            source=str(i.source or ""),
            **i.details,
        )
        for i in planning(db, r)
    ]


def resources(db, r):
    return [
        {
            k: i[k]
            for k in (
                "name",
                "owner",
                "missing",
                "resources",
                "dependencies",
                "status",
                "essential",
                "due",
            )
        }
        for i in project_items(db, r)
        if i["kind"] == "owners" and i["status"] != "completed"
    ]


def latest(db, r):
    d = get_doc(db, r)
    check(d, "Generate your project brief first.")
    return revisions(db, d)[0]


def anchor(db, p, r):
    d = get_doc(db, r)
    return fingerprint(
        [
            p.version,
            r.id,
            r.answer_version,
            d.revision,
            d.answer_version,
            [(i.id, i.revision) for i in planning(db, r) if i.details["status"] in AGREED],
        ]
    )


def write_item(db, r, d, item=None, source=None):
    data = ItemData.model_validate(d).model_dump()
    ident = fingerprint([data["kind"], data["requirement"], normalized(data["name"])])
    other = db.scalar(select(PlanItem).where(PlanItem.run_id == r.id, PlanItem.identity == ident))
    if source and other:
        return other
    check(not other or other == item, "That item already exists for this requirement.")
    before = item.details if item else {}
    if not item:
        item = PlanItem(run_id=r.id, kind=data["kind"], source=source)
        db.add(item)
    item.identity = ident
    item.details = data
    item.requirement_id = key(data["requirement"])
    if before.get("status") in AGREED or data["status"] in AGREED:
        get_doc(db, r).answer_version = -1
    db.flush()
    event(
        db,
        r,
        "suggested" if source else "item updated" if before else "item created",
        "AI" if source else "Workspace",
        data["name"],
        item=str(item.id),
        before=before,
        after=data,
    )
    return item


def agreed_lines(i):
    return (
        i["name"]
        + " — "
        + (
            " ".join(
                filter(
                    None,
                    [
                        i["description"],
                        i["resources"],
                        i["dependencies"],
                        "Due " + i["due"] if i["due"] else "",
                    ],
                )
            )
            if i["kind"] == "owners"
            else ("Given " + i["given"] + " · When " + i["when"] + " · Then " if i["given"] else "")
            + i["then"]
        )
        + (" · " + i["deliverable"] if i["deliverable"] else "")
    )


def extend(db, r, sections):
    for i in project_items(db, r):
        if i["status"] not in AGREED:
            continue
        owner = i["kind"] == "owners"
        k = "Proposed responsibilities" if owner else "Acceptance criteria"
        line = "• [Agreed" + (" · " + i["owner"] if owner else "") + "] " + agreed_lines(i)
        sections[k] = (
            line
            if sections[k] in ("To be confirmed", "None recorded", "")
            else sections[k] + "\n" + line
        )
    return sections


def present(db, r, rev):
    data = {k: v for k, v in rev.sections.items() if k not in PRIVATE}
    from app.services.records import resolve

    _, questions = resolve(db, r)
    remaining = [q for q in questions if not q["settled"]]
    if remaining:
        data["Open decisions"] = (
            f"{len(remaining)} unresolved interview question(s), including {sum(bool(q['conflict']) or q['priority'] == 'high' for q in remaining)} high-priority or conflicting decision(s). Approval does not supply these answers."
        )
    planned = project_items(db, r)
    for role in ("Client", "Freelancer", "Shared", "Third party"):
        values = [
            agreed_lines(i)
            for i in planned
            if i["kind"] == "owners" and i["owner"] == role and i["status"] in AGREED
        ]
        if values:
            data[role + " responsibilities"] = "\n".join("• " + v for v in values)
    return data
