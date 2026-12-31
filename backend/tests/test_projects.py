import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database.session import SessionFactory
from app.main import app
from app.models.project import Workspace

url = "/api/v1/projects"


def test_health(client):
    assert client.get("/api/v1/health").json()["status"] == "ok"
    assert client.get("/openapi.json").status_code == 200


def test_session(client):
    r = client.post("/api/v1/session")
    assert r.status_code == 204 and not r.content
    assert "httponly" in r.headers["set-cookie"].lower()
    assert "samesite=strict" in r.headers["set-cookie"].lower()
    token = client.cookies["br_workspace"]
    with SessionFactory() as db:
        assert not db.scalar(select(Workspace).where(Workspace.token_hash == token))
    assert "set-cookie" not in client.post("/api/v1/session").headers
    assert client.get(url).json() == []


def test_crud(client):
    assert client.get(url).json() == []
    data = {"name": "  Market  ", "client_name": "M", "original_request": "  हेलो 🪴\n"}
    r = client.post(url, json=data)
    assert r.status_code == 201
    result = r.json()
    assert result["name"] == "Market" and result["original_request"] == data["original_request"]
    assert "workspace_id" not in result
    assert result["created_at"].endswith("Z")
    path = url + "/" + result["id"]
    assert client.get(path).json() == result
    edit = dict(
        name="A", status="active", client_name=None, description="New", original_request="Hello"
    )
    r = client.patch(path, json=edit)
    assert r.status_code == 200 and r.json()["version"] == 2
    with TestClient(app) as reopened:
        reopened.cookies.update(client.cookies)
        assert reopened.get(path).json() == dict(r.json(), **edit)
        summary = reopened.get(url).json()[0]
        assert "original_request" not in summary and summary["name"] == "A"
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404
    assert client.get(url).json() == []


def test_isolation(client):
    p = client.post(url, json={"name": "Private"}).json()
    path = url + "/" + p["id"]
    with TestClient(app) as other:
        assert other.get(url).json() == []
        assert other.get(path).status_code == 404
        assert other.patch(path, json={"name": "No"}).status_code == 404
        assert other.delete(path).status_code == 404
        other.cookies.clear()
        other.cookies.set("br_workspace", "invented")
        assert other.get(path).status_code == 404
    assert client.get(path).json() == p


def test_conflicts(client):
    p = client.post(url, json={"name": "Versioned"}).json()
    path = url + "/" + p["id"]
    client.patch(path, json={"name": "New", "version": 1})
    assert client.patch(path, json={"name": "Stale", "version": 1}).status_code == 409
    assert client.delete(path + "?version=1").status_code == 409


@pytest.mark.parametrize(
    "bad",
    [
        {},
        {"name": " "},
        {"name": "a" * 121},
        {"name": "x", "status": "done"},
        {"name": "x", "workspace_id": "1"},
        {"name": "x", "description": "a" * 4001},
        {"name": "x", "original_request": "r" * 50001},
        {"name": "x\0"},
    ],
)
def test_validation(client, bad):
    assert client.post(url, json=bad).status_code == 422


def test_invalid_patch(client):
    p = client.post(url, json={"name": "Untouched"}).json()
    for bad in ({}, {"name": None}, {"status": None}, {"description": None}, {"id": p["id"]}):
        assert client.patch(url + "/" + p["id"], json=bad).status_code == 422


def test_origins(client):
    assert (
        client.post(url, json={"name": "y"}, headers={"origin": "https://other.test"}).status_code
        == 403
    )
    r = client.get(url, headers={"origin": "http://127.0.0.1:5173"})
    assert r.headers["access-control-allow-credentials"] == "true"
    assert r.headers["cache-control"] == "no-store"


def test_browser_cannot_save_without_session_cookie(client):
    headers = {"X-Require-Workspace": "1"}
    assert client.post(url, json={"name": "No orphan"}, headers=headers).status_code == 401
    client.post("/api/v1/session")
    assert client.post(url, json={"name": "Accepted"}, headers=headers).status_code == 201
    client.cookies.clear()
    assert client.get(url, headers=headers).status_code == 401
