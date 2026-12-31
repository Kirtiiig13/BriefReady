"""The hackathon clothing shop example, using only the test provider."""

from tests import test_analysis
from tests.fixtures_ai import Fixture, install
from tests.test_intelligence import action, launch, plan
from tests.test_phase21 import answered_shop
from tests.test_scope import Desk

model = test_analysis.model


def test_seller_change_preserves_budget_and_baseline(client, model, monkeypatch):
    path, original = answered_shop(client, monkeypatch)
    core = client.post(path + "/brief/generate", json={"sequence": original["sequence"]}).json()
    # Bind the test helpers to this already answered analysis.
    desk = Desk.__new__(Desk)
    desk.c, desk.core, desk.path, desk.scope = client, core, path, path + "/scope"
    install(Fixture())
    version = desk.freeze(extras={"Exclusions": "Multi-vendor seller dashboards"})
    assert desk.respond(version, desk.link(version)["token"]).status_code == 200
    frozen = desk.get()["versions"][0]
    assert "₹80,000" in frozen["shared"]["Budget"]
    assert "8 weeks" in frozen["shared"]["Timeline"]
    intel = path + "/intelligence"
    graph = launch(client, intel, core, "graph")
    proposal = "Add a multi-vendor seller dashboard where sellers manage their own products."
    check = desk.job("shield", version_id=version, request=proposal)
    params = plan(
        graph, change="add", estimate=dict(hours=16, rate=500, capacity=8, currency="INR")
    )
    params["description"] = proposal
    params["target"] = next(
        x["id"] for x in graph["result"]["nodes"] if "admin panel" in x["label"].lower()
    )
    sim = launch(client, intel, core, "simulation", simulation=params)
    report = sim["result"]["report"]
    assert report["cost"] == ["8000.00"] and report["days"] == ["2.00"]
    assert action(client, intel, core, sim, "save").is_success
    assert desk.get()["versions"][0]["shared"] == frozen["shared"]
    item = desk.send(
        "/changes",
        study_id=check["id"],
        subject=check["result"]["items"][0]["id"],
        operation="add",
        requested_by="Sample client",
        reason="Seller accounts",
        wording=proposal,
        simulation_id=sim["id"],
    )
    pid = path.split("/")[4]
    assert client.get("/api/v1/workspace-activity").json()[pid]["pending"] == 1
    for status in ("under review", "proposed", "accepted", "applied"):
        c = desk.get()["changes"][0]
        assert "8000.00" in c["data"]["estimate"]
        result = client.patch(
            desk.scope + "/changes/" + item["id"],
            json=dict(
                status=status,
                actor="Sample freelancer",
                revision=c["revision"],
                sequence=core["sequence"],
                confirm=True,
            ),
        )
        assert result.status_code == 200, result.text
    board = desk.get()
    draft, old = board["versions"]
    assert board["baseline"] == version and old["shared"] == frozen["shared"]
    assert old["locked"] and not draft["locked"] and not draft["approvals"]
    assert desk.c.get(desk.scope + "/compare?left=" + version + "&right=" + draft["id"]).json()[
        "changes"
    ]
    summary = client.get("/api/v1/workspace-activity").json()[pid]
    assert summary["pending"] == 0 and summary["approved"] == 1 and summary["scope"] == 2
