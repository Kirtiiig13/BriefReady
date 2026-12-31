"""Local, offline checks for the stress-test request budget and recovery."""

import asyncio
import json

import httpx
import pytest
from pydantic import ValidationError

from app.core.config import Settings, settings
from app.schemas import scope
from app.services import providers
from tests import scope_fixtures, test_analysis
from tests.test_intelligence import launch
from tests.test_scope import Desk

model = test_analysis.model


@pytest.fixture
def simulated(client, model, monkeypatch):
    d = Desk(client)
    calls = []
    original = httpx.AsyncClient

    def use(handler):
        async def record(request):
            payload = json.loads(request.content)
            calls.append((request.extensions["timeout"], payload))
            return await handler(payload)

        def isolated(**kwargs):
            return original(transport=httpx.MockTransport(record), trust_env=False, **kwargs)

        monkeypatch.setattr(httpx, "AsyncClient", isolated)
        monkeypatch.setattr(providers, "provider", providers.ChatProvider)
        monkeypatch.setattr(settings, "ai_timeout_seconds", 120)
        monkeypatch.setattr(settings, "ai_stress_timeout_seconds", 240)
        monkeypatch.setattr(settings, "ai_run_timeout_seconds", 300)
        monkeypatch.setattr(settings, "ai_max_retries", 2)

    return d, calls, use


def answer(payload, schema=scope.Scenarios, corrupt=False):
    body = json.loads(json.loads(payload["messages"][1]["content"])["data"])
    if schema is scope.Scenarios:
        # Simulate the bound wire format while keeping the original evidence assertion.
        line = next(k for k, v in body["brief"].items() if v["section"] == "Confirmed requirements")
        contents = {"Confirmed requirements": body["brief"][line]["text"]}
        data = scope_fixtures.sample(dict(body, brief=contents), schema)
        row = data["items"][0]
        for key in ("risk", "requirement", "coverage", "section", "quote"):
            row.pop(key)
        row["target"] = "F0:R0" if body["risks"] else "F0"
        row["assessment"] = "partially addressed:" + line
        if corrupt:
            row["quote"] = "An invented source"
    else:
        data = scope_fixtures.sample(body, schema)
    choice = {"finish_reason": "stop", "message": {"content": json.dumps(data)}}
    return httpx.Response(200, json={"choices": [choice]})


def test_request_budgets_and_references(simulated):
    d, calls, use = simulated
    time = launch(d.c, d.intel, d.core, "time")

    async def respond(payload):
        schema = payload["response_format"]["json_schema"]["name"]
        return answer(payload, scope.Scenarios if schema == "Scenarios" else scope.Criteria)

    use(respond)
    result = d.job("stress")
    d.job("criteria")
    assert len(calls) == 2
    (limits, request), (normal, _) = calls
    assert limits["read"] == 240 and limits["connect"] == 120 and normal["read"] == 120
    assert request["store"] is False and request["max_tokens"] == settings.ai_max_tokens
    body = json.loads(json.loads(request["messages"][1]["content"])["data"])
    assert body["risks"][0]["requirements"] == [0]
    risk = time["result"]["risks"][0]["id"]
    assert risk not in json.dumps(body) and result["result"]["items"][0]["risk_id"] == risk


@pytest.mark.parametrize(
    "failure,part",
    [
        (httpx.ConnectTimeout, "connecting"),
        (httpx.ReadTimeout, "reading"),
        (httpx.WriteTimeout, "sending"),
        (httpx.PoolTimeout, "available connection"),
        (504, "HTTP 504"),
        (408, "HTTP 408"),
        (429, "rate limit"),
    ],
)
def test_no_automatic_replay(simulated, failure, part):
    d, calls, use = simulated

    async def fail_once(payload):
        if isinstance(failure, int):
            return httpx.Response(failure, text="sensitive detail")
        raise failure("sensitive detail")

    use(fail_once)
    failed = d.job("stress", "failed")
    assert len(calls) == 1 and part in failed["error"]
    assert "sensitive detail" not in failed["error"] and not failed["result"].get("items")


def test_deadline_and_explicit_retry(simulated, monkeypatch):
    d, calls, use = simulated
    original = d.c.get(d.path).json()

    async def delayed(payload):
        await asyncio.sleep(0.12)
        return answer(payload)

    use(delayed)
    # Scale the deadlines down so this tests real cancellation without waiting minutes.
    monkeypatch.setattr(settings, "ai_stress_timeout_seconds", 0.04)
    failure = d.job("stress", "failed")
    assert "local request limit" in failure["error"] and len(calls) == 1
    monkeypatch.setattr(settings, "ai_timeout_seconds", 0.04)
    monkeypatch.setattr(settings, "ai_stress_timeout_seconds", 1)
    result = d.job("stress", regenerate=True)
    assert len(calls) == 2 and result["result"]["items"][0]["quote"] == "payments"
    assert d.c.get(d.path).json() == original


def test_unsupported_quote_is_still_rejected(simulated):
    d, calls, use = simulated

    async def respond(payload):
        return answer(payload, corrupt=True)

    use(respond)
    bad = d.job("stress", "failed")
    assert len(calls) == 1 and not bad["result"].get("items")


def test_run_deadline_respected(monkeypatch):
    monkeypatch.setenv("AI_STRESS_TIMEOUT_SECONDS", "240")
    monkeypatch.setenv("AI_RUN_TIMEOUT_SECONDS", "90")
    assert Settings(_env_file=None).stress_request_seconds == 89
    monkeypatch.setenv("AI_STRESS_TIMEOUT_SECONDS", "601")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)
