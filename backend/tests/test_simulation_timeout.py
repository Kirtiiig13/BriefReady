"""No credits, credentials or real project data are used in this suite."""

import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest
from pydantic import ValidationError

from app.core.config import Settings, settings
from app.schemas.intelligence import Explanation
from app.services import providers
from tests import intel_fixtures, test_analysis
from tests.test_intelligence import action, core_path, launch, plan, setup

model = test_analysis.model


@pytest.fixture
def trial(client, model, monkeypatch):
    path, core = setup(client)
    graph = launch(client, path, core, "graph")
    proposal = plan(graph, "add", estimate=dict(hours=16, rate=500, capacity=8))
    proposal["description"] = "Add a multi-vendor seller dashboard."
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
        monkeypatch.setattr(settings, "ai_simulation_timeout_seconds", 240)
        monkeypatch.setattr(settings, "ai_stress_timeout_seconds", 116)
        monkeypatch.setattr(settings, "ai_run_timeout_seconds", 300)
        monkeypatch.setattr(settings, "ai_max_retries", 2)

    def submit(change):
        post = dict(kind="simulation", simulation=change, sequence=core["sequence"], consent=True)
        resp = client.post(path, json=post)
        assert resp.status_code == 202, resp.text
        detail = client.get(path + "/" + resp.json()[0]["id"])
        assert detail.status_code == 200, detail.text
        return detail.json()

    return SimpleNamespace(
        client=client,
        core=core,
        path=path,
        graph=graph,
        calls=calls,
        use=use,
        submit=submit,
        proposal=proposal,
    )


def answer(payload, invalid=False):
    data = json.loads(payload["messages"][1]["content"])["data"]
    report = intel_fixtures.response(SimpleNamespace(context=data), Explanation)
    if invalid:
        report["budget"] = "It will cost INR 8500."
    reply = {"finish_reason": "stop", "message": {"content": json.dumps(report)}}
    return httpx.Response(200, json={"choices": [reply]})


def test_budget_compact_graph_and_local_estimate(trial):
    async def respond(payload):
        return answer(payload)

    trial.use(respond)
    result = trial.submit(trial.proposal)
    assert result["status"] == "completed", result
    ((timeouts, payload),) = trial.calls
    assert timeouts["read"] == 240 and timeouts["connect"] == 120
    assert payload["store"] is False
    data = json.loads(json.loads(payload["messages"][1]["content"])["data"])
    assert "estimate" not in data and "rate" not in data
    assert data["anchor"] == 0 and data["distances"]["proposal"] == 0
    assert data["distances"]["0"] == 1
    graph = trial.graph["result"]
    for i, node in enumerate(graph["nodes"]):
        assert node["id"] not in str(data)
        assert data["nodes"][i] == [i, node["label"], node["category"]]
    for edge, (a, relation, b, status) in zip(graph["edges"], data["edges"], strict=True):
        assert graph["nodes"][a]["id"] == edge["source"]
        assert graph["nodes"][b]["id"] == edge["target"]
        assert (relation, status) == (edge["relation"], edge["status"])
    report = result["result"]["report"]
    assert report["levels"][trial.proposal["target"]] == 1
    assert report["hours"] == ["16.00"] and report["cost"] == ["8000.00"]
    assert report["days"] == ["2.00"] and report["currency"] == "INR"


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
        (503, "provider unavailable"),
    ],
)
def test_failure_never_replays(trial, failure, part):
    async def fail(payload):
        if isinstance(failure, int):
            return httpx.Response(failure, text="sensitive detail")
        raise failure("sensitive detail")

    trial.use(fail)
    bad = trial.submit(trial.proposal)
    assert bad["status"] == "failed" and part in bad["error"]
    assert len(trial.calls) == 1 and "sensitive detail" not in bad["error"]
    assert not bad["result"]["explanation"] and not bad["result"]["report"]
    assert bad["options"]["simulation"]["description"] == trial.proposal["description"]


def test_deadline_retry_save_and_unchanged_source(trial, monkeypatch):
    async def slow(payload):
        await asyncio.sleep(0.12)
        return answer(payload)

    trial.use(slow)
    monkeypatch.setattr(settings, "ai_simulation_timeout_seconds", 0.04)
    old = trial.submit(trial.proposal)
    assert old["status"] == "failed" and "local request limit" in old["error"]
    assert len(trial.calls) == 1
    monkeypatch.setattr(settings, "ai_simulation_timeout_seconds", 1)
    monkeypatch.setattr(settings, "ai_timeout_seconds", 0.04)
    retry = trial.submit(old["options"]["simulation"])
    assert retry["status"] == "completed" and retry["id"] != old["id"]
    assert retry["options"] == old["options"] and not retry["saved"]
    assert len(trial.calls) == 2
    saved = action(trial.client, trial.path, trial.core, retry, "save").json()
    assert saved["saved"] and saved["result"]["report"]["cost"] == ["8000.00"]
    assert trial.client.get(core_path(trial.path)).json() == trial.core
    assert trial.client.get(trial.path + "/" + old["id"]).json()["status"] == "failed"
    assert trial.client.get(trial.path + "/" + trial.graph["id"]).json() == trial.graph


def test_guessed_numbers_still_rejected(trial):
    async def quantified(payload):
        return answer(payload, invalid=True)

    trial.use(quantified)
    bad = trial.submit(trial.proposal)
    assert bad["status"] == "failed" and not bad["result"]["explanation"]


def test_run_deadline_and_invalid_configuration(monkeypatch):
    monkeypatch.setenv("AI_SIMULATION_TIMEOUT_SECONDS", "240")
    monkeypatch.setenv("AI_RUN_TIMEOUT_SECONDS", "90")
    assert Settings(_env_file=None).simulation_request_seconds == 89
    monkeypatch.setenv("AI_SIMULATION_TIMEOUT_SECONDS", "601")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)
