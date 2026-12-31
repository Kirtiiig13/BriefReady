from datetime import timezone

from sqlalchemy import select

from app.agents.contracts import BriefGenerator
from app.agents.decisions import (
    clauses,
    decision_text,
    deferred,
    responsibility,
    sections_for,
    tentative,
)
from app.agents.intake import vague
from app.models.analysis import Answer, Citation, Inquiry, Requirement
from app.models.intelligence import PromptLink, Study
from app.services.composition import compose
from app.services.documents import BriefWriter, get_doc, revisions, save_revision


def stamp(t):
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def meta(run, project):
    return dict(
        id=run.id,
        project_id=run.project_id,
        project_version=run.project_version,
        status=run.status,
        error=run.error,
        created_at=stamp(run.created_at),
        updated_at=stamp(run.updated_at),
        sequence=run.sequence,
        provider=run.provider,
        model=run.model,
        outdated=run.project_version != project.version,
    )


def rows(db, cls, run):
    return db.scalars(
        select(cls).where(cls.run_id == run.id).order_by(cls.created_at, cls.id)
    ).all()


def resolve(db, run):
    """Derive current findings from immutable originals and the last answer to each question."""
    answers = rows(db, Answer, run)
    last = {a.question_id: a for a in sorted(answers, key=lambda a: a.version)}
    origins = {}
    for link in db.scalars(
        select(PromptLink).join(Study).where(Study.run_id == run.id).order_by(PromptLink.created_at)
    ):
        origins.setdefault(link.question_id, []).append(
            dict(
                origin=link.origin,
                study_id=link.study_id,
                subject=link.subject,
                requirement_ids=link.requirement_ids,
                created=link.created_question,
            )
        )
    questions = []
    for q in sorted(rows(db, Inquiry, run), key=lambda q: q.position):
        a = last.get(q.id)
        settled = bool(
            a
            and q.state == "answered"
            and a.client_confirmed
            and not q.conflict
            and not vague(a.text)
            and any(
                not tentative(part) and (not deferred(part) or responsibility(part))
                for part in clauses(a.text)
            )
        )
        reply = (
            None
            if not a
            else dict(
                id=a.id,
                text=a.text,
                version=a.version,
                client_confirmed=a.client_confirmed,
                reviewed=a.reviewed,
            )
        )
        questions.append(
            dict(
                id=q.id,
                sources=origins.get(q.id, []),
                requirement_id=q.requirement_id,
                parent_id=q.parent_id,
                category=q.category,
                text=q.text,
                priority=q.priority,
                state=q.state,
                answer=reply,
                previous_text=next(
                    (
                        v.text
                        for v in answers
                        if a and v.question_id == q.id and v.version == a.version - 1
                    ),
                    None,
                ),
                conflict=q.conflict,
                settled=settled,
                followup_note=q.followup_note,
                reviewed_version=q.reviewed_version,
            )
        )
    refs = rows(db, Citation, run)
    active = {a.id: a for a in last.values()}
    findings = []
    for f in sorted(rows(db, Requirement, run), key=lambda f: f.position):
        linked = [q for q in questions if q["requirement_id"] == f.id]
        citations = [
            dict(
                quote=c.quote,
                start=c.start,
                end=c.end,
                source_type=c.source_type,
                source_version=c.source_version,
                answer_id=c.answer_id,
                requirement_id=c.requirement_id,
                client_confirmed=active[c.answer_id].client_confirmed
                if c.answer_id
                else f.category == "confirmed",
            )
            for c in refs
            if c.requirement_id == f.id and (not c.answer_id or c.answer_id in active)
        ]
        category = f.category
        warning = f.warning
        text = f.text
        conflicts = [q["conflict"] for q in linked if q["conflict"]]
        if conflicts:
            category = "unclear" if citations else f.category
            warning = conflicts[0]
        elif linked and linked[0]["settled"]:
            category = "confirmed"
            warning = None
            # Interview text remains accessible via question IDs and unmodified answer citations.
            text = "\n".join(decision_text(q["answer"]["text"]) for q in linked if q["settled"])
        elif linked and linked[0]["answer"] and linked[0]["answer"]["client_confirmed"]:
            category = "unclear"
            warning = "The answer still needs a precise decision."
        roles = set()
        if category == "confirmed":
            statements = [(q["answer"]["text"], q) for q in linked if q["settled"]] or [
                (f.text, None)
            ]
            for statement, question in statements:
                for part in clauses(statement):
                    roles.update(sections_for(part, f.kind, question))
            if roles == {"pending"}:
                category = "unclear"
                warning = "The decision is still pending."
        order = (
            "budget",
            "timeline",
            "responsibility",
            "acceptance",
            "integration",
            "non-functional",
            "boundary",
            "constraint",
            "objective",
            "functional",
            "deliverable",
            "dependency",
        )
        display_kind = next((r for r in order if r in roles), f.kind)
        findings.append(
            dict(
                id=f.id,
                category=category,
                initial_category=f.category,
                kind=display_kind,
                original_kind=f.kind,
                roles=sorted(roles),
                text=text,
                initial_text=f.text,
                warning=warning,
                evidence=citations,
            )
        )
    return findings, questions


def regenerate(db, run):
    findings, questions = resolve(db, run)
    writer: BriefGenerator = BriefWriter()
    result = writer.draft_sections(run.title, findings, questions)
    from app.scope.core import extend

    save_revision(db, run, extend(db, run, result), "generated", [])


def snapshot(db, run, project):
    data = meta(run, project)
    data.update(original_request=run.original_request, findings=[], questions=[], brief=None)
    if run.status != "completed":
        return data
    data["findings"], data["questions"] = resolve(db, run)
    doc = get_doc(db, run)
    if doc:
        saved = revisions(db, doc)
        latest = saved[0]
        sources = {}
        # Never attach newer facts to an old document or to a manually rewritten section.
        if doc.answer_version == run.answer_version:
            preview = compose(run.title, data["findings"], data["questions"])
            sources = {
                k: refs
                for k, refs in preview.sources.items()
                if k not in latest.edited and latest.sections.get(k) == preview.sections[k]
            }
        data["brief"] = dict(
            sources=sources,
            revision=doc.revision,
            needs_update=doc.answer_version != run.answer_version,
            revisions=[
                dict(
                    version=v.version,
                    origin=v.origin,
                    edited=v.edited,
                    sections=v.sections,
                    created_at=stamp(v.created_at),
                )
                for v in saved
            ],
        )
    return data


def store_result(db, run, items, questions):
    records = []
    for i, item in enumerate(items):
        f = Requirement(
            position=i,
            run_id=run.id,
            text=item.text,
            kind=item.kind,
            category=item.category,
            warning=item.warning,
        )
        db.add(f)
        db.flush()
        records.append(f)
        for ev in item.evidence:
            db.add(
                Citation(
                    run_id=run.id,
                    requirement_id=f.id,
                    source_type="request",
                    source_version=ev.version,
                    start=ev.start,
                    end=ev.end,
                    quote=ev.quote,
                )
            )
    for i, q in enumerate(questions):
        db.add(
            Inquiry(
                run_id=run.id,
                requirement_id=records[q.relates_to[0]].id,
                position=i,
                text=q.text,
                priority=q.priority,
                category=q.category,
            )
        )
    db.flush()
    regenerate(db, run)
