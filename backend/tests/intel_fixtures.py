"""Offline contracts for tests only. Never imported by the production entry point."""

import json

from app.schemas.intelligence import Dependencies, Explanation, Gaps, Risks


def response(source, schema):
    data = json.loads(source.context)
    if schema.__module__ == "app.schemas.scope":
        from tests.scope_fixtures import sample

        return sample(data, schema)
    facts = data["facts"]
    key = facts[0]["text"][:48] if "$" not in facts[0]["text"] else "the budget"
    if schema == Risks:
        return dict(
            risks=[
                dict(
                    name=name,
                    description="The acceptance boundary is open for " + key,
                    stage=min(i, len(data["stages"]) - 1),
                    severity=severity,
                    requirements=[0],
                    questions=[],
                    trigger="No owner for the final review",
                    consequence="Approval could require additional rounds.",
                    likelihood="possible",
                    rationale="No sign-off process was recorded.",
                    prevention="Name the reviewer before handover.",
                    question=q,
                )
                for name, severity, i, q in [
                    ("Unclear sign-off", "high", 1, "Who signs off on the work?"),
                    (
                        "Late revision requests",
                        "critical",
                        3,
                        "How many revision rounds are included?",
                    ),
                    ("Handover ownership", "medium", 6, "Who will receive the handover?"),
                ]
            ]
        )
    if schema == Gaps:
        return dict(
            gaps=[
                dict(
                    requirement=0,
                    client="A complete service with ongoing support.",
                    freelancer="Delivery of " + key + " only.",
                    difference="Support after handover is unspecified.",
                    consequence="Ongoing requests may exceed the agreed scope.",
                    severity="high",
                    question="What support is included after handover?",
                    resolution="Record responsibilities and a support window.",
                ),
                dict(
                    requirement=1,
                    client="A senior manager reviews each release.",
                    freelancer="One project contact accepts the work.",
                    difference="The reviewer is unknown.",
                    consequence="Multiple reviews could slow release.",
                    severity="medium",
                    question="Who signs off on the work?",
                    resolution="Identify a final approver.",
                ),
            ]
        )
    if schema == Dependencies:
        n = len(facts)
        links = [(0, n), (n, n + 1), (0, 1), (1, n + 1), (n + 1, 0)]
        if n > 2:
            links.append((n + 1, 2))
        return dict(
            extra=[
                dict(
                    label="Integration review",
                    kind="technical",
                    reason="Review interface boundaries",
                ),
                dict(label="Acceptance testing", kind="testing", reason="Verify revised flows"),
            ],
            edges=[
                dict(
                    source=a,
                    target=b,
                    relation="affects",
                    explanation="This change can require verification of related work.",
                )
                for a, b in links
            ],
        )
    if schema == Explanation:
        return dict(
            impact="moderate",
            scope="The proposed change could expand handover scope.",
            workload="Review the affected interfaces.",
            testing="Repeat integration tests.",
            security="Verify access permissions.",
            budget="Additional review could increase costs.",
            timeline="Revisit sequencing before committing.",
            new_dependencies=["Access review"],
            obsolete=["Original test plan"],
            questions=[
                "Who signs off on the work?",
                "Which acceptance tests should cover this change?",
            ],
        )
    raise AssertionError(schema)
