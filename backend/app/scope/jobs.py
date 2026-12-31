from copy import deepcopy
from uuid import uuid4

from sqlalchemy import select

from app.api.analysis import limit
from app.core.config import settings
from app.models.intelligence import Study
from app.models.project import utcnow
from app.schemas.intelligence import ResultSet
from app.schemas.scope import KINDS
from app.scope.core import (
    PRIVATE,
    baseline,
    check,
    key,
    latest,
    project_items,
    recent,
    resources,
    version,
    write_item,
)
from app.scope.readiness import assess, eligible
from app.services import providers
from app.services.decisions import add_question, item_for, log
from app.services.documents import get_doc
from app.services.studies import PENDING, capture, expire, worker


def job(db, r, id):
    s = db.get(Study, key(id))
    check(s and s.run_id == r.id and s.kind in KINDS[:-1], "Job not found", 404)
    return s


def target(db, p, id):
    v = baseline(db, p)
    check(not v or str(v.id) == id, "Select the latest approved baseline.")
    return v or version(db, p, id), bool(v)


def time_study(db, r):
    t = recent(db, r, "time")
    return t if t and t.inputs.get("resources", []) == resources(db, r) else None


def stale(db, p, r, s):
    if s.kind == "time":
        return s.inputs.get("resources", []) != resources(db, r)
    if s.kind == "stress":
        t = time_study(db, r)
        return (
            get_doc(db, r).answer_version != r.answer_version
            or s.options["brief"] != get_doc(db, r).revision
            or s.options["time"] != str(t.id if t else "")
        )
    if s.kind == "shield":
        v = baseline(db, p)
        return bool(v) != s.options["approved"] or bool(v and str(v.id) != s.options["version"])
    if s.kind == "explain":
        return (
            assess(db, p, r, capture(db, r), s.options["exclusions"])["signature"]
            != s.options["signature"]
        )
    return False


def prepare(db, p, r, b, owner, tasks):
    kind = b.kind
    inputs = capture(db, r)
    opts = {}
    payload = {}
    if kind == "shield":
        check(b.version_id and b.request, "Select a version and paste the new client message.", 422)
        v, approved = target(db, p, b.version_id)
        opts.update(version=str(v.id), approved=approved, number=v.number, message=b.request)
        lines = [
            dict(index=n, text=line)
            for n, line in enumerate(
                k + ": " + line
                for k, val in v.shared.items()
                for line in val.splitlines()
                if line.strip()
            )
        ]
        payload = dict(message=b.request, lines=lines)
    elif kind == "stress":
        doc = get_doc(db, r)
        check(doc.answer_version == r.answer_version, "Regenerate your brief first.")
        t = time_study(db, r)
        opts.update(brief=doc.revision, time=str(t.id if t else ""))
        inputs["risk_refs"] = t.result["risks"] if t else []
        payload = dict(
            brief={k: v for k, v in latest(db, r).sections.items() if k not in PRIVATE},
            risks=[
                dict(index=i, name=x["name"], description=x["description"])
                for i, x in enumerate(inputs["risk_refs"])
            ],
        )
    elif kind == "criteria":
        existing = {
            i["requirement"]
            for i in project_items(db, r)
            if i["kind"] == kind and i["status"] != "rejected"
        }
        ids = [
            n
            for n, f in enumerate(inputs["facts"])
            if eligible(f) and (not b.missing_only or f["id"] not in existing)
        ]
        check(ids, "No matching confirmed requirements. Check Requirements or generate for all.")
        opts["eligible"] = ids
        payload["eligible"] = ids
    elif kind == "explain":
        previous = recent(db, r, "readiness")
        state = assess(db, p, r, inputs, previous.options if previous else {})
        opts.update(signature=state["signature"], exclusions=state["exclusions"])
        payload["assessment"] = {
            k: state[k] for k in ("score", "level", "provisional", "dimensions", "tips")
        }
    inputs["payload"] = payload
    old = db.scalar(select(Study).where(Study.run_id == r.id, Study.slot == kind))
    if old:
        expire(db, old)
    if old and old.status in PENDING:
        check(
            old.options == opts and old.answer_version == r.answer_version,
            "This tool is already running.",
        )
        return old
    done = recent(db, r, kind)
    if done and not b.regenerate and done.options == opts and not stale(db, p, r, done):
        return done
    providers.config()
    limit(owner)
    s = Study(
        run_id=r.id,
        kind=kind,
        answer_version=r.answer_version,
        slot=kind,
        status="queued",
        provider=settings.ai_provider,
        model=settings.ai_model,
        inputs=inputs,
        options=opts,
    )
    db.add(s)
    db.commit()
    tasks.add_task(worker, s.id)
    return s


def graph_add(db, r, item):
    g = recent(db, r, "graph")
    check(g, "Run Requirement Ripple Effect first.")
    data = deepcopy(g.result)
    ref = item["requirement_ids"][0]
    check(any(n["id"] == ref for n in data["nodes"]), "Refresh the graph first.")
    check(
        len(data["nodes"]) < 144
        and not any(n["label"].casefold() == item["name"].casefold() for n in data["nodes"]),
        "Already in this graph or graph limit reached.",
    )
    data["nodes"].append(
        dict(
            id=item["id"],
            label=item["name"],
            kind=item["category"],
            category="suggested",
            provenance="ai",
            reason=item["relevance"],
        )
    )
    data["edges"].append(
        dict(
            id=str(uuid4()),
            source=ref,
            target=item["id"],
            requirements=[ref],
            relation="requires",
            explanation=item["relevance"],
            status="suggested",
            provenance="reviewer",
        )
    )
    g.result = ResultSet.model_validate(data).model_dump()
    log(db, g, item["id"], "hidden", item["name"])
    return str(g.id)


def decide(db, p, r, s, b):
    check(
        s.status == "completed"
        and s.kind in ("hidden", "stress", "shield")
        and s.revision == b.revision
        and s.answer_version == r.answer_version
        and not stale(db, p, r, s)
        and recent(db, r, s.kind).id == s.id
    )
    x = item_for(s, b.subject)
    a = b.action
    if a == "question":
        q, _ = add_question(db, r, s, b.subject)
        return q.id
    allowed = {
        "hidden": ("proposed", "rejected", "open", "graph", "relink", "assign"),
        "stress": ("reviewed", "mitigated", "open", "rejected"),
    }
    check(a in allowed.get(s.kind, ()), "Action unavailable", 422)
    patch = {}
    if a == "graph":
        patch["graph"] = graph_add(db, r, x)
    elif a == "relink":
        f = next(
            (
                f
                for f in capture(db, r)["facts"]
                if f["id"] == b.requirement and f["category"] != "suggested"
            ),
            None,
        )
        check(
            f and not x.get("graph") and not x.get("plan_id"),
            "Select a requirement before linking downstream work.",
            422,
        )
        patch.update(
            requirement_ids=[f["id"]],
            related=f["text"],
            evidence=[e["quote"] for e in f["evidence"]],
        )
    elif a == "assign":
        item = write_item(
            db,
            r,
            dict(
                name=x["name"],
                description=x["description"],
                priority=x["priority"],
                owner=b.owner,
                kind="owners",
                requirement=x["requirement_ids"][0],
                status="unassigned" if b.owner == "Unassigned" else "proposed",
            ),
            source=s.id,
        )
        patch["plan_id"] = str(item.id)
    else:
        check(a != "mitigated" or b.note, "Record how this risk was addressed.", 422)
        patch.update(status=a, note=b.note)
    data = deepcopy(s.result)
    next(i for i in data["items"] if i["id"] == b.subject).update(patch)
    s.result = data
    log(db, s, b.subject, a, b.note, before=x, after=patch)
    r.updated_at = utcnow()
