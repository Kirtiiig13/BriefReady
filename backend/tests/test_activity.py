from fastapi.testclient import TestClient

from app.main import app
from tests import test_analysis
from tests.test_scope import Desk

model = test_analysis.model
url = "/api/v1/workspace-activity"


def test_workspace_summary(client, model):
    d = Desk(client)
    pid = d.path.split("/")[4]

    def current():
        res = client.get(url)
        assert res.status_code == 200
        return res.json()[pid]

    assert current()["state"] == "completed"
    assert current()["score"] is None
    d.send("/assess")
    assert current()["score"] == d.get()["readiness"]["score"]
    v = d.freeze()
    assert current()["scope"] == 1 and current()["approved"] is None
    ticket = d.link(v)
    assert current()["approvals"] == 1
    assert d.respond(v, ticket["token"]).status_code == 200
    assert current()["approved"] == 1 and current()["approvals"] == 2
    assert ticket["token"] not in str(current())
    with TestClient(app) as fresh:
        assert fresh.post("/api/v1/session").status_code == 204
        assert fresh.get(url).json() == {}
    assert client.patch("/api/v1/projects/" + pid, json={"name": "Revised"}).status_code == 200
    assert current()["state"] == "outdated" and current()["score"] is None


def test_workspace_summary_drafts(client):
    projects = "/api/v1/projects"
    created = client.post(
        projects, json={"name": "Shop", "original_request": "private", "description": "Example"}
    ).json()
    result = client.get(url).json()[created["id"]]
    assert result["description"] == "Example" and result["state"] == "draft"
    assert "private" not in str(result)
    assert result["scope"] is None and result["pending"] == 0
