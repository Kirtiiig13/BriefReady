"""Evidence-based editorial projection for both existing and newly saved analyses."""

import re
from collections import defaultdict
from dataclasses import dataclass

from app.agents.decisions import (
    capability,
    clauses,
    decision_text,
    display_phrase,
    has,
    missing_details,
    plain,
    reminder,
    sections_for,
)
from app.agents.questions import equivalent

EMPTY = "To be confirmed"
SECTIONS = (
    "Project title",
    "Project overview",
    "Project objectives",
    "Confirmed requirements",
    "Functional requirements",
    "Non-functional requirements",
    "Deliverables",
    "Scope boundaries",
    "Proposed responsibilities",
    "Dependencies and integrations",
    "Budget",
    "Timeline",
    "Acceptance criteria",
    "Unresolved questions",
    "Pending information",
    "Optional AI suggestions",
    "Unconfirmed working notes",
)
(
    TITLE,
    OVERVIEW,
    GOALS,
    CONFIRMED,
    FUNCTIONS,
    QUALITIES,
    OUTPUTS,
    BOUNDS,
    OWNERS,
    CONNECTIONS,
    BUDGET,
    SCHEDULE,
    ACCEPT,
    OPEN,
    PENDING,
    IDEAS,
    NOTES,
) = SECTIONS
BY_ROLE = {
    "functional": FUNCTIONS,
    "non-functional": QUALITIES,
    "objective": GOALS,
    "acceptance": ACCEPT,
    "constraint": BOUNDS,
    "boundary": BOUNDS,
    "dependency": CONNECTIONS,
    "integration": CONNECTIONS,
    "responsibility": OWNERS,
    "budget": BUDGET,
    "timeline": SCHEDULE,
    "deliverable": OUTPUTS,
    "pending": PENDING,
}


@dataclass
class Composition:
    sections: dict[str, str]
    sources: dict[str, list[dict]]


def mission(value):
    """Rewrite an explicit build request, preserving the exact product and all qualifications."""
    value = plain(value)
    pattern = r"^(?:i|we) (?:need|want|would like) ((?:a|an|the) .+)$"
    m = re.match(pattern, value, re.I)
    return (
        "Build " + m[1].rstrip(".") + "."
        if m
        and has(
            r"\b(?:application|app|website|dashboard|portal|system|store|shop|site|platform|tool)\b",
            m[1],
        )
        else value
    )


def compact_criterion(text):
    # Keep the acceptance test intact in its own section. Extract only explicit capabilities.
    m = re.fullmatch(
        r"(Customers|Users|Admins|Administrators|Visitors|Members) must (?:be able to |successfully )?(.+)",
        text,
        re.I,
    )
    if m:
        return "Enable " + m[1].lower() + " to " + m[2]
    return text


def timeline_line(text):
    m = re.fullmatch(
        r"(?:the )?(?:project|development|work|website) should be (?:completed|delivered|finished) within (\d+\s+(?:weeks?|days?|months?))\.?",
        text,
        re.I,
    )
    if m:
        return "Target duration — " + m[1]
    if re.fullmatch(r"There is no fixed (?:external )?launch date\.?", text, re.I):
        return (
            "No fixed external launch date."
            if "external" in text.lower()
            else "No fixed launch date."
        )
    return text


def compose(title, findings, questions):
    """No LLM call here. Regeneration never transmits interview content to another service."""
    lines = defaultdict(list)
    seen = defaultdict(set)
    sources = defaultdict(list)

    def put(section, text, f=None, q=None):
        value = plain(text)
        if not value:
            return
        if f:
            source = {"requirement_id": f["id"], "question_id": q["id"] if q else None}
            if source not in sources[section]:
                sources[section].append(source)
        token = value.casefold().rstrip(".")
        if token in seen[section]:
            return
        seen[section].add(token)
        lines[section].append(value)

    put(TITLE, title)
    goals = []
    features = []
    timeline = []
    scope = []
    for f in findings:
        state = f["category"]
        linked = [q for q in questions if q["requirement_id"] == f["id"]]
        if state == "suggested":
            put(IDEAS, f["initial_text"], f)
        if state in ("missing", "unclear"):
            if f["warning"]:
                put(PENDING, f["initial_text"] + " — " + f["warning"], f)
            else:
                put(PENDING, f["initial_text"], f)
        for q in linked:
            if not q["settled"]:
                if q.get("conflict") or not any(
                    equivalent(reminder(q), old) for old in lines[OPEN]
                ):
                    put(OPEN, reminder(q), f, q)
                if q["answer"]:
                    put(NOTES, q["answer"]["text"], f, q)
                if q.get("parent_id"):
                    put(PENDING, reminder(q), f, q)
        if state != "confirmed":
            continue
        # Read settled answers separately, never concatenate an interview prompt and a commitment.
        items = [(q["answer"]["text"], q) for q in linked if q["settled"] and q["answer"]]
        if not items and f["initial_category"] == "confirmed":
            items = [(f["initial_text"], None)]
        for raw, q in items:
            question = q["text"] if q else ""
            for gap in missing_details(raw, question):
                put(PENDING, gap, f, q)
            for sentence in clauses(raw):
                roles = sections_for(sentence, f.get("original_kind", f["kind"]), q)
                val = decision_text(sentence)
                if not roles or roles == {"pending"}:
                    put(PENDING, val, f, q)
                    continue
                if "objective" in roles:
                    val = mission(val)
                    goals.append((val, f, q))
                if "timeline" in roles:
                    timeline.append((timeline_line(val), f, q))
                    continue
                # Commercial terms, ownership and acceptance have their own dedicated sections.
                if roles & {
                    "functional",
                    "non-functional",
                    "integration",
                    "deliverable",
                    "objective",
                    "dependency",
                }:
                    summary = compact_criterion(val) if "acceptance" in roles else val
                    scope.append((summary, f, q))
                for role in sorted(roles):
                    target = BY_ROLE.get(role)
                    if not target:
                        continue
                    value = val
                    if role == "functional" and "acceptance" in roles:
                        value = compact_criterion(val)
                    if role == "functional" and not q and len(value.split()) <= 8:
                        features.append((value, f, q))
                    if role == "functional":
                        value = capability(value)
                    if role == "deliverable":
                        value = display_phrase(value)
                    put(target, value, f, q)
    # Show the core scope once. Longer interview decisions appear in their own typed
    # sections, with original citations available from the section evidence controls.
    core = [item for item in scope if item[2] is None or len(item[0].split()) <= 4]
    for value, f, q in core or scope:
        put(CONFIRMED, display_phrase(value), f, q)
    # Suppress equivalent preferences, keeping a firm deadline distinct from a target.
    words = "zero one two three four five six seven eight nine ten eleven twelve".split()

    def duration(s):
        match = re.search(r"\b(\d+|" + "|".join(words) + r")[ -](week|day|month)s?\b", s, re.I)
        if match:
            n = match[1].lower()
            return (
                int(n) if n.isdigit() and len(n) < 6 else words.index(n) if n in words else n,
                match[2].lower(),
            )

    targets = {duration(t) for t, _, _ in timeline if t.startswith("Target duration")}
    for val, f, q in timeline:
        if duration(val) in targets and re.fullmatch(
            r"(?:The )?[\w -]+ timeline is preferred\.?", val, re.I
        ):
            continue
        put(SCHEDULE, val, f, q)
    if goals:
        first, source, question = goals[0]
        overview = first
        # Only join short source fragments to a build goal. Do not invent a project description.
        extras = [
            (t, f, q)
            for t, f, q in features
            if t.casefold().strip(".") not in first.casefold()
            and not has(
                r"[.!?]$|^(?:no|not|without|do|should|must|we|i|build|provide|allow|enable|support)\b",
                t,
            )
        ]
        if (
            first.startswith("Build ")
            and extras
            and len(first) < 150
            and not has(r"\bwith\b", first)
        ):
            bits = [x[0] for x in extras[:3]]
            joined = (
                " and ".join(bits) if len(bits) < 3 else ", ".join(bits[:-1]) + " and " + bits[-1]
            )
            overview = first.rstrip(".") + " with " + joined + "."
            for _, f, q in extras[:3]:
                put(OVERVIEW, overview, f, q)
        put(OVERVIEW, overview, source, question)
    elif lines[OUTPUTS] or lines[FUNCTIONS]:
        section = OUTPUTS if lines[OUTPUTS] else FUNCTIONS
        put(OVERVIEW, lines[section][0])
        sources[OVERVIEW] = sources[section][:1]
    sections = {}
    for key in SECTIONS:
        current = lines[key]
        if not current:
            sections[key] = "None recorded" if key in (OPEN, PENDING, IDEAS, NOTES) else EMPTY
        elif len(current) == 1:
            sections[key] = current[0]
        else:
            sections[key] = "\n".join("• " + line for line in current)
    return Composition(sections, dict(sources))
