import os
import tempfile
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

# Ignore the developer's DATABASE_URL. Only use a disposable test database.
tmp = tempfile.TemporaryDirectory()
os.environ["APP_ENV"] = "test"
os.environ["COOKIE_SECURE"] = "false"
os.environ["ALLOWED_ORIGINS"] = "http://127.0.0.1:5173"
os.environ["DATABASE_URL"] = os.getenv(
    "BR_TEST_DATABASE_URL", f"sqlite:///{Path(tmp.name).as_posix()}/tests.db"
)
from app.database.session import engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def migrated():
    cfg = Config("alembic.ini")
    command.upgrade(cfg, "head")
    command.check(cfg)
    yield
    engine.dispose()
    tmp.cleanup()


@pytest.fixture()
def client():
    with TestClient(app) as browser:
        yield browser
