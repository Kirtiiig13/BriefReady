"""Immutable evidence snapshots. A change draft overlays the preserved source record."""

from copy import deepcopy
from uuid import uuid4

from sqlalchemy import select

from app.models.intelligence import Checklist, Study
from app.models.scope import Approval, ReviewLink, ScopeEvent, ScopeVersion
from app.scope.core import (
    EXTRAS,
    REQUIRED,
    anchor,
    check,
    event,
    latest,
    present,
    project_items,
    timeline,
    version,
)
from app.services.documents import get_doc, save_revision
from app.services.records import stamp
from app.services.studies import capture


def approvals(db, v):
    return db.scalars(
        select(Approval).where(Approval.version_id == v.id).order_by(Approval.created_at)
    ).all()


def requested(db, v):
    return (
        db.scalar(
            select(ScopeEvent.id).where(
                ScopeEvent.version_id == v.id, ScopeEvent.action == "changes requested"
            )
        )
        is not None
    )


def active(db, p, r, v):
    return (
        v.run_id == r.id
        and p.version == r.project_version
        and db.scalar(timeline(p)).id == v.id
        and v.anchor == anchor(db, p, r)
    )


def record(db, p, r, actor, reason, origin, snapshot, shared, parent):
    prev = db.scalar(timeline(p))
    if prev:
        for link in db.scalars(
            select(ReviewLink).where(ReviewLink.version_id == prev.id, ReviewLink.state == "active")
        ):
            link.state = "superseded"
            event(db, r, "link superseded", actor, v=prev)
    v = ScopeVersion(
        run_id=r.id,
        project_id=p.id,
        revision_id=latest(db, r).id,
        actor=actor,
        reason=reason,
        origin=origin,
        parent=parent,
        anchor=anchor(db, p, r),
        number=prev.number + 1 if prev else 1,
        snapshot=snapshot,
        shared=shared,
    )
    db.add(v)
    db.flush()
    event(db, r, origin, actor, reason, v)
    return v


def freeze(db, p, r, b):
    prev = db.scalar(timeline(p))
    check((b.parent or "") == str(prev.id if prev else ""))
    check(
        get_doc(db, r).answer_version == r.answer_version,
        "Regenerate the brief from current evidence first.",
    )
    raw = capture(db, r)
    rev = latest(db, r)
    shared = present(db, r, rev)
    check(
        set(b.omit) <= set(shared) - REQUIRED and set(b.extras) <= EXTRAS,
        "Unsupported selection",
        422,
    )
    shared = {k: v for k, v in shared.items() if k not in b.omit}
    shared.update({k: v for k, v in b.extras.items() if v})
    priorities = {q["requirement_id"]: q["priority"] for q in raw["questions"]}
    if prev and prev.run_id == r.id:
        priorities.update({k: i["priority"] for k, i in prev.snapshot["requirements"].items()})
    facts = {
        f["id"]: dict(
            text=f["text"],
            category=f["category"],
            kind=f["kind"],
            priority=b.priorities.get(f["id"], priorities.get(f["id"], "medium")),
        )
        for f in raw["facts"]
        if f["category"] != "suggested"
    }
    check(set(b.priorities) <= set(facts), "Unknown requirement", 422)
    items = project_items(db, r)
    checklist = db.scalar(select(Checklist).where(Checklist.run_id == r.id))
    refs = {
        str(s.id): dict(kind=s.kind, revision=s.revision)
        for s in db.scalars(select(Study).where(Study.run_id == r.id, Study.status == "completed"))
    }
    snap = dict(
        requirements=facts,
        source=r.original_request,
        version=r.project_version,
        brief=rev.sections,
        revision=rev.version,
        edited=rev.edited,
        items=items,
        checklist=checklist.items if checklist else [],
        evidence=raw,
        studies=refs,
    )
    # Preserve structured amendment rows when saving another view of that revision.
    if prev and prev.run_id == r.id and prev.snapshot.get("amendments"):
        old = prev.snapshot
        historical = {i["id"] for i in old["evidence"]["facts"] if i["category"] != "suggested"}
        for removed in historical - set(old["requirements"]):
            facts.pop(removed, None)
        for id, item in old["requirements"].items():
            if item["kind"] == "change":
                facts[id] = deepcopy(item)
        snap["requirements"] = facts
        for id, priority in b.priorities.items():
            if id in snap["requirements"]:
                snap["requirements"][id]["priority"] = priority
        snap["amendments"] = prev.snapshot["amendments"]
        for k in ("Change history", "Scope amendment"):
            if k in prev.shared:
                shared[k] = prev.shared[k]
    return record(
        db,
        p,
        r,
        b.actor,
        b.reason,
        "updated" if prev else "initial",
        snap,
        shared,
        prev.id if prev else None,
    )


def draft(db, p, r, base, actor, reason, change=None):
    snap = deepcopy(base.snapshot)
    shared = deepcopy(base.shared)
    sections = snap["brief"]
    action = "restored"
    if change:
        action = "change"
        d = change.data
        target = d["target"]
        op = d["operation"]
        facts = snap["requirements"]
        label = d["wording"]
        if op != "add":
            check(target in facts, "The target is no longer in scope.")
            old = facts.pop(target)
            label = old["text"] + " → " + label
        if op != "remove":
            facts[target if op == "modify" else str(uuid4())] = dict(
                text=d["wording"], category="proposed", kind="change", priority="medium"
            )
        line = f"{op.upper()} · {label}"
        if d.get("delivery"):
            line += "\nDelivery impact · " + d["delivery"]
        if d.get("estimate"):
            line += "\nEstimate only · " + d["estimate"]
        snap.setdefault("amendments", []).append(line)
        shared["Scope amendment"] = (
            "These changes take precedence over earlier wording.\n" + "\n".join(snap["amendments"])
        )
        sections["Scope boundaries"] = base.snapshot["brief"]["Scope boundaries"] + "\n" + line
        # The shared amendment already contains the delta. Do not duplicate it in boundaries.
    r.answer_version += 1
    save_revision(db, r, sections, "user", list(sections))
    snap["revision"] = latest(db, r).version
    snap["edited"] = list(sections)
    return record(db, p, r, actor, reason, action, snap, shared, base.id)


def groups(v):
    s = v.snapshot
    f = s["requirements"]
    mapping = {
        "Requirements": {k: a["text"] for k, a in f.items()},
        "Classification": {k: a["category"] for k, a in f.items()},
        "Priority": {k: a["priority"] for k, a in f.items()},
        "Brief": s["brief"],
        "Shared scope": v.shared,
        "Source": {"Request": s["source"]},
        "Deliverables": {
            line.strip(): line for line in s["brief"]["Deliverables"].splitlines() if line.strip()
        },
        "Checklist": {i["label"]: i for i in s["checklist"]},
    }
    for k, name in [("owners", "Responsibilities"), ("criteria", "Acceptance criteria")]:
        mapping[name] = {
            i["id"]: {
                a: b
                for a, b in i.items()
                if b and a not in ("id", "source", "created_at", "revision", "kind", "requirement")
            }
            for i in s["items"]
            if i["kind"] == k
        }
    return mapping


def compare(db, p, left, right):
    a, b = version(db, p, left), version(db, p, right)
    x, y = groups(a), groups(b)
    changes = []
    for group, first in x.items():
        last = y[group]
        for k in sorted(set(first) | set(last)):
            if first.get(k) == last.get(k):
                continue
            kind = "added" if k not in first else "removed" if k not in last else "modified"
            if group in ("Classification", "Priority") and kind != "modified":
                continue
            title = (
                b.snapshot["requirements"].get(k) or a.snapshot["requirements"].get(k) or {}
            ).get("text", k)
            changes.append(
                dict(group=group, key=title, kind=kind, before=first.get(k), after=last.get(k))
            )
    return dict(left=a.number, right=b.number, changes=changes)


def approval_data(a):
    return dict(
        actor=a.actor, role=a.role, feedback=a.feedback, created_at=stamp(a.created_at).isoformat()
    )
