"""Route supported statements without transferring content from questions into scope."""

import re

from app.agents.questions import clean_question


def has(pattern, text):
    return bool(re.search(pattern, text, re.I))


def plain(text):
    return " ".join(text.split())


def clauses(value):
    # Preserve abbreviations, amounts, file names, URLs and version numbers inside a sentence.
    return [plain(s) for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])|[\n;]+", value) if s.strip()]


def decision_text(value):
    """Remove only budget boilerplate. Never strip ceilings, ranges, currencies or qualifications."""
    text = plain(value)
    match = re.fullmatch(
        r"(?:the\s+)?(?:(?:total|project|development|allocated|overall)\s+)*budget\s*(?:is|of|=|:|—)\s*([₹$€£¥]\s?[\d.,]+|(?:INR|USD|EUR|GBP|Rs\.?)\s+[\d.,]+)\.?",
        text,
        re.I,
    )
    return match[1].rstrip(".") if match else text


def tentative(text):
    return bool(
        re.fullmatch(
            r"(?:yes|no|ok|okay|sure|agreed|later|not yet|not decided)[.!]?", text.strip(), re.I
        )
    ) or has(
        r"\b(?:might|maybe|possibly|potentially|could consider|optional|if possible|pending approval|subject to approval|not yet decided|undecided|tbd|tbc|to be (?:agreed|decided|confirmed|determined)|unsure|not sure|unknown)\b",
        text,
    )


def responsibility(text):
    return has(
        r"\b(?:client|customer|owner|merchant|agency|freelancer|supplier|team|designer|developer|vendor|we|i|they)\b.{0,42}\b(?:responsible|provid(?:e|es|ing)|suppl(?:y|ies|ying)|upload|send|hand over|maintain|prepare|deliver|furnish|manage hosting|approve|share|own)\b|\b(?:provided|supplied|managed|approved|uploaded|delivered|maintained) by\b|\bresponsible for\b",
        text,
    )


def deferred(text):
    return has(
        r"\b(?:will be (?:provided|supplied|shared|sent|finali[sz]ed|defined|decided|determined|agreed)|still (?:needed|pending)|not (?:yet )?(?:specified|available|provided|finali[sz]ed|agreed)|(?:provide|share|send|confirm|decide|define) .{0,50}\blater|pending (?:details|confirmation)|awaiting)\b",
        text,
    )


def missing_details(text, question=""):
    """Flag incomplete inputs even when a decision about the feature was confirmed."""
    gaps = []
    if deferred(text) or has(
        r"\b(?:will (?:provide|confirm|share|send)|to follow|pending)\b.{0,45}\b(?:gst|vat|tax)\b|\b(?:gst|vat|tax)\b.{0,40}\b(?:pending|to follow)\b",
        text,
    ):
        if has(r"\b(?:tax|gst|vat)\b", text):
            gaps.append(
                "Obtain the final tax rules from the client."
                if has(r"\bclient\b", text)
                else "Confirm the final tax rules."
            )
        else:
            gaps.append("Awaiting details — " + plain(text))
    if (
        has(r"\b(?:performance|test|testing|load|speed|seconds?|concurrent|latency)\b", text)
        and has(
            r"\b(?:under|subject to|in|using|with) (?:the )?(?:agreed|specified|defined|predefined|standard|normal|typical) (?:testing |test |load |network |operating )?conditions\b",
            text,
        )
        and not has(r"\b(?:Mbps|Kbps|p95|p99|Lighthouse|4G|5G)\b", text)
    ):
        gaps.append(
            "Specify the device, network, workload and measurement method for the performance test."
        )
    if has(
        r"\b(?:compliance standards?|regulatory standards?|certifications?)\b", question
    ) and not has(
        r"\b(?:pci|iso|soc\s?[12]|gdpr|hipaa|wcag|none|no standards?|no specific|not required|not applicable|n/a|owasp|dss)\b",
        text,
    ):
        gaps.append("Confirm which compliance standards, if any, apply.")
    if (
        has(r"\b(?:shipping|fulfilment|fulfillment)\b", question)
        and has(r"\b(?:rates?|shipping charge|shipping cost)\b", question)
        and not has(r"\b(?:rates?|charg\w*|costs?|flat|free shipping|calculat\w*)\b", text)
    ):
        gaps.append("Confirm how shipping charges will be calculated.")
    return gaps


def sections_for(text, kind, question=None):
    """A single clause may belong in several sections. The words always come from a source."""
    q = question or {}
    topic = q.get("category")
    roles = set()
    if tentative(text) or (deferred(text) and not responsibility(text)):
        return {"pending"}
    if has(
        r"\b(?:out of scope|exclude[ds]?|not (?:include[ds]?|required|in scope|part of)|do not (?:build|include|implement|support)|without (?:any )?support for)\b",
        text,
    ):
        return {"boundary"}
    if responsibility(text):
        return {"responsibility"}
    if kind == "boundary":
        return {"boundary"}
    if (
        kind == "constraint"
        and has(
            r"\b(?:platform|technology|tech stack|framework|technology stack)\b", q.get("text", "")
        )
    ) or has(r"\b(?:technology stack|tech stack|framework)\b", text):
        return {"constraint"}
    if (
        has(r"\b(?:budget|spending limit|cost ceiling)\b", text)
        or (kind == "budget" or topic == "budget")
        and not has(r"\b(?:deadline|timeline|launch date)\b", text)
    ):
        return {"budget"}
    if (
        kind == "timeline"
        or topic == "timeline"
        or has(
            r"\b(?:deadline|launch date|delivery date|go live|timeline|development.{1,40}(?:weeks?|months?|business days))\b",
            text,
        )
    ):
        return {"timeline"}
    if (
        kind == "acceptance"
        or topic == "acceptance criteria"
        or has(r"\b(?:considered complete|acceptance criteria|accepted when|sign.off when)\b", text)
    ):
        roles.add("acceptance")
    if has(
        r"\b(?:responsive|mobile.friendl\w*|load time|latency|seconds?|milliseconds?|concurrent|simultaneous users|uptime|availability|accessibility|wcag|performance|encryption|security|https|authentication|role.based|pci|gdpr|audit logs?|backups?)\b",
        text,
    ):
        roles.add("non-functional")
    if has(
        r"\b(?:integrat(?:e|ion|ed|ing)|connect (?:to|with)|third.party|external service|provider|gateway|webhooks?|sdk|apis?)\b",
        text,
    ):
        roles.add("integration")
    if has(
        r"\b(?:catalog(?:ue)?|product(?:s| pages?)?|carts?|checkout|orders?|payments?|refunds?|account|login|sign.?in|registration|register|shipping|delivery tracking|invoic(?:es?|ing)|tax(?:es)?|gst|admin(?:istrator)?(?:s| panel)?|dashboards?|reports?|search|profile|bookings?|notifications?|messaging|chat|forms?|export|uploads?)\b",
        text,
    ) and not (
        roles == {"non-functional"}
        and not has(r"\b(?:support|enable|integrate|process|allow|generate|manage)\b", text)
    ):
        roles.add("functional")
    if (
        has(
            r"\b(?:\d[\d,]*\s+(?:products?|items?|skus?|variations?)|maximum of|up to \d+|limited to|initial capacity)\b",
            text,
        )
        and "non-functional" not in roles
    ):
        roles.add("constraint")
    if has(
        r"\b(?:deliverables?|handover|hand over|source code|design files|documentation|training manual|build (?:a|an|the)|website|web site|mobile app(?:lication)?|web app(?:lication)?|online (?:shop|store)|web portal|product pages?|admin panel)\b",
        text,
    ) and not roles.intersection({"acceptance", "non-functional"}):
        roles.add("deliverable")
    if (
        has(
            r"\b(?:goals?|objective|aims?|improve|increase|reduce|boost|grow|streamline|automate|i need (?:an?|the)|we (?:need|want) (?:an?|the))\b",
            text,
        )
        and "acceptance" not in roles
    ):
        roles.add("objective")
    if not roles or (kind == "integration" and "functional" in roles):
        fallback = {
            "security": "non-functional",
            "design": "non-functional",
            "boundary": "boundary",
        }.get(kind, kind)
        hints = {
            "responsibilities": "responsibility",
            "security": "non-functional",
            "design": "non-functional",
            "integrations": "integration",
            "deliverables": "deliverable",
            "acceptance criteria": "acceptance",
        }
        if q.get("parent_id") and topic == "features":
            fallback = "functional"
        roles.add(hints.get(topic, fallback))
    if "integration" in roles:
        roles.add("functional")
    return roles


def reminder(question):
    """A readable open decision, never reclassify a model question as a confirmation."""
    return clean_question(question["text"])


def display_phrase(value):
    """Capitalize known standalone feature fragments. Preserve product name casing."""
    match = re.fullmatch(
        r"(?:(?:a|an|the) )?(online payments|product pages|admin panel|order history|delivery tracking|shopping cart|tax invoices|guest checkout)",
        value,
        re.I,
    )
    if match:
        return match[1][:1].upper() + match[1][1:]
    return value


def capability(value):
    """Add concise names for explicitly described workflows."""
    if has(r"\b\d[\d,]* products\b", value):
        return "Product catalogue — " + value
    if has(r"\b(?:items|products)\b.{0,25}\b(?:cart|basket)\b", value) and not has(
        "shopping cart", value
    ):
        return (
            "Shopping cart and checkout — " + value
            if has(r"\b(?:payments?|checkout)\b", value)
            else "Shopping cart — " + value
        )
    if has(r"\b(?:manage|edit|create)\s+products and orders\b", value):
        return "Product and order management — " + value
    if has(r"\b(?:shipping|delivery)\b", value) and has(r"\b(?:delivery|order) tracking\b", value):
        return "Shipping and order tracking — " + value
    if has(r"\b(?:tax|GST|VAT)\b", value) and has(r"\binvoices?\b", value):
        return "Tax and invoicing — " + value
    return display_phrase(value)
