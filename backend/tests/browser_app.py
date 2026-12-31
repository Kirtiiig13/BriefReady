"""Isolated test host, never imported by app.main or the launcher."""

import os

if os.getenv("APP_ENV") != "test" or not os.getenv("DATABASE_URL"):
    raise RuntimeError("Set APP_ENV=test and a disposable DATABASE_URL for browser tests.")
from app.main import app as app  # noqa: E402
from tests.fixtures_ai import Fixture, install  # noqa: E402

install(Fixture(0.5))
