"""Exercise a real Phase 1 -> Phase 2 upgrade in its own disposable file."""

import os
import sqlite3
import subprocess
import sys
from uuid import uuid4


def test_upgrade_preserves_existing_project(tmp_path):
    filename = tmp_path / "migration.db"
    env = {**os.environ, "APP_ENV": "test", "DATABASE_URL": "sqlite:///" + filename.as_posix()}

    def migrate(*args):
        subprocess.run([sys.executable, "-m", "alembic", *args], check=True, env=env)

    migrate("upgrade", "0001")
    workspace = uuid4().hex
    project = uuid4().hex
    stamp = "2026-01-01 12:00:00.000000"
    with sqlite3.connect(filename) as conn:
        conn.execute(
            "INSERT INTO workspaces(id,token_hash,created_at) VALUES(?,?,?)",
            (workspace, "dummy", stamp),
        )
        conn.execute(
            """INSERT INTO projects (id,workspace_id,name,description,original_request,status,created_at,updated_at,version)
            VALUES(?,?,?,?,?,?,?,?,?)""",
            (project, workspace, "Keep me", "", "A café website", "draft", stamp, stamp, 4),
        )
    conn.close()
    migrate("upgrade", "head")
    migrate("check")
    migrate("downgrade", "0001")
    migrate("upgrade", "head")
    with sqlite3.connect(filename) as conn:
        assert conn.execute(
            "SELECT workspace_id,original_request,version FROM projects WHERE id=?", (project,)
        ).fetchone() == (workspace, "A café website", 4)
        assert conn.execute("SELECT COUNT(*) FROM analysis_runs").fetchone() == (0,)
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    conn.close()
