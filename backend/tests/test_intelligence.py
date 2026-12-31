from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.agents.intelligence import audit
from app.api import intelligence
from app.main import app
from app.schemas.intelligence import Dependencies, Estimate, Launch
from app.services.providers import AIError
from app.services.ripple import build_graph, effort, traverse
from tests import intel_fixtures, test_analysis
from tests.fixtures_ai import CASES, SAMPLE
from tests.test_analysis import project, reply, start

model = test_analysis.model


def setup(c, text=SAMPLE):
    path, core = start(c, project(c, text))
    return path + "/intelligence", core


def launch(c, path, core, kind="all", **opts):
    r = c.post(path, json=dict(consent=True, kind=kind, sequence=core["sequence"], **opts))
    assert r.status_code == 202, r.text
    out = {}
    for item in r.json():
        detail = c.get(path + "/" + item["id"]).json()
        assert detail["status"] == "completed", detail
        out[item["kind"]] = detail
    return out if kind == "all" else out[kind]


def action(c, path, core, s, verb, **body):
    return c.request(
        "PATCH" if verb == "review" else "POST",
        path + "/" + s["id"] + "/" + verb,
        json=dict(sequence=core["sequence"], revision=s["revision"], **body),
    )


def plan(g, change="modify", **kw):
    return dict(
        graph_id=g["id"],
        graph_revision=g["revision"],
        target=g["result"]["nodes"][0]["id"],
        change=change,
        description="Add a review by the owner",
        **kw,
    )


def test_integrated(client, model):
    p, core = setup(client)
    all_runs = launch(client, p, core)
    assert len(model.calls) == 5
    assert launch(client, p, core) == all_runs
    assert len(model.calls) == 5
    time, dual, g = map(all_runs.get, ("time", "dual", "graph"))
    assert time["highest"] == "critical"
    assert time["facts"][0]["evidence"][0]["quote"] == "payments"
    assert dual["result"]["gaps"][0]["requirement_ids"] == [core["findings"][0]["id"]]
    sim = launch(
        client,
        p,
        core,
        "simulation",
        simulation=plan(g, estimate={"hours": 16, "rate": 450, "capacity": 8}),
    )
    report = sim["result"]["report"]
    assert report["cost"] == ["7200.00"] and report["days"] == ["2.00"]
    assert sorted(report["levels"].values()) == [0, 1, 1, 2, 3]
    assert client.get(p.removesuffix("/intelligence")).json() == core


def core_path(p):
    return p.removesuffix("/intelligence")


@pytest.mark.parametrize("case", CASES)
def test_categories(client, model, case):
    p, c = setup(client, case)
    results = launch(client, p, c)
    ids = [x["id"] for x in c["findings"]]
    for s in results.values():
        assert [x["id"] for x in s["facts"]] == ids
    assert [
        v["id"] for v in results["graph"]["result"]["nodes"] if v["provenance"] == "analysis"
    ] == ids
    assert client.get(core_path(p)).json() == c


def test_scenarios(client, model):
    p, c = setup(client)
    s = launch(client, p, c, "time", stages=["Research", "Handover"])
    v = s["result"]["risks"][0]
    assert v["stage"] == 1

    def review(x, op, note=""):
        return action(client, p, c, x, "review", subject=v["id"], action=op, note=note)

    assert review(s, "mitigated").status_code == 422
    a = review(s, "acknowledged").json()
    assert a["counts"]["pending"] == 3
    assert review(s, "open").status_code == 409
    b = review(a, "mitigated", "Sign-off terms in writing").json()
    assert b["counts"]["pending"] == 2
    assert client.get(p + "/" + b["id"]).json() == b
    updated = reply(client, core_path(p), c, "Razorpay", True)
    assert client.get(p + "/" + b["id"]).json()["stale"]
    fresh = launch(client, p, updated, "time")
    assert fresh["id"] != s["id"] and fresh["answer_version"] == 1
    assert fresh["result"]["risks"][0]["status"] == "open"
    assert fresh["facts"][2]["evidence"][0]["quote"] == "Razorpay"
    assert client.get(p + "/" + b["id"]).json()["events"][0]["action"] == "mitigated"


def test_shared_decision(client, model):
    p, c = setup(client)
    jobs = launch(client, p, c)
    sim = launch(client, p, c, "simulation", simulation=plan(jobs["graph"]))
    qids = []
    for s, key in [
        (jobs["time"], jobs["time"]["result"]["risks"][0]["id"]),
        (jobs["dual"], jobs["dual"]["result"]["gaps"][1]["id"]),
        (sim, "0"),
    ]:
        r = action(client, p, c, s, "question", subject=key)
        assert r.status_code == 200, r.text
        qids.append(r.json()["question_id"])
        c = client.get(core_path(p)).json()
    assert len(set(qids)) == 1
    q = c["questions"][-1]
    assert len(c["questions"]) == 3 and {x["origin"] for x in q["sources"]} == {
        "time",
        "dual",
        "simulation",
    }
    assert not q["settled"] and c["findings"][-1]["category"] == "missing"
    d = client.patch(
        core_path(p) + "/questions/" + qids[0],
        json=dict(
            sequence=c["sequence"],
            state="answered",
            text="The product owner accepts the release.",
            client_confirmed=True,
        ),
    ).json()
    assert d["questions"][-1]["settled"]
    assert all(x["stale"] for x in client.get(p).json())
    updated = client.post(
        core_path(p) + "/brief/generate", json=dict(sequence=d["sequence"])
    ).json()
    assert "product owner" in str(updated["brief"]["revisions"][0]["sections"])
    assert client.get(p + "/" + jobs["time"]["id"]).json()["result"]["risks"][0]["status"] == "open"


def test_proposal_requires_separate_attestation(client, model):
    p, c = setup(client)
    s = launch(client, p, c, "dual")
    key = s["result"]["gaps"][0]["id"]
    for state in ("rejected", "open", "proposed"):
        s = action(
            client,
            p,
            c,
            s,
            "review",
            subject=key,
            action=state,
            note="Include training" if state == "proposed" else "",
        ).json()
        assert s["result"]["gaps"][0]["status"] == state
    assert c == client.get(core_path(p)).json()

    def agree(text, yes=True):
        return action(
            client, p, c, s, "agreement", subject=key, action="agreed", note=text, confirmation=yes
        )

    assert agree("Support is included.", False).status_code == 422
    assert agree("Include training and exclude training").status_code == 409
    assert agree("Maybe").status_code == 422
    assert client.get(core_path(p)).json() == c
    result = agree("Provide support for 30 days after delivery.")
    assert result.status_code == 200, result.text
    assert result.json()["questions"][-1]["settled"]
    assert result.json()["findings"][0] == c["findings"][0]
    saved = client.get(p + "/" + s["id"]).json()
    assert saved["stale"] and saved["result"]["gaps"][0]["status"] == "agreed"


@pytest.mark.parametrize(
    "kind,defect",
    [
        ("time", "stage"),
        ("time", "severity"),
        ("time", "requirement"),
        ("time", "question"),
        ("time", "probability"),
        ("dual", "same"),
        ("dual", "requirement"),
        ("graph", "target"),
        ("graph", "self"),
        ("time", "rate"),
        ("dual", "timeout"),
    ],
)
def test_untrusted_provider(client, model, monkeypatch, kind, defect):
    p, c = setup(client)
    old = intel_fixtures.response

    def broken(source, schema):
        v = old(source, schema)
        if defect == "rate":
            raise AIError("Provider rate limit reached.", 429)
        if defect == "timeout":
            raise TimeoutError
        if kind == "time":
            v["risks"][0].update(
                {
                    "stage": {"stage": 12},
                    "severity": {"severity": "catastrophic"},
                    "requirement": {"requirements": [98]},
                    "question": {"questions": [0]},
                    "probability": {"consequence": "90% probability"},
                }[defect]
            )
        if kind == "dual":
            g = v["gaps"][0]
            if defect == "same":
                g["client"] = g["freelancer"]
            else:
                g["requirement"] = 99
        if kind == "graph":
            v["edges"][0]["target"] = 99 if defect == "target" else 0
        return v

    monkeypatch.setattr(intel_fixtures, "response", broken)
    result = client.post(p, json=dict(kind=kind, sequence=c["sequence"], consent=True))
    s = client.get(p + "/" + result.json()[0]["id"]).json()
    assert s["status"] == "failed" and s["error"] and not any(s["result"].values())
    assert c == client.get(core_path(p)).json()


@pytest.mark.parametrize(
    "key,value",
    [("source_version", 77), ("quote", "forged"), ("requirement_id", "fake"), ("start", -1)],
)
def test_evidence_validation(client, model, key, value):
    _, c = setup(client)
    c["findings"][0]["evidence"][0][key] = value
    with pytest.raises(ValueError):
        audit(dict(facts=c["findings"], questions=c["questions"]), SAMPLE, 1)


@pytest.mark.parametrize(
    "change", ["add", "remove", "modify", "integration", "deadline", "constraint"]
)
def test_what_if(client, model, change):
    p, c = setup(client)
    g = launch(client, p, c, "graph")
    args = plan(g, change)
    s = launch(client, p, c, "simulation", simulation=args)
    report = s["result"]["report"]
    assert not report["cost"] and not report["hours"] and not report["days"]
    assert bool(report["new_links"]) == (change == "add")
    assert bool(report["obsolete_links"]) == (change == "remove")
    if change == "add":
        assert report["levels"]["proposal"] == 0 and report["levels"][args["target"]] == 1
    assert c == client.get(core_path(p)).json()
    saved = action(client, p, c, s, "save").json()
    assert saved["saved"] and saved == client.get(p + "/" + s["id"]).json()
    assert action(client, p, c, saved, "discard").status_code == 204
    assert client.get(p + "/" + s["id"]).status_code == 404
    assert c == client.get(core_path(p)).json()


def test_safe_application(client, model):
    p, c = setup(client)
    g = launch(client, p, c, "graph")
    s = launch(client, p, c, "simulation", simulation=plan(g))
    new = SAMPLE + " A manager approves all orders."
    assert action(client, p, c, s, "apply", request=new, confirm=False).status_code == 422
    assert action(client, p, c, s, "apply", request=SAMPLE, confirm=True).status_code == 422
    res = action(client, p, c, s, "apply", request=new, confirm=True)
    assert res.status_code == 200, res.text
    assert res.json()["version"] == 2 and res.json()["original_request"] == new
    assert action(client, p, c, s, "apply", request=new, confirm=True).status_code == 409
    original = client.get(core_path(p)).json()
    assert original["outdated"] and original["brief"]["revisions"] == c["brief"]["revisions"]
    assert client.get(p + "/" + s["id"]).json()["events"][0]["details"]["before"] == SAMPLE


def test_edge_changes_invalidate_simulation(client, model):
    p, c = setup(client)
    g = launch(client, p, c, "graph")
    s = launch(client, p, c, "simulation", simulation=plan(g))
    edge = g["result"]["edges"][0]
    for op, status in [
        ("edit", "suggested"),
        ("confirm", "confirmed"),
        ("reject", "rejected"),
        ("restore", "suggested"),
    ]:
        result = action(
            client,
            p,
            c,
            g,
            "review",
            subject=edge["id"],
            action=op,
            reverse=True,
            note="Review this dependency.",
            relation="requires",
        )
        assert result.status_code == 200, result.text
        g = result.json()
        latest = g["result"]["edges"][0]
        assert latest["status"] == status and latest["source"] == edge["target"]
    assert (
        action(client, p, c, s, "apply", confirm=True, request="Different project").status_code
        == 409
    )
    assert client.get(p + "/" + s["id"]).json()["stale"]
    assert client.get(core_path(p)).json() == c
    g2 = launch(client, p, c, "graph", regenerate=True)
    assert g2["id"] != g["id"] and client.get(p + "/" + g["id"]).json()["stale"]


def test_checklist(client, model):
    p, c = setup(client)
    path = core_path(p) + "/deliverables"
    items = client.get(path).json()
    items["items"].append({"label": "Test plan", "done": True})
    change = {**items, "sequence": c["sequence"]}
    r = client.patch(path, json=change)
    assert r.status_code == 200 and r.json() == client.get(path).json()
    assert client.patch(path, json=change).status_code == 409
    assert c == client.get(core_path(p)).json()


def test_ownership(client, model):
    p, c = setup(client)
    g = launch(client, p, c, "graph")
    s = launch(client, p, c, "simulation", simulation=plan(g))
    with TestClient(app) as other:
        other.post("/api/v1/session")
        assert other.get(p).status_code == 404
        assert other.get(core_path(p) + "/deliverables").status_code == 404
        assert other.get(p + "/" + s["id"]).status_code == 404
        assert other.post(p + "/" + g["id"] + "/cancel").status_code == 404
        assert (
            other.post(p, json=dict(kind="all", sequence=c["sequence"], consent=True)).status_code
            == 404
        )
        for op, payload in [
            ("review", dict(action="confirm", subject="e")),
            ("save", {}),
            ("discard", {}),
            ("apply", dict(request="Private", confirm=True)),
            ("question", dict(subject="0")),
            ("agreement", dict(subject="x", action="agreed", confirmation=True, note="x")),
        ]:
            assert action(other, p, c, s, op, **payload).status_code == 404
    own, _ = setup(client)
    assert client.get(own + "/" + s["id"]).status_code == 404


def test_queue_cancellation_and_duplicate(client, model, monkeypatch):
    p, c = setup(client)
    held = []
    monkeypatch.setattr(intelligence, "worker", held.append)
    args = dict(sequence=c["sequence"], kind="time", consent=True)
    a = client.post(p, json=args).json()[0]
    assert client.post(p, json=args).json()[0]["id"] == a["id"] and len(held) == 1
    assert client.post(p + "/" + a["id"] + "/cancel").json()["status"] == "cancelled"
    from app.services.studies import worker

    worker(held[0])
    assert len(model.calls) == 2
    assert client.post(p, json=args).json()[0]["id"] != a["id"]
    reply(client, core_path(p), c, "Stripe", True)
    worker(held[-1])
    assert client.get(p).json()[0]["status"] == "outdated"


def test_graph_rules():
    nodes = [{"id": k} for k in "abcdef"]
    edges = [
        dict(id=str(i), source=x, target=y, relation=r, status="confirmed")
        for i, (x, y, r) in enumerate(
            [
                ("a", "b", "requires"),
                ("a", "c", "affects"),
                ("c", "a", "enables"),
                ("d", "c", "conflicts with"),
                ("b", "c", "requires testing"),
                ("d", "e", "requires security review"),
            ]
        )
    ]
    levels, paths = traverse(nodes, edges, "b")
    assert levels == dict(b=0, a=1, c=1, d=2, e=3)
    assert paths["c"] == "4"
    edges[1]["status"] = "rejected"
    edges[4]["status"] = "suggested"
    assert traverse(nodes, edges, "b", False)[0] == dict(b=0, a=1)
    with pytest.raises(ValueError):
        traverse(nodes, edges, "foreign")
    with pytest.raises(ValueError):
        traverse(nodes, edges * 17, "b")
    with pytest.raises(ValueError):
        build_graph(
            [], Dependencies(extra=[dict(label="fake", kind="security", reason="x")], edges=[])
        )


def test_ranges():
    tasks = [dict(node="a", low=1.5, high=3), dict(node="b", low=1, high=2)]
    e = Estimate(tasks=tasks, rate=123.25, capacity=8)
    assert effort(e, {"a", "b"}) == dict(
        hours=["2.50", "5.00"], days=["0.31", "0.63"], currency="INR", cost=["308.13", "616.25"]
    )
    with pytest.raises(ValueError):
        effort(e, {"a"})
    with pytest.raises(ValidationError):
        Estimate(tasks=tasks + tasks)
    with pytest.raises(ValidationError):
        Estimate(tasks=tasks, hours=2)
    with pytest.raises(ValidationError):
        Launch(kind="time", consent=True, sequence=1, stages=["a", "A"])


@pytest.mark.parametrize(
    "values",
    [
        {"hours": -1},
        {"rate": float("nan")},
        {"capacity": 0},
        {"capacity": 25},
        {"hours": True},
        {"rate": 1e8},
        {"currency": "<js>"},
        {"tasks": [{"node": "x", "low": 4, "high": 1}]},
    ],
)
def test_numbers(values):
    with pytest.raises(ValidationError):
        Estimate(**values)


def test_provider_adapter_and_no_financial_inputs(client, model, monkeypatch):
    import json
    from types import SimpleNamespace

    from app.schemas.intelligence import Dependencies, Explanation, Gaps, Risks
    from app.services import providers

    p, c = setup(client)
    schemas = {s.__name__: s for s in (Risks, Gaps, Dependencies, Explanation)}
    seen = []

    async def response(self, path, payload, *, long_task=None):
        assert path == "/chat/completions" and payload["store"] is False
        data = json.loads(payload["messages"][1]["content"])
        spec = payload["response_format"]["json_schema"]
        schema = schemas[spec["name"]]
        assert long_task == ("Change simulation" if schema is Explanation else None)
        assert spec["strict"] and "$ref" not in json.dumps(spec["schema"])
        assert "exclusiveMaximum" not in json.dumps(spec["schema"])
        assert "88991" not in str(data) and "estimate" not in json.loads(data["data"])
        seen.append(schema)
        value = intel_fixtures.response(SimpleNamespace(context=data["data"]), schema)
        return {"choices": [{"finish_reason": "stop", "message": {"content": json.dumps(value)}}]}

    monkeypatch.setattr(providers.ChatProvider, "_call", response)
    monkeypatch.setattr(providers, "provider", providers.ChatProvider)
    g = launch(client, p, c)["graph"]
    launch(client, p, c, "simulation", simulation=plan(g, estimate=dict(hours=2, rate=88991)))
    assert seen == list(schemas.values())


def test_brief_after_intelligence(client, model):
    p, c = setup(client)
    launch(client, p, c)
    path = core_path(p) + "/brief"
    edit = client.patch(path, json={"sequence": c["sequence"], "sections": {"Budget": "₹1000"}})
    assert edit.status_code == 200
    assert client.get(path + "/export?format=pdf").content.startswith(b"%PDF")
    assert "₹1000" in client.get(path + "/export?format=md").text
    from app.services.documents import SECTIONS, markdown

    out = markdown(dict.fromkeys(SECTIONS, "• <raw> [unsafe](link)"), [])
    assert r"- \<raw\> \[unsafe\]\(link\)" in out and "<raw>" not in out


def test_preconditions_rate_and_stale_graph(client, model, monkeypatch):
    from app.core.config import settings

    p, c = setup(client)
    assert (
        client.post(p, json=dict(sequence=c["sequence"], consent=False, kind="time")).status_code
        == 422
    )
    g = launch(client, p, c, "graph")
    bad = plan(g)
    bad["target"] = str(uuid4())
    args = dict(kind="simulation", consent=True, sequence=c["sequence"], simulation=bad)
    assert client.post(p, json=args).status_code == 422
    args.update(simulation={**plan(g), "graph_revision": 99})
    assert client.post(p, json=args).status_code == 409
    monkeypatch.setattr(settings, "ai_requests_per_minute", 1)
    assert (
        client.post(p, json=dict(sequence=c["sequence"], consent=True, kind="time")).status_code
        == 429
    )
