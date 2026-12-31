"""Offline provider outputs. Test-only, with real positions into the matching payload."""

from app.schemas import scope as S


def sample(data, schema):
    base = dict(
        name="Handover checklist",
        requirement=0,
        priority="high",
        description="Record who provides access.",
    )
    if schema == S.Assignments:
        return dict(
            items=[
                dict(
                    **base,
                    owner="Unassigned",
                    resources="Sandbox access",
                    dependencies="Merchant approval",
                )
            ]
        )
    if schema == S.Criteria:
        base.update(name="Successful payment", requirement=data["eligible"][0])
        return dict(
            items=[
                dict(
                    **base,
                    given="A funded test order",
                    when="Payment succeeds",
                    then="The order shows Paid",
                )
            ]
        )
    if schema == S.Discovery:
        row = dict(
            **base,
            relevance="Payments require access",
            category="Access",
            owner="Client",
            consequence="Checkout testing could slip",
            question="Who supplies the test credentials?",
        )
        return dict(items=[row, row])
    if schema == S.Scenarios:
        section = "Confirmed requirements"
        return dict(
            items=[
                dict(
                    name="Test payment fails",
                    category="Recovery",
                    condition="Gateway unavailable",
                    requirement=0,
                    risk=0 if data["risks"] else -1,
                    severity="critical",
                    coverage="partially addressed",
                    section=section,
                    quote=data["brief"][section][:50].strip(),
                    weakness="No fallback described",
                    consequence="Order could stall",
                    question="What should buyers see on failure?",
                    mitigation="Agree retry behaviour",
                )
            ]
        )
    if schema == S.Explanation:
        return dict(
            explanation="The gateway decision is open.", recommendation="Confirm the integration."
        )
    if schema == S.Deltas:
        return dict(
            items=[
                dict(
                    excerpt=part.strip(),
                    baseline=next(
                        i["index"]
                        for i in data["lines"]
                        if i["text"].startswith("Confirmed requirements:")
                    )
                    if i
                    else -1,
                    classification=[
                        "potential new scope",
                        "already in scope",
                        "modification",
                        "insufficient information",
                    ][i],
                    explanation="Compare the selected capability with the agreed wording.",
                    action="Review with the client",
                    impact="Delivery needs review",
                    question="Which release should include this change?",
                )
                for i, part in enumerate(data["message"].split("|"))
            ]
        )
    raise AssertionError(schema)
