"""Bind model choices to the immutable inputs of one stress test. No persistent IDs on the wire."""

import json

from app.schemas.scope import Scenarios, Stress

GUIDE = """
For each scenario select a target string supplied with a fact (F0, F1, etc.). If a Time Machine
risk describes this same issue, use one of that risk's linked targets (such as F1:R0) instead.
These are labels, never positions to calculate. Do not infer links from a shared name.
Choose exactly one assessment. Use "addressed:L2" if passage L2 explicitly covers this scenario
or "partially addressed:L2" for incomplete coverage, replacing L2 with the relevant supplied label.
Use "not addressed", "uncertain" or "not applicable" if there is no supporting passage.
The brief_context_only fields are not proof of coverage. Never fabricate a citation.
Only select from the choices for this run. The server will attach the original wording.
"""


class StressError(ValueError):
    """Only display constant messages and server-generated numbers, never model text."""


def reject(n, cause):
    raise StressError(f"Stress scenario {n} {cause}. No findings were saved.")


def passages(text):
    """Use contiguous substrings, with a hard per-quote limit from the saved schema."""
    for line in text.splitlines():
        part = line.strip().removeprefix("• ").strip()
        if part.casefold().rstrip(".") in {"", "none recorded", "to be confirmed"}:
            continue
        while len(part) > 600:
            split = part.rfind(" ", 0, 601)
            cut = split if split > 300 else 600
            yield part[:cut].strip()
            part = part[cut:].lstrip()
        if part:
            yield part


def unique_fields(pairs):
    row = {}
    for key, value in pairs:
        if key in row:
            raise StressError("Stress test response repeated a field. No findings were saved.")
        row[key] = value
    return row


class StressGuide:
    """Construct allowed requirement/risk pairs and coverage/citation pairs for one call."""

    def __init__(self, raw_context):
        data = json.loads(raw_context)
        self.targets = {}
        for fact in data["facts"]:
            if fact["category"] != "suggested":
                i = fact["index"]
                fact["target"] = f"F{i}"
                self.targets[f"F{i}"] = (i, -1)
        if not self.targets:
            raise StressError("Stress test needs a recorded requirement. Check Requirements.")
        for risk in data["risks"]:
            j = risk["index"]
            risk["targets"] = []
            for i in risk["requirements"]:
                if f"F{i}" in self.targets:
                    token = f"F{i}:R{j}"
                    self.targets[token] = (i, j)
                    risk["targets"].append(token)
        self.assessments = {
            key: (key, "", "") for key in ("not addressed", "uncertain", "not applicable")
        }
        lines = {}
        data["brief_context_only"] = {}
        for section, content in data["brief"].items():
            if section in ("Project title", "Unresolved questions", "Pending information"):
                data["brief_context_only"][section] = content
                continue
            for quote in passages(content):
                key = f"L{len(lines)}"
                lines[key] = {"section": section, "text": quote}
                for label in ("addressed", "partially addressed"):
                    self.assessments[f"{label}:{key}"] = (label, section, quote)
        data["brief"] = lines
        self.context = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        if len(self.context) > 320000:
            raise StressError("Brief is too large for one stress test. Review long brief sections.")

    def wire(self, spec):
        item = spec["properties"]["items"]["items"]
        props = item["properties"]
        for key in ("requirement", "risk", "coverage", "section", "quote"):
            del props[key]
        item["properties"] = {
            "target": {"type": "string", "enum": list(self.targets)},
            "assessment": {"type": "string", "enum": list(self.assessments)},
            **props,
        }
        item["required"] = list(item["properties"])
        return spec

    def decode(self, raw):
        if not isinstance(raw, str):
            raise StressError("Stress test response was missing JSON. No findings were saved.")
        try:
            data = json.loads(raw, object_pairs_hook=unique_fields)
        except (json.JSONDecodeError, RecursionError):
            raise StressError(
                "Stress test returned malformed JSON. No findings were saved."
            ) from None
        if (
            not isinstance(data, dict)
            or set(data) != {"items"}
            or not isinstance(data["items"], list)
            or len(data["items"]) > 12
        ):
            raise StressError("Stress test returned an invalid list. No findings were saved.")
        for n, row in enumerate(data["items"], 1):
            if not isinstance(row, dict):
                reject(n, "is not a scenario object")
            target = row.pop("target", None)
            assessment = row.pop("assessment", None)
            if not isinstance(target, str) or target not in self.targets:
                reject(n, "uses an unavailable requirement or timeline risk")
            if not isinstance(assessment, str) or assessment not in self.assessments:
                reject(n, "uses an unavailable brief passage or coverage rating")
            if set(row) & {"section", "quote", "requirement", "risk", "coverage"}:
                reject(n, "supplied an unexpected evidence field")
            requirement, risk = self.targets[target]
            coverage, section, quote = self.assessments[assessment]
            row.update(
                requirement=requirement, risk=risk, coverage=coverage, section=section, quote=quote
            )
        return Scenarios.model_validate(data, strict=True)


def invalid_field(exc):
    issue = exc.errors(include_input=False, include_context=False, include_url=False)[0]
    loc = issue["loc"]
    if len(loc) >= 3 and loc[0] == "items" and isinstance(loc[1], int):
        key = loc[2] if loc[2] in Stress.model_fields else "field"
        return f"Stress scenario {loc[1] + 1} has an invalid {key}. No findings were saved."
    return "Stress test returned an invalid scenario list. No findings were saved."
