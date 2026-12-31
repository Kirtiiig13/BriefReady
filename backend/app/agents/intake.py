"""At most two inference steps per new analysis. Classification, grounding and brief assembly are local."""

import json
import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.agents.contracts import Candidate, Evidence, Finding, Findings, Question, Source
from app.agents.questions import clean_question, consolidate, fallback, fold_aliases
from app.services.llm import StructuredProvider
from app.services.providers import AIError

Kind = Literal[
    "functional",
    "non-functional",
    "objective",
    "deliverable",
    "constraint",
    "budget",
    "timeline",
    "responsibility",
    "dependency",
    "design",
    "security",
    "integration",
    "acceptance",
    "boundary",
]
Topic = Literal[
    "features",
    "design",
    "budget",
    "timeline",
    "responsibilities",
    "security",
    "deliverables",
    "acceptance criteria",
    "integrations",
]
Priority = Literal["high", "medium", "low"]
Label = Annotated[str, Field(min_length=1, max_length=400)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    @field_validator("*", mode="before")
    @classmethod
    def clean(cls, v):
        if isinstance(v, str) and ("\x00" in v or re.search(r"[\ud800-\udfff]", v)):
            raise ValueError("Invalid characters")
        return v


class RawItem(Strict):
    label: Label
    kind: Kind
    status: Literal["confirmed", "unclear", "missing", "suggested"]
    quote: Annotated[str, Field(max_length=1600)]
    occurrence: Annotated[int, Field(ge=0, le=50000)]
    conflict: bool


class Extraction(Strict):
    items: list[RawItem] = Field(max_length=48)


class Ask(Strict):
    index: Annotated[int, Field(ge=0, lt=48)]
    question: Label
    priority: Priority
    category: Topic


class Interview(Strict):
    questions: list[Ask] = Field(max_length=48)


class Review(Strict):
    conflict: bool
    reason: Annotated[str, Field(max_length=360)]
    followup: Annotated[str, Field(max_length=400)]
    priority: Priority
    category: Topic


class Proposal(Candidate):
    raw: RawItem


class Tagged(Finding):
    quote: str
    occurrence: int


EXTRACT = """Extract atomic project needs and gaps, at most 36. Identify objectives, features, non-functional
needs, deliverables, constraints, budget, timeline, responsibilities, dependencies, integrations,
security, exclusions, design and acceptance criteria where relevant. Each label names a single topic.
For confirmed (explicit, precise) or unclear (vague, ambiguous or conflicting) give an EXACT, meaningful,
contiguous quote copied verbatim including relevant qualifiers, units and negation. It will itself be
the requirement shown to the user. Include enough context to stand alone. Use occurrence 0 for first
matching substring, 1 for second etc. Mark conflicting claims conflict=true on both. Do not treat a
preference, proposed option, open question or vague deadline as confirmed. Identify relevant missing
decisions and optionally a few useful ideas as suggested. Missing or suggested must have quote="" and
occurrence=0. Report each open decision once. An imprecise timeline already covers a missing launch date.
Separate a preferred target and a hard deadline only if both are meaningful independent decisions.
Use functional for features and user actions, objective for business outcomes, responsibility for
who supplies what, integration for external services, deliverable for handover items, and acceptance
for observable tests. Split combined statements into atomic quotes. Avoid coding features as objectives.
For a vague request give focused gaps rather than assumptions."""
ASK = """Write one precise, non-repetitive, actionable question for each listed unclear or missing item.
Return only indexes from the supplied data, zero based as given. Use high for blockers to scope, cost,
security or delivery, medium for important choices, low for refinements. Ask for actual decisions.
Ask one short, direct question per distinct decision. Avoid "Regarding", preambles and repeated
wording. Never ask for the same information as both a deadline and a launch date. Distinguish
a target from a hard constraint. Include the subject, avoid leading examples, and preserve explicit
qualifiers, such as a specific release or milestone. Do not propose or invent a requirement."""
REVIEW = """Evaluate the latest answer against the question, request and related recorded answers.
Indicate conflict only for incompatible statements. If conflicting give a short reason, otherwise empty.
Ask at most one NEW followup only when the response raises a necessary scope decision. Avoid repeating
any listed question. Return an empty followup for a settled answer. Do not confirm user claims."""


class Extractor:
    def __init__(self, model: StructuredProvider):
        self.model = model

    async def extract(self, source: Source) -> tuple[Proposal, ...]:
        result = await self.model.generate(instruction=EXTRACT, source=source, schema=Extraction)
        return tuple(Proposal(text=x.label.strip(), raw=x) for x in result.items if x.label.strip())


def vague(text: str):
    return bool(
        re.search(
            r"\b(asap|quickly|soon|fast|easy|modern|simple|cheap|maybe|possibly|probably|tbc|tbd|unknown|unsure|not sure|user.friendly|to be (?:decided|confirmed))\b|[?]$",
            text.strip(),
            re.I,
        )
    )


class Classifier:
    async def classify(self, source, items):
        out = []
        for p in items:
            r = p.raw
            cat = r.status
            if cat == "confirmed" and (r.conflict or vague(r.quote)):
                cat = "unclear"
            warning = (
                "Conflicting statements. Ask the client to resolve them." if r.conflict else None
            )
            out.append(
                Tagged(
                    text=p.text,
                    category=cat,
                    kind=r.kind,
                    quote=r.quote,
                    occurrence=r.occurrence,
                    warning=warning,
                )
            )
        return tuple(out)


def locate(source: Source, quote: str, occurrence: int) -> Evidence | None:
    """Half-open Python code point spans. Match overlapping occurrences, without normalization."""
    if not quote.strip() or occurrence < 0:
        return None
    start = -1
    for _ in range(occurrence + 1):
        start = source.original_request.find(quote, start + 1)
        if start < 0:
            return None
    end = start + len(quote)
    if source.original_request[start:end] != quote:
        return None
    return Evidence(start=start, end=end, quote=quote, version=source.version)


def normalized(s: str):
    return " ".join(re.findall(r"\w+", s.casefold())) or s.strip()


class Validator:
    def validate(self, source: Source, findings) -> Findings:
        valid = []
        seen = set()
        for item in findings:
            ev = (
                locate(source, item.quote, item.occurrence)
                if item.category in ("confirmed", "unclear")
                else None
            )
            if item.category in ("confirmed", "unclear") and not ev:
                continue
            # Render literal scope only. A model label cannot attach extra work to a real citation.
            if ev and item.category == "confirmed":
                prefix = source.original_request[max(0, ev.start - 90) : ev.start]
                if re.search(
                    r"\b(?:not|no|without|exclude|maybe|might|optional|never)\b[^.!?;\n]{0,60}$",
                    prefix,
                    re.I,
                ):
                    item = item.model_copy(
                        update={
                            "category": "unclear",
                            "warning": "A nearby qualifier may change the meaning. Review the full sentence.",
                        }
                    )
            value = ev.quote if ev else item.text
            key = (item.kind, ev.start, ev.end) if ev else (item.kind, normalized(value))
            if key in seen:
                continue
            seen.add(key)
            valid.append(
                Finding(
                    text=value,
                    kind=item.kind,
                    category=item.category,
                    warning=item.warning,
                    evidence=(ev,) if ev else (),
                )
            )
        if not valid or all(v.category == "suggested" for v in valid):
            raise AIError(
                "No usable findings. Add details to the request or check the provider output.", 422
            )
        # Conservative treatment of competing numeric budgets or dates.
        for k in ("budget", "timeline"):
            terms = {
                tuple(re.findall(r"\d+", v.text))
                for v in valid
                if v.kind == k and v.evidence and re.search(r"\d", v.text)
            }
            if len(terms) > 1:
                valid = [
                    v.model_copy(
                        update={
                            "category": "unclear",
                            "warning": "Multiple values. Confirm the intended " + k + ".",
                        }
                    )
                    if v.kind == k and v.evidence
                    else v
                    for v in valid
                ]
        return tuple(valid)


def topic(kind):
    return {
        "functional": "features",
        "non-functional": "features",
        "integration": "integrations",
        "responsibility": "responsibilities",
        "acceptance": "acceptance criteria",
        "dependency": "integrations",
        "deliverable": "deliverables",
    }.get(kind, kind if kind in ("timeline", "budget", "design", "security") else "features")


class Clarifier:
    def __init__(self, model, source):
        self.model = model
        self.source = source

    async def ask(self, items: Findings) -> tuple[Question, ...]:
        open_items = {
            i: {"topic": v.kind, "issue": v.text, "state": v.category, "warning": v.warning}
            for i, v in enumerate(items)
            if v.category in ("unclear", "missing")
        }
        if not open_items:
            return ()
        src = self.source.model_copy(update={"context": json.dumps(open_items, ensure_ascii=False)})
        output = await self.model.generate(instruction=ASK, source=src, schema=Interview)
        result = []
        used = set()
        for q in output.questions:
            if q.index not in open_items or q.index in used or not q.question.strip():
                continue
            result.append(
                Question(
                    text=clean_question(q.question),
                    priority=q.priority,
                    category=q.category,
                    relates_to=(q.index,),
                )
            )
            used.add(q.index)
        # Missing indexes still need a question. No hallucinated answers or placeholder scope.
        for i in sorted(open_items.keys() - used):
            v = items[i]
            text = fallback(v)
            result.append(
                Question(
                    text=text,
                    priority="high"
                    if v.kind in ("budget", "timeline", "security", "functional") or v.warning
                    else "medium",
                    category=topic(v.kind),
                    relates_to=(i,),
                )
            )
        return consolidate(
            tuple(sorted(result, key=lambda q: ["high", "medium", "low"].index(q.priority))), items
        )


class Pipeline:
    def __init__(self, model, stage):
        self.model = model
        self.stage = stage

    async def review(self, source: Source):
        self.stage("extracting")
        raw = await Extractor(self.model).extract(source)
        self.stage("classifying")
        tagged = await Classifier().classify(source, raw)
        self.stage("validating")
        items = Validator().validate(source, tagged)
        self.stage("questions")
        return fold_aliases(items, await Clarifier(self.model, source).ask(items))
