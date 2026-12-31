"""Only saved, in-scope sources may support stress findings. All HTTP traffic is simulated."""

import json

import httpx
import pytest

from app.schemas import scope
from app.scope.stress import StressError, StressGuide
from app.services.providers import wire_schema
from tests import test_stress_timeout
from tests.test_intelligence import launch

model = test_stress_timeout.model
simulated = test_stress_timeout.simulated


def base():
    return {
        "facts": [
            {"index": 0, "category": "confirmed", "text": "pay online"},
            {"index": 1, "category": "unclear", "text": "unlimited revisions"},
            {"index": 2, "category": "suggested", "text": "mobile app"},
        ],
        "risks": [{"index": 0, "requirements": [1], "name": "Unbounded changes"}],
        "brief": {
            "Project title": "Shop",
            "Confirmed requirements": "• Pay online\n• Provide a shopping cart",
            "Budget": "To be confirmed",
            "Timeline": "None recorded",
            "Pending information": "Confirm revision limits",
            "Unresolved questions": "What is the launch date?",
        },
    }


def row(**kw):
    return dict(
        dict(
            target="F0",
            assessment="partially addressed:L0",
            name="Payment interruption",
            category="Recovery",
            condition="Payment fails",
            severity="high",
            weakness="Recovery is unclear",
            consequence="The order may stall",
            question="How should payment recovery work?",
            mitigation="Agree on retry behaviour",
        ),
        **kw,
    )


def test_wire_offers_only_valid_choices():
    guide = StressGuide(json.dumps(base()))
    item = guide.wire(wire_schema(scope.Scenarios))["properties"]["items"]["items"]
    props = item["properties"]
    assert set(item["required"]) == set(props)
    assert item["additionalProperties"] is False
    assert not {"risk", "quote", "section", "coverage", "requirement"} & props.keys()
    assert props["target"]["enum"] == ["F0", "F1", "F1:R0"]
    assert set(props["assessment"]["enum"]) == {
        "partially addressed:L0",
        "partially addressed:L1",
        "addressed:L0",
        "addressed:L1",
        "not addressed",
        "not applicable",
        "uncertain",
    }
    data = json.loads(guide.context)
    assert data["brief"]["L1"]["text"] == "Provide a shopping cart"
    assert data["brief_context_only"]["Pending information"] == "Confirm revision limits"


def test_long_unicode_lines_are_contiguous():
    data = base()
    text = "• " + "₹900 for orders — " * 105 + " 🛒"
    data["brief"] = {"Budget": text}
    guide = StressGuide(json.dumps(data))
    lines = json.loads(guide.context)["brief"]
    assert len(lines) > 1
    for label in lines:
        result = guide.decode(json.dumps({"items": [row(assessment="addressed:" + label)]}))
        evidence = result.items[0]
        assert evidence.section == "Budget" and evidence.quote in text
        assert 1 <= len(evidence.quote) <= 600


def test_placeholders_cannot_prove_coverage():
    data = dict(base(), brief={"Budget": "To be confirmed", "Timeline": "None recorded"})
    guide = StressGuide(json.dumps(data))
    assert len(guide.assessments) == 3
    assert guide.decode(json.dumps({"items": [row(assessment="uncertain")]})).items[0].quote == ""
    with pytest.raises(StressError, match="passage"):
        guide.decode(json.dumps({"items": [row()]}))


def test_duplicate_keys_are_rejected():
    with pytest.raises(StressError, match="repeated"):
        StressGuide(json.dumps(base())).decode('{"items":[],"items":[]}')


def test_actual_payload_and_failure_recovery(simulated):
    d, calls, use = simulated
    t = launch(d.c, d.intel, d.core, "time")
    saved = d.c.get(d.path).json()

    async def respond(request):
        schema = request["response_format"]["json_schema"]
        assert schema["strict"] and schema["name"] == "Scenarios"
        body = json.loads(json.loads(request["messages"][1]["content"])["data"])
        key = next(k for k, v in body["brief"].items() if v["section"] == "Confirmed requirements")
        assert body["brief"][key]["text"] == "payments"
        assert "F0:R0" in body["risks"][0]["targets"]
        assert t["result"]["risks"][0]["id"] not in json.dumps(request)
        items = [
            row(target="F0:R0", assessment="partially addressed:" + key),
            row(name="Unclear sign-off", target="F1", assessment="not addressed"),
        ]
        if len(calls) == 1:
            items[1]["target"] = "F1:R0"
        return reply(items)

    use(respond)
    bad = d.job("stress", "failed")
    assert "scenario 2" in bad["error"] and not bad["result"].get("items")
    latest = d.job("stress", regenerate=True)
    assert len(calls) == 2
    issue, separate = latest["result"]["items"]
    assert issue["risk_id"] == t["result"]["risks"][0]["id"]
    assert issue["quote"] == "payments" and issue["section"] == "Confirmed requirements"
    assert separate["name"] == t["result"]["risks"][0]["name"]
    assert "risk_id" not in separate and separate["quote"] == ""
    assert d.c.get(d.path).json() == saved
    assert d.get()["jobs"][0]["result"]["items"] == latest["result"]["items"]


def reply(items):
    content = json.dumps({"items": items})
    return httpx.Response(
        200, json={"choices": [{"finish_reason": "stop", "message": {"content": content}}]}
    )


@pytest.mark.parametrize(
    "bad,reason",
    [
        (dict(target="F77"), "requirement"),
        (dict(target="F0:R0"), "timeline risk"),
        (dict(assessment="addressed:L999"), "brief passage"),
        (dict(assessment="addressed"), "coverage"),
        (dict(quote="client-secret"), "evidence field"),
        (dict(severity="client-secret"), "severity"),
        ({"client-secret": "unexpected"}, "field"),
        (dict(target=["client-secret"]), "requirement"),
    ],
)
def test_unsafe_reference_rejected_without_leaking_text(simulated, bad, reason):
    d, calls, use = simulated

    async def respond(request):
        return reply([row(**bad)])

    use(respond)
    failed = d.job("stress", "failed")
    assert len(calls) == 1 and not failed["result"].get("items")
    assert "scenario 1" in failed["error"] and reason in failed["error"]
    assert "client-secret" not in failed["error"] and "unsupported reference" not in failed["error"]


def test_no_timeline_risks_and_no_attested_coverage(simulated):
    d, calls, use = simulated

    async def respond(request):
        spec = request["response_format"]["json_schema"]["schema"]
        options = spec["properties"]["items"]["items"]["properties"]["target"]["enum"]
        assert all(":R" not in key for key in options)
        return reply([row(assessment="not addressed")])

    use(respond)
    result = d.job("stress")
    finding = result["result"]["items"][0]
    assert "risk_id" not in finding and finding["section"] == finding["quote"] == ""
    assert len(calls) == 1
