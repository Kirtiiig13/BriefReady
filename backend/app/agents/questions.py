"""Conservative, local question matching. A shared subject alone is insufficient."""

import re
from dataclasses import dataclass

from app.agents.contracts import Findings, Question


def clean_question(text: str) -> str:
    s = " ".join(text.split())
    # Remove introductory boilerplate only when a complete question follows.
    m = re.match(
        r"^(?:regarding|concerning|with (?:regard|respect) to) [^,]{1,130},\s*((?:who|what|when|where|how|which|is|are|do|does|can|will|must|should|would)\b.+)",
        s,
        re.I,
    )
    if m:
        # A bare "How much?" or "Is it mandatory?" would lose the subject.
        tail = m[1]
        if len(tail.split()) >= 6 and not re.search(
            r"\b(?:it|this|that|these|they|them|those)\b", tail, re.I
        ):
            s = tail[:1].upper() + tail[1:]
    return s


def norm(s):
    return " ".join(re.findall(r"\w+", s.casefold()))


# Separate milestones and sub-budgets must never collapse into the overall project.
QUALIFIERS = re.compile(
    r"\b(prototype|mockups?|design|mvp|beta|pilot|testing|test|uat|staging|phase\s*\d+|milestone\s*\d*|maintenance|marketing|hosting|subscription|recurring|monthly|annual|refunds?|returns?|deposits?|instalments?|fees?|charges?|tax(?:es)?|support|renewals?|training|shipping|delivery tracking|app store|android|ios|migration|content|hardware|licen[cs]es?)\b",
    re.I,
)
TIME = re.compile(
    r"\b(?:timeline|timescale|schedule|deadline|launch|go live|go-live|due date|target date|delivery date|completion date|duration|development time|quickly|asap|urgently|soon)\b",
    re.I,
)
FIXED = re.compile(
    r"\b(?:hard|immovable|mandatory|fixed|external|non[ -]negotiable|contractual|absolute|latest|binding)\b",
    re.I,
)
TARGET = re.compile(r"\b(?:target|prefer\w*|ideal|goal|wish|desired|aim|expected)\b", re.I)
LENGTH = re.compile(r"\b(?:duration|weeks?|days?|months?|how long|development time)\b", re.I)
MONEY = re.compile(
    r"\b(?:budget|spend(?:ing)?|financial limit|cost (?:ceiling|limit|cap)|available funds|price range)\b",
    re.I,
)
GATEWAY = re.compile(
    r"\b(?:payment|payments|checkout)\b.{0,35}\b(?:gateways?|processors?|providers?)\b", re.I
)
KEYS = (
    ("payment-methods", r"\bpayment (?:methods?|options?|modes?)\b"),
    (
        "hosting-owner",
        r"\b(?:who|owner|responsibility|responsible)\b.*\bhosting\b|\bhosting (?:owner|responsibility)\b",
    ),
    ("brand-assets", r"\b(?:brand(?:ing)? (?:assets|guidelines)|style guide)\b"),
    (
        "catalogue-size",
        r"\b(?:catalog(?:ue)? size|number of products|how many (?:individual )?products)\b",
    ),
)
STOP = set(
    "what which when for you your our we will is are can could should the a an and or to be on as it do does would like need must please specify project by this required have any us".split()
)


@dataclass(frozen=True)
class Intent:
    topic: str
    scope: tuple[str, ...]
    detail: str = ""


def intent(s: str) -> Intent | None:
    scope = tuple(sorted(set(k.lower() for k in QUALIFIERS.findall(s))))
    if MONEY.search(s):
        if re.search(
            r"\b(currency|paid|payment schedule|billing|included|include|excludes?|breakdown|allocation by|per item|per product|per user|flexib\w*)\b",
            s,
            re.I,
        ):
            return None
        return Intent("budget", scope)
    if TIME.search(s):
        if re.search(
            r"\b(?:start date|kickoff|kick-off|timezone|time zone|time of day|launch region|launch countr\w*|post[ -]launch|after launch|before launch|features?|priorities|platforms?|requirements?|must-have|supported|carriers?|assets)\b",
            s,
            re.I,
        ):
            return None
        mode = (
            "fixed"
            if FIXED.search(s)
            else "target"
            if TARGET.search(s)
            else "duration"
            if LENGTH.search(s)
            else "date"
        )
        return Intent("timeline", scope, mode)
    if GATEWAY.search(s):
        if re.search(
            r"\b(?:account|credentials|security|testing|sandbox|transactions?|countries|setup|keys?|currency|currencies|methods?|fees?|refunds?|PCI|payouts?)\b",
            s,
            re.I,
        ):
            return None
        return Intent("gateway", scope)
    for key, pattern in KEYS:
        if re.search(pattern, s, re.I):
            if key == "brand-assets" and re.search(r"\b(who|owner|provide|responsible)\b", s, re.I):
                return Intent("brand-owner", scope)
            return Intent(key, scope)
    return None


def qualifiers(s):
    return tuple(
        re.findall(
            r"\d+(?:[,.]\d+)*|[₹$£€¥]|\b(?:not|never|no|without|except|exclude|excluding|INR|USD|GBP|EUR)\b",
            s.casefold(),
            re.I,
        )
    )


def equivalent(a: str, b: str) -> bool:
    if qualifiers(a) != qualifiers(b):
        return False
    if norm(a) and norm(a) == norm(b):
        return True
    x, y = intent(a), intent(b)
    if x and x == y:
        return True
    if x != y:
        return False
    left, right = (set(norm(t).split()) - STOP for t in (a, b))
    return len(left & right) >= 3 and len(left & right) / len(left | right) >= 0.85


def fallback(item):
    issue = item.text[:220].strip()
    it = intent(issue)
    if it and not it.scope:
        if it.topic == "budget":
            return "What is the total project budget, including currency?"
        if it.topic == "timeline":
            if it.detail == "fixed":
                return "Is there a non-negotiable launch date? If so, when?"
            if it.detail == "duration":
                return "How long should development take?"
            return "When would you like to launch?"
        if it.topic == "gateway":
            return "Which payment provider should we integrate?"
    return f"What should we agree on for “{issue}”?"


def compatible(a, b, items):
    """Merge aliases of one decision. Protect distinct topics and explicit conflicts."""
    left, right = (items[q.relates_to[0]] for q in (a, b))
    if left.warning or right.warning:
        return False
    if qualifiers(a.text) != qualifiers(b.text) or qualifiers(left.text) != qualifiers(right.text):
        return False
    if left.evidence and right.evidence and norm(left.text) != norm(right.text):
        return False
    x, y = intent(left.text), intent(right.text)
    u, v = intent(a.text), intent(b.text)
    if x and y and (x.topic != y.topic or x.scope != y.scope):
        return False
    if u and v and (u.topic != v.topic or u.scope != v.scope):
        return False
    if x and y and x.topic == "timeline":
        # A target date and a genuinely hard cut-off are separate decisions.
        if {x.detail, y.detail} == {"target", "fixed"}:
            return False
        if "duration" in (x.detail, y.detail) and x.detail != y.detail:
            return False
        if {x.detail, y.detail} == {"target", "date"} and (
            FIXED.search(a.text) or FIXED.search(b.text)
        ):
            return False
        if {x.detail, y.detail} == {"date", "fixed"} and any(
            f.category == "unclear"
            and re.search(r"\b(quickly|soon|asap|urgent|urgently)\b", f.text, re.I)
            for f in [left, right]
        ):
            return not x.scope
        if x == y and not x.scope:
            if (
                u
                and v
                and u.detail != v.detail
                and (
                    "duration" in {u.detail, v.detail}
                    or {u.detail, v.detail} == {"target", "fixed"}
                )
            ):
                return any(
                    f.category == "unclear"
                    and re.search(r"\b(quickly|soon|asap|urgent|urgently)\b", f.text, re.I)
                    for f in (left, right)
                )
            return True
    if x and x == y and (u == v or not u or not v):
        return True
    if a.category != b.category and left.kind != right.kind:
        return False
    return equivalent(a.text, b.text) and (
        equivalent(left.text, right.text) or x == y and x is not None
    )


def consolidate(questions: tuple[Question, ...], items: Findings) -> tuple[Question, ...]:
    """Run after local fallback creation so discarded duplicates cannot reappear."""
    unique = []
    for q in questions:
        for pos, earlier in enumerate(unique):
            if not compatible(earlier, q, items):
                continue
            idx = earlier.relates_to + q.relates_to
            text = min((earlier.text, q.text), key=len)
            key = intent(items[idx[0]].text)
            if (
                key
                and key.topic == "timeline"
                and not key.scope
                and any(
                    intent(items[i].text) and intent(items[i].text).detail == "date" for i in idx
                )
            ):
                text = "When should the project launch, and is that a firm deadline or a preferred target?"
            unique[pos] = earlier.model_copy(update={"text": text, "relates_to": idx})
            break
        else:
            if any(norm(q.text) == norm(x.text) for x in unique):
                q = q.model_copy(update={"text": fallback(items[q.relates_to[0]])})
            unique.append(q)
    return tuple(unique)


def fold_aliases(
    items: Findings, questions: tuple[Question, ...]
) -> tuple[Findings, tuple[Question, ...]]:
    """Store merged gaps as one requirement with every verified request citation intact."""
    groups = {q.relates_to[0]: q.relates_to for q in questions if len(q.relates_to) > 1}
    if not groups:
        return items, questions
    absorbed = {i for group in groups.values() for i in group[1:]}
    kept = []
    positions = {}
    for i, f in enumerate(items):
        if i in absorbed:
            continue
        positions[i] = len(kept)
        if i in groups:
            members = [items[j] for j in groups[i]]
            primary = next((m for m in members if m.evidence), members[0])
            refs = tuple(dict.fromkeys(ev for m in members for ev in m.evidence))
            f = primary.model_copy(update={"evidence": refs})
        kept.append(f)
    return tuple(kept), tuple(
        q.model_copy(update={"relates_to": (positions[q.relates_to[0]],)}) for q in questions
    )
