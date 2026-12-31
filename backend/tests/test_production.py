"""Offline checks. No test reads a production database or performs live inference."""

import os
import secrets
import subprocess
import sys
from collections import deque
from datetime import timedelta
from uuid import UUID

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import text

from app.core import capacity
from app.core.config import Settings, settings
from app.core.health import ready
from app.database.session import SessionFactory
from app.main import app
from app.models.analysis import AnalysisRun
from app.models.intelligence import Study
from app.models.project import utcnow
from app.services import providers
from app.services.recovery import reconcile
from tests import test_analysis
from tests.test_intelligence import launch, setup

model = test_analysis.model
ORIGIN = "https://shop.example.org"
SESSION = "/api/v1/session"
HEADERS = {"Origin": ORIGIN}
BASE = dict(
    app_env="production",
    database_url="postgres://tester:fixture@db.example.org/preflight",
    cookie_secure=True,
    allowed_origins=ORIGIN,
    ai_enabled=False,
)


def production(**args):
    return Settings(_env_file=None, **{**BASE, **args})


@pytest.mark.parametrize(
    "bad",
    [
        dict(database_url="sqlite:///./briefready.db"),
        dict(database_url="postgresql://localhost"),
        dict(database_url=BASE["database_url"] + "?sslmode=disable"),
        dict(cookie_secure=False),
        dict(allowed_origins="http://localhost:5173"),
        dict(allowed_origins="https://*.example.org"),
        dict(allowed_origins=ORIGIN + "/"),
        dict(allowed_origins=ORIGIN + "?x=1"),
        dict(allowed_origins="https://uid@shop.example.org"),
        dict(allowed_origins="bootstrap", ai_enabled=True),
        dict(db_pool_size=0),
    ],
)
def test_invalid_config_fails_closed(bad):
    with pytest.raises(ValidationError):
        production(**bad)


def test_driver_and_bootstrap():
    assert production().database_url.startswith("postgresql+psycopg://")
    assert production(allowed_origins="bootstrap").origins == []
    assert production().origins == [ORIGIN]


@pytest.fixture
def deployed(monkeypatch):
    # Production cookie name is fixed at module import. Exercise that name in an HTTPS context.
    from app.services import workspaces

    monkeypatch.setattr(workspaces, "COOKIE", "__Host-br_workspace")
    for key in ("app_env", "allowed_origins", "cookie_secure", "ai_enabled"):
        monkeypatch.setattr(settings, key, getattr(production(), key))
    monkeypatch.setattr(capacity, "opens", deque())
    monkeypatch.setattr(capacity, "ai_starts", deque())
    with TestClient(app, base_url=ORIGIN) as c:
        yield c


def test_probes_remain_open_while_waiting_for_domain(deployed, monkeypatch):
    monkeypatch.setattr(settings, "allowed_origins", "bootstrap")
    assert deployed.get("/api/v1/live").json() == {"status": "ok"}
    assert deployed.get("/api/v1/health").json()["database"] == "connected"
    assert deployed.post(SESSION, headers=HEADERS).status_code == 503
    assert deployed.get("/api/v1/projects").status_code == 503


def test_https_session_is_host_only_and_isolated(deployed):
    assert deployed.get("/api/v1/projects").status_code == 401
    result = deployed.post(SESSION, headers=HEADERS)
    assert result.status_code == 204
    cookie = result.headers["set-cookie"].lower()
    assert cookie.startswith("__host-br_workspace=") and "domain=" not in cookie
    assert all(part in cookie for part in ("secure", "httponly", "samesite=strict", "path=/"))
    assert result.headers["cache-control"] == "no-store"
    assert (
        result.headers["referrer-policy"] == "no-referrer"
        and len(result.headers["x-request-id"]) == 32
    )
    url = "/api/v1/projects"
    first = deployed.post(url, json={"name": "Example"}, headers=HEADERS)
    assert first.status_code == 201
    target = url + "/" + first.json()["id"]
    assert deployed.get(target).json()["name"] == "Example"
    deployed.cookies.clear()
    assert deployed.post(SESSION, headers=HEADERS).status_code == 204
    assert deployed.get(target).status_code == 404
    assert deployed.delete(target, headers=HEADERS).status_code == 404
    assert deployed.get(url).json() == []


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Origin": "null"},
        {"Origin": "https://foreign.example.org"},
        {**HEADERS, "Sec-Fetch-Site": "cross-site"},
    ],
)
def test_write_origin_required(deployed, headers):
    response = deployed.post(SESSION, headers=headers)
    assert response.status_code == 403
    assert "set-cookie" not in response.headers
    assert response.headers["cache-control"] == "no-store"


def test_bounded_payload_and_disabled_inference(deployed):
    assert deployed.post(SESSION, headers=HEADERS).status_code == 204
    r = deployed.post("/api/v1/projects", content=(b"x" * 1048577,), headers=HEADERS)
    assert r.status_code == 413
    assert deployed.get("/api/v1/ai/status").json()["configured"] is False
    assert deployed.post("/api/v1/ai/check", headers=HEADERS).status_code == 503


def test_rate_across_fresh_sessions(deployed, monkeypatch):
    monkeypatch.setattr(settings, "workspace_creations_per_minute", 1)
    assert deployed.post(SESSION, headers=HEADERS).status_code == 204
    assert deployed.post(SESSION, headers=HEADERS).status_code == 204
    deployed.cookies.clear()
    assert deployed.post(SESSION, headers=HEADERS).status_code == 429


def test_process_budget_rolls_off(deployed, monkeypatch):
    monkeypatch.setattr(settings, "ai_instance_per_minute", 1)
    monkeypatch.setattr(settings, "ai_instance_per_day", 2)
    now = [1]
    monkeypatch.setattr(capacity, "monotonic", lambda: now[0])
    capacity.ai_capacity()
    with pytest.raises(HTTPException) as too_fast:
        capacity.ai_capacity()
    assert too_fast.value.status_code == 429
    now[0] += 65
    capacity.ai_capacity()
    now[0] += 65
    with pytest.raises(HTTPException) as daily:
        capacity.ai_capacity()
    assert daily.value.status_code == 429 and "daily" in daily.value.detail
    now[0] += 86400
    capacity.ai_capacity()


def test_release_rejects_bad_env_without_leaking_secrets():
    canary = secrets.token_hex(16)
    env = dict(
        os.environ,
        APP_ENV="production",
        COOKIE_SECURE="false",
        DATABASE_URL=f"postgres://test:{canary}@db.example.org/private",
        AI_API_KEY=canary,
    )
    proc = subprocess.run(
        [sys.executable, "-m", "app.release", "--migrate-only"],
        capture_output=True,
        env=env,
        text=True,
        timeout=15,
    )
    assert proc.returncode != 0 and "stopped" in proc.stderr
    assert canary not in proc.stderr + proc.stdout


def test_readiness_requires_current_revision(monkeypatch):
    from app.core import health

    with SessionFactory() as db:
        assert ready(db)
        assert db.scalar(text("select version_num from alembic_version")) == health.EXPECTED_HEAD
        monkeypatch.setattr(health, "EXPECTED_HEAD", "unknown")
        assert not ready(db)


def test_restart_recovery_releases_only_expired_slots(client, model):
    path, core = setup(client)
    latest = launch(client, path, core, "graph")
    key = UUID(core["id"])
    stamp = utcnow() - timedelta(hours=1)
    with SessionFactory() as db:
        owner = db.get(AnalysisRun, key)
        expired = AnalysisRun(
            project_id=owner.project_id,
            workspace_id=owner.workspace_id,
            project_version=2,
            slot=2,
            title="Kept",
            original_request="Remember this input",
            provider="test",
            model="sample",
            status="reading",
            created_at=stamp,
        )

        def queued(kind, ts):
            return Study(
                run_id=key,
                kind=kind,
                slot=kind,
                provider="test",
                model="sample",
                options={"proposal": "Seller dashboard"},
                inputs={},
                answer_version=1,
                status="queued",
                updated_at=ts,
            )

        old = queued("simulation", stamp)
        fresh = queued("time", utcnow())
        db.add_all([old, expired, fresh])
        db.commit()
        assert reconcile() == (1, 1)
        assert reconcile() == (0, 0)
        db.expire_all()
        assert (
            old.status == "failed"
            and old.slot is None
            and old.options["proposal"] == "Seller dashboard"
        )
        assert expired.slot is None and expired.original_request == "Remember this input"
        assert fresh.status == "queued" and fresh.slot == "time"
        assert (
            owner.status == "completed" and db.get(Study, UUID(latest["id"])).status == "completed"
        )
        db.delete(fresh)
        db.commit()


def test_disabled_provider_fails_before_network(monkeypatch):
    monkeypatch.setattr(settings, "ai_enabled", False)
    with pytest.raises(providers.AIError) as disabled:
        providers.config()
    assert disabled.value.status == 503
