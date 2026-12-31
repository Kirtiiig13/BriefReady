"""Time Machine contract tests use a simulated HTTP response, never a live key."""

import json
from types import SimpleNamespace

import pytest

from app.schemas.intelligence import Risks
from app.services import providers
from tests import intel_fixtures, test_analysis
from tests.test_intelligence import core_path, launch, setup

model = test_analysis.model


def run_time(client, path, core, monkeypatch, build):
    seen = []

    async def simulate(self, route, payload):
        assert route == "/chat/completions" and payload["store"] is False
        data = json.loads(json.loads(payload["messages"][1]["content"])["data"])
        spec = payload["response_format"]["json_schema"]
        assert spec["name"] == "Risks" and spec["strict"] is True
        row = spec["schema"]["properties"]["risks"]["items"]
        fields = row["properties"]
        assert set(row["required"]) == set(fields)
        assert "questions" not in fields and "question" in fields
        assert "interview" not in data
        assert fields["stage"]["enum"] == [0, 1]
        assert fields["requirements"]["items"]["enum"] == list(range(len(data["facts"])))
        seen.append(data)
        value = intel_fixtures.response(SimpleNamespace(context=json.dumps(data)), Risks)
        for r in value["risks"]:
            del r["questions"]
        build(value["risks"])
        return {"choices": [{"finish_reason": "stop", "message": {"content": json.dumps(value)}}]}

    monkeypatch.setattr(providers.ChatProvider, "_call", simulate)
    monkeypatch.setattr(providers, "provider", providers.ChatProvider)
    res = client.post(
        path,
        json=dict(
            sequence=core["sequence"], kind="time", consent=True, stages=["Discovery", "Delivery"]
        ),
    )
    assert res.status_code == 202
    study = client.get(path + "/" + res.json()[0]["id"]).json()
    assert len(seen) == 1, study["error"]
    return study, seen[0]


def test_scoped_decoding_and_recovery(client, model, monkeypatch):
    path, core = setup(client)
    other = [launch(client, path, core, k) for k in ("dual", "graph")]
    failed, _ = run_time(client, path, core, monkeypatch, lambda rows: rows[0].update(stage=12))
    assert failed["status"] == "failed" and "stage" in failed["error"]

    def build(rows):
        # Requirement indices differ from the interview positions.
        rows[0].update(requirements=[2, 2])
        rows[1].update(requirements=[1, 2])
        rows[2].update(requirements=[0])

    ok, body = run_time(client, path, core, monkeypatch, build)
    assert ok["status"] == "completed", ok
    q0, q1 = core["questions"]
    assert body["facts"][2]["interview"][0]["question"] == q0["text"]
    assert body["facts"][1]["interview"][0]["question"] == q1["text"]
    assert "index" not in body["facts"][2]["interview"][0]
    first, second, last = ok["result"]["risks"]
    assert first["requirements"] == [2] and first["question_ids"] == [q0["id"]]
    assert second["question_ids"] == [q0["id"], q1["id"]]
    assert last["question_ids"] == []
    assert client.get(core_path(path)).json() == core
    for record in [failed, *other]:
        assert client.get(path + "/" + record["id"]).json() == record
    assert len(client.get(path).json()) == 4
    assert client.get(core_path(path) + "/scope").json()["risks"] == ok["result"]["risks"]


@pytest.mark.parametrize(
    "patch,reason",
    [
        ({"stage": 2}, "stage"),
        ({"requirements": [4]}, "requirement"),
        ({"requirements": []}, "requirements"),
        ({"questions": [0]}, "interview"),
        ({"severity": "private-string"}, "severity"),
        ({"private-string": "bad"}, "field"),
        ({"consequence": "A 40% risk of delay"}, "percentage"),
        ({"consequence": "It will take 5 days"}, "duration"),
    ],
)
def test_reject_and_explain(client, model, monkeypatch, patch, reason):
    path, core = setup(client)
    study, _ = run_time(client, path, core, monkeypatch, lambda rows: rows[1].update(patch))
    assert study["status"] == "failed" and not any(study["result"].values())
    assert "Risk 2" in study["error"] and reason in study["error"]
    assert "private-string" not in study["error"] and core["original_request"] not in study["error"]
    assert client.get(core_path(path)).json() == core
