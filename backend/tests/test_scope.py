from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import BytesIO
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.core.config import settings
from app.database.session import SessionFactory
from app.main import app
from app.models.project import utcnow
from app.models.scope import ReviewLink
from app.scope.readiness import level
from app.scope.review import visitors
from tests import intel_fixtures, test_analysis
from tests.test_intelligence import launch, plan, setup

model = test_analysis.model
PUB = "/api/v1/review/"


class Desk:
    def __init__(self, c):
        self.c = c
        self.intel, self.core = setup(c)
        self.path = self.intel.removesuffix("/intelligence")
        self.scope = self.path + "/scope"

    def get(self):
        res = self.c.get(self.scope)
        assert res.status_code == 200, res.text
        return res.json()

    def send(self, url, method="POST", status=200, **kw):
        seq = self.c.get(self.path).json()["sequence"]
        res = self.c.request(method, self.scope + url, json=dict(sequence=seq, **kw))
        assert res.status_code == status, res.text
        return res.json()

    def freeze(self, **kw):
        history = self.get()["versions"]
        return self.send(
            "/versions",
            actor="Kai",
            reason="Review details",
            confirm=True,
            parent=history[0]["id"] if history else "",
            **kw,
        )["id"]

    def job(self, k, expected="completed", **opts):
        id = self.send("/jobs", kind=k, status=202, consent=True, **opts)["id"]
        run = next(s for s in self.get()["jobs"] if s["id"] == id)
        assert run["status"] == expected, run
        return run

    def link(self, v):
        self.send("/versions/" + v + "/approve", confirm=True, actor="Ada")
        return self.send("/versions/" + v + "/links")

    def respond(self, v, token, decision="accept", **kw):
        return self.c.post(
            PUB + "respond",
            json=dict(
                token=token, version_id=v, actor="Dana", decision=decision, confirm=True, **kw
            ),
        )

    def lock(self):
        v = self.freeze()
        assert self.respond(v, self.link(v)["token"]).status_code == 200
        return v

    def review(self, j, action, **kw):
        return self.send(
            "/jobs/" + j["id"] + "/review",
            "PATCH",
            subject=j["result"]["items"][0]["id"],
            revision=j["revision"],
            action=action,
            **kw,
        )


@pytest.fixture
def desk(client, model):
    visitors.clear()
    return Desk(client)


def test_score(desk):
    d = desk
    data = d.get()["readiness"]
    assert data["provisional"] and data["blockers"] and data["score"] < 100
    assert [x["weight"] for x in data["dimensions"]] == [25, 20, 15, 10, 10, 10, 10]
    assert data["dimensions"][0]["points"] == 12.5
    assert data == d.get()["readiness"]
    d.send("/assess", exclusions={"Clarity": "N/A"}, status=422)
    d.send("/assess", exclusions={"Dependencies": "Independent"})
    state = d.get()
    assert state["assessments"][0]["score"] == state["readiness"]["score"]
    assert state["readiness"]["dimensions"][5]["state"] == "excluded"
    assert d.job("explain")["result"]["recommendation"]
    d.job("owners")
    assert d.get()["assessments"][0]["stale"]
    d.send("/assess")
    assert len(d.get()["assessments"]) == 2


@pytest.mark.parametrize(
    "score,expected",
    [
        (39, "Not Ready"),
        (40, "High Uncertainty"),
        (60, "Needs Clarification"),
        (80, "Nearly Ready"),
        (90, "Ready for Review"),
    ],
)
def test_bands(score, expected):
    assert level(score) == expected


def test_links(desk):
    d = desk
    v = d.freeze(extras={"Exclusions": "Native app"})
    d.send("/versions/" + v + "/links", status=409)
    t = d.link(v)

    def read(token):
        return d.c.post(PUB + "open", json=dict(token=token))

    assert read("m" * 43).status_code == 404
    assert read(t["token"]).json()["sections"]["Exclusions"] == "Native app"
    assert all(
        s not in read(t["token"]).text
        for s in [
            "Unconfirmed working notes",
            "Optional AI suggestions",
            "provider",
            "events",
            "snapshot",
            t["token"],
        ]
    )
    with SessionFactory() as db:
        lnk = db.get(ReviewLink, UUID(t["id"]))
        assert lnk.token_hash != t["token"]
        lnk.expires_at = utcnow() - timedelta(hours=1)
        db.commit()
    assert read(t["token"]).status_code == 410
    new = d.link(v)
    d.send("/links/" + new["id"] + "/revoke")
    assert read(new["token"]).status_code == 410
    t = d.link(v)["token"]
    assert d.respond(str(uuid4()), t).status_code == 409
    assert d.respond(v, t, "feedback", feedback="Looks sensible").status_code == 200
    assert d.respond(v, t, "changes", feedback="Add the taxes").status_code == 200
    assert d.respond(v, t).status_code == 410
    assert d.get()["versions"][0]["status"] == "Changes requested"
    d.send("/versions/" + v + "/links", status=409)


def test_lock_and_export(desk):
    d = desk
    v = d.lock()
    data = d.get()
    assert data["baseline"] == v and len(data["versions"][0]["approvals"]) == 2
    path = d.scope + "/versions/" + v + "/export"
    doc = d.c.get(path + "?format=md")
    assert "Mutually approved" in doc.text and "Optional AI suggestions" not in doc.text
    pdf = d.c.get(path)
    assert "APPROVED SCOPE" in PdfReader(BytesIO(pdf.content)).pages[0].extract_text()
    v2 = d.freeze(priorities={data["facts"][0]["id"]: "high"})
    assert d.get()["baseline"] == v
    assert any(
        x["group"] == "Priority"
        for x in d.c.get(d.scope + f"/compare?left={v}&right={v2}").json()["changes"]
    )
    d.send("/versions/" + v + "/restore", actor="Ada", confirm=True)
    versions = d.get()["versions"]
    assert (
        versions[0]["origin"] == "restored"
        and not versions[0]["locked"]
        and versions[-1]["shared"] == data["versions"][0]["shared"]
    )
    assert d.c.get(path + "?format=md").content == doc.content


def test_concurrent_replay(desk):
    v = desk.freeze()
    t = desk.link(v)["token"]
    with ThreadPoolExecutor(max_workers=2) as pool:
        codes = list(pool.map(lambda _: desk.respond(v, t).status_code, range(2)))
    assert sorted(codes) == [200, 410]
    assert len(desk.get()["versions"][0]["approvals"]) == 2


def test_isolation(desk):
    d = desk
    v = d.freeze()
    link = d.link(v)
    with TestClient(app) as outsider:
        other = Desk(outsider)
        assert outsider.get(d.scope).status_code == 404
        other.send("/links/" + link["id"] + "/revoke", status=404)
        other.send("/versions/" + v + "/restore", actor="X", confirm=True, status=404)
        other.send("/jobs", kind="shield", consent=True, version_id=v, request="new", status=404)
        assert outsider.post(PUB + "open", json=dict(token=link["token"])).status_code == 200
    d.freeze()
    assert d.respond(v, link["token"]).status_code == 410


def test_throttle(desk, monkeypatch):
    monkeypatch.setattr(settings, "review_limit", 1)
    assert [desk.c.post(PUB + "open", json=dict(token="x" * 43)).status_code for _ in range(2)] == [
        404,
        429,
    ]


@pytest.mark.parametrize("kind", ["owners", "criteria"])
def test_planning(desk, kind):
    d = desk
    state = d.get()
    d.job(kind)
    d.job(kind, regenerate=True)
    (i,) = d.get()["items"]
    data = {k: v for k, v in i.items() if k not in ("created_at", "id", "revision", "source")}
    data.update(status="agreed", record="Client call", owner="Client", name="Manual test")
    url = "/items/" + i["id"]
    d.send(url, "PATCH", data=data, revision=i["revision"], status=422)
    d.send(url, "PATCH", data=data, revision=i["revision"], confirm=True)
    d.send(url, "PATCH", data=data, revision=i["revision"], confirm=True, status=409)
    assert d.get()["readiness"]["score"] > state["readiness"]["score"]
    result = d.c.post(d.path + "/brief/generate", json=dict(sequence=d.core["sequence"])).json()
    assert "Manual test" in str(result["brief"]["revisions"][0])
    assert "Manual test" in str(d.get()["preview"])
    if kind == "criteria":
        d.send("/jobs", kind=kind, consent=True, missing_only=True, status=409)
    else:
        data["missing"] = True
        d.send(url, "PATCH", data=data, revision=i["revision"] + 1, confirm=True)
        assert d.get()["readiness"]["blockers"] > state["readiness"]["blockers"]


def test_hidden(desk):
    d = desk
    launch(d.c, d.intel, d.core, "graph")
    j = d.job("hidden")
    (row,) = j["result"]["items"]
    assert row["evidence"] == ["payments"]
    for a in ("proposed", "rejected", "open", "graph", "assign"):
        d.review(j, a, owner="Shared")
        j = d.get()["jobs"][0]
    assert d.get()["items"][0]["owner"] == "Shared"
    q = d.review(j, "question")["question_id"]
    assert d.review(d.get()["jobs"][0], "question")["question_id"] == q
    assert d.c.get(d.path).json()["questions"][-1]["sources"][0]["origin"] == "hidden"


def test_stress(desk):
    d = desk
    t = launch(d.c, d.intel, d.core, "time")
    j = d.job("stress")
    x = j["result"]["items"][0]
    assert x["risk_id"] == t["result"]["risks"][0]["id"] and x["quote"] == "payments"
    assert d.get()["readiness"]["dimensions"][2]["total"] == len(t["result"]["risks"])
    assert d.review(j, "question")["question_id"]
    data = d.c.get(d.path).json()
    test_analysis.reply(d.c, d.path, data, "Use Razorpay.", True)
    assert d.get()["jobs"][0]["stale"]


@pytest.mark.parametrize(
    "kind,field,value",
    [
        ("stress", "quote", "invented"),
        ("hidden", "requirement", 90),
        ("criteria", "requirement", 1),
        ("shield", "excerpt", "fake"),
    ],
)
def test_invalid_evidence(desk, kind, field, value, monkeypatch):
    original = intel_fixtures.response

    def bad(*args):
        row = original(*args)
        row["items"][0][field] = value
        return row

    monkeypatch.setattr(intel_fixtures, "response", bad)
    v = desk.freeze()
    assert not desk.job(kind, "failed", version_id=v, request="Something new")["result"]


@pytest.mark.parametrize(
    "op,diff", [("add", "added"), ("modify", "modified"), ("remove", "removed")]
)
def test_shield(desk, op, diff):
    d = desk
    g = launch(d.c, d.intel, d.core, "graph")
    sim = launch(
        d.c,
        d.intel,
        d.core,
        "simulation",
        simulation=plan(g, estimate=dict(hours=10, rate=500, capacity=5)),
    )
    v = d.freeze()
    message = "Seller dashboard|payments|change checkout|unclear"
    assert not d.job("shield", version_id=v, request=message)["options"]["approved"]
    assert d.respond(v, d.link(v)["token"]).status_code == 200
    j = d.job("shield", version_id=v, request=message)
    assert j["options"]["approved"] and len(j["result"]["items"]) == 4
    before = d.get()["versions"][0]
    req = d.send(
        "/changes",
        study_id=j["id"],
        subject=j["result"]["items"][0]["id"],
        operation=op,
        target=d.core["findings"][0]["id"],
        requested_by="Client",
        reason="New audience",
        wording="Seller dashboard",
        simulation_id=sim["id"],
    )
    url = "/changes/" + req["id"]
    for status in ["under review", "proposed", "accepted", "applied"]:
        c = d.get()["changes"][0]
        assert "5000.00" in c["data"]["estimate"]
        res = d.c.patch(
            d.scope + url,
            json=dict(
                status=status,
                actor="Kai",
                revision=c["revision"],
                sequence=d.core["sequence"],
                confirm=True,
            ),
        )
        assert res.status_code == 200, res.text
    assert (
        d.c.patch(
            d.scope + url,
            json=dict(
                status=status,
                actor="Kai",
                revision=c["revision"],
                sequence=d.core["sequence"],
                confirm=True,
            ),
        ).status_code
        == 200
    )
    data = d.get()
    new, old = data["versions"]
    assert (
        data["baseline"] == v
        and new["current"]
        and not new["locked"]
        and old["snapshot"] == before["snapshot"]
    )
    assert any(
        a["group"] == "Requirements" and a["kind"] == diff
        for a in d.c.get(d.scope + "/compare?left=" + v + "&right=" + new["id"]).json()["changes"]
    )
    assert d.respond(new["id"], d.link(new["id"])["token"]).status_code == 200
    assert d.get()["baseline"] == new["id"]


def test_unconfirmed_client_cannot_approve_or_reuse_changed_version(desk):
    d = desk
    v = d.freeze()
    token = d.link(v)["token"]
    assert (
        d.c.post(
            PUB + "respond",
            json=dict(token=token, version_id=v, actor="Client", decision="accept", confirm=False),
        ).status_code
        == 422
    )
    assert (
        d.c.patch(
            d.path + "/brief",
            json=dict(sequence=d.core["sequence"], sections={"Budget": "Awaiting client guidance"}),
        ).status_code
        == 200
    )
    assert d.respond(v, token).status_code == 409
    assert not d.get()["baseline"]


def test_no_application_before_acceptance(desk):
    d = desk
    v = d.lock()
    j = d.job("shield", version_id=v, request="Add a mobile app")
    post = dict(
        study_id=j["id"],
        subject=j["result"]["items"][0]["id"],
        requested_by="Client",
        reason="On the go",
        wording="New app",
        operation="add",
    )
    c = d.send("/changes", **post)
    assert d.send("/changes", **post) == c
    assert (
        d.c.patch(
            d.scope + "/changes/" + c["id"],
            json=dict(
                status="applied",
                revision=1,
                actor="Manager",
                sequence=d.core["sequence"],
                confirm=True,
            ),
        ).status_code
        == 409
    )
    assert d.get()["versions"][0]["id"] == v


def test_provider_wire_and_persisted_session(desk):
    import json

    from app.scope.agents import TASKS
    from app.services.providers import wire_schema

    for schema, _ in TASKS.values():
        data = wire_schema(schema)
        assert "$ref" not in json.dumps(data) and data["additionalProperties"] is False
    d = desk
    d.send("/assess")
    d.freeze()
    state = d.get()
    with TestClient(app, cookies=dict(d.c.cookies)) as again:
        assert again.get(d.scope).json() == state


def test_conflict_blocks_numerical_ready(desk, monkeypatch):
    from app.models.analysis import AnalysisRun
    from app.models.project import Project
    from app.scope.readiness import assess
    from app.services.studies import capture

    d = desk
    monkeypatch.setattr(settings, "readiness_weights", [100, 1, 1, 1, 1, 1, 1])
    with SessionFactory() as db:
        run = db.get(AnalysisRun, UUID(d.core["id"]))
        base = capture(db, run)
        base["facts"] = [base["facts"][0]]
        base["questions"][0]["conflict"] = True
        state = assess(
            db,
            db.get(Project, run.project_id),
            run,
            base,
            {
                k: "Not part of this project"
                for k in (
                    "Risk mitigation",
                    "Responsibilities",
                    "Acceptance",
                    "Dependencies",
                    "Budget & timeline",
                )
            },
        )
        assert state["score"] >= 90 and state["blockers"] and state["level"] != "Ready for Review"


def test_hidden_not_promoted_and_answer_invalidates(desk):
    d = desk
    result = d.job("hidden")
    d.review(result, "proposed")
    assert all(
        "Handover checklist" not in f["text"]
        for f in d.get()["facts"]
        if f["category"] == "confirmed"
    )
    before = d.get()["readiness"]
    test_analysis.reply(d.c, d.path, d.c.get(d.path).json(), "Use Razorpay for payments.", True)
    state = d.get()
    assert state["jobs"][0]["stale"]
    assert state["readiness"]["signature"] != before["signature"]
