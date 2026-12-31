"""Human review with append-only audit history. AI results cannot call these actions."""

from copy import deepcopy

from fastapi import HTTPException
from sqlalchemy import select

from app.agents.intake import normalized
from app.agents.questions import equivalent
from app.models.analysis import Inquiry, Requirement
from app.models.intelligence import Decision, PromptLink
from app.models.project import utcnow
from app.schemas.intelligence import ResultSet
from app.services.documents import get_doc
from app.services.records import rows


def log(db, s, subject, action, note="", **details):
    s.updated_at = utcnow()
    db.add(Decision(study_id=s.id, subject=subject, action=action, note=note, details=details))


def item_for(s, subject):
    if s.kind == "simulation":
        questions = s.result["explanation"]["questions"]
        if subject not in [str(i) for i in range(len(questions))]:
            raise HTTPException(404, "No such question")
        target = s.options["simulation"]["target"]
        return {"question": questions[int(subject)], "requirement_ids": [target]}
    group = {"time": "risks", "dual": "gaps", "graph": "edges"}.get(s.kind, "items")
    obj = next((i for i in s.result[group] if i["id"] == subject), None)
    if not obj:
        raise HTTPException(404, "Finding not found")
    return obj


def decide(db, s, body):
    item = item_for(s, body.subject)
    action = body.action
    note = body.note
    allowed = {
        "time": {"acknowledged", "mitigated", "open"},
        "dual": {"proposed", "rejected", "open"},
        "graph": {"edit", "confirm", "reject", "restore"},
    }
    if action not in allowed.get(s.kind, set()):
        raise HTTPException(422, "Invalid review action for this analysis")
    if action in ("mitigated", "proposed", "edit") and not note:
        raise HTTPException(422, "Enter the decision or explanation")
    previous = deepcopy(item)
    if s.kind == "graph":
        if action == "edit":
            if not body.relation or len(note) > 600:
                raise HTTPException(422, "Choose a relationship and use 600 characters or fewer")
            a, b = item["source"], item["target"]
            if body.reverse:
                a, b = b, a
            if any(
                e["source"] == a
                and e["target"] == b
                and e["relation"] == body.relation
                and e["id"] != item["id"]
                for e in s.result["edges"]
            ):
                raise HTTPException(409, "That relationship already exists.")
            patch = dict(
                source=a,
                target=b,
                relation=body.relation,
                explanation=note,
                provenance="reviewer",
                status="suggested",
            )
        else:
            patch = dict(
                status={"confirm": "confirmed", "reject": "rejected", "restore": "suggested"}[
                    action
                ]
            )
    else:
        patch = dict(status=action, note=note)
    change_result(s, body.subject, patch)
    log(db, s, body.subject, action, note, before=previous, after=patch)


def change_result(s, subject, patch):
    group = {"time": "risks", "dual": "gaps", "graph": "edges"}[s.kind]
    data = deepcopy(s.result)
    for i in data[group]:
        if i["id"] == subject:
            i.update(patch)
    s.result = ResultSet.model_validate(data).model_dump()


def add_question(db, r, s, subject):
    if s.kind == "graph":
        raise HTTPException(422, "Select a simulation question.")
    item = item_for(s, subject)
    current = db.scalar(
        select(PromptLink).where(PromptLink.study_id == s.id, PromptLink.subject == subject)
    )
    if current:
        return db.get(Inquiry, current.question_id), True
    questions = rows(db, Inquiry, r)
    text = item["question"]
    refs = item["requirement_ids"]
    q = next(
        (
            x
            for x in questions
            if normalized(x.text) == normalized(text) or equivalent(x.text, text)
        ),
        None,
    )
    reused = q is not None
    if not q:
        if len(questions) >= 64:
            raise HTTPException(409, "Interview limit reached.")
        # A new question is a distinct open decision. Its answer cannot replace a core fact.
        position = len(rows(db, Requirement, r))
        f = Requirement(
            run_id=r.id, category="missing", kind="functional", text=text, position=position
        )
        db.add(f)
        db.flush()
        q = Inquiry(
            run_id=r.id,
            requirement_id=f.id,
            position=len(questions),
            text=text,
            priority={"critical": "high", "high": "high", "low": "low"}.get(
                item.get("severity", item.get("priority")), "medium"
            ),
            category="features",
        )
        db.add(q)
        db.flush()
        get_doc(db, r).answer_version = -1
    db.add(
        PromptLink(
            study_id=s.id,
            subject=subject,
            question_id=q.id,
            origin=s.kind,
            requirement_ids=refs,
            created_question=not reused,
        )
    )
    log(db, s, subject, "question", text, question_id=str(q.id), reused=reused)
    r.updated_at = utcnow()
    db.flush()
    return q, reused
