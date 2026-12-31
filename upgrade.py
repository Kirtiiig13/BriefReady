"""Side-by-side migration helper. Run with the installed Phase 5 virtual environment."""

import os
import shutil
import sqlite3
from argparse import ArgumentParser
from contextlib import closing
from pathlib import Path
from tempfile import mkdtemp
from zipfile import ZIP_DEFLATED, ZipFile

from dotenv import dotenv_values
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def snapshot(source, target):
    require(not target.exists(), "Choose a fresh destination.")
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as db:
        version = db.execute("select version_num from alembic_version").fetchone()
        require(
            version == ("0004",),
            "Expected Phase 5 database revision 0004. Check your source.",
        )
        with closing(sqlite3.connect(target)) as copy:
            db.backup(copy)
            require(
                copy.execute("PRAGMA integrity_check").fetchone() == ("ok",),
                "SQLite integrity check failed.",
            )
            require(
                not copy.execute("PRAGMA foreign_key_check").fetchone(),
                "SQLite reference check failed.",
            )
            return copy.execute("select count(*) from projects").fetchone()[0]


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument(
        "--source", type=Path, default=Path.home() / "BriefReady-Phase5" / "BriefReady"
    )
    parser.add_argument(
        "--pg-backup",
        type=Path,
        help="Path to a previously verified custom-format pg_dump",
    )
    args = parser.parse_args()
    old = args.source.resolve()
    new = Path(__file__).resolve().parent
    require(
        old.is_dir()
        and old != new
        and old not in new.parents
        and new not in old.parents,
        "Use a separate Phase 6 directory.",
    )
    envs = [Path("backend/.env"), Path("frontend/.env")]
    require(
        all((old / x).is_file() for x in envs),
        "Missing Phase 5 .env file. Check --source.",
    )
    require(
        (old / "backend/app/main.py").exists()
        and (new / "backend/migrations/versions/0004_scope_controls.py").exists(),
        "Check project roots.",
    )
    database = Path("backend/briefready.db")
    require(
        not any((new / x).exists() for x in [*envs, database]),
        "Phase 6 is already configured. Refusing to overwrite files.",
    )
    require(
        "DATABASE_URL" not in os.environ,
        "DATABASE_URL is set in your shell. Check which database you use before continuing.",
    )
    try:
        config = dotenv_values(old / envs[0], encoding="utf-8-sig")
        url = make_url(config.get("DATABASE_URL", "sqlite:///./briefready.db"))
    except (OSError, ValueError, TypeError, ArgumentError):
        raise SystemExit("Unable to parse database configuration.") from None
    sqlite = url.get_backend_name() == "sqlite"
    if sqlite:
        require(
            url.database in ("./briefready.db", "briefready.db")
            and (old / database).is_file(),
            "Automatic transfer needs the standard backend/briefready.db SQLite file. See the Windows guide.",
        )
    else:
        require(
            url.get_backend_name() in ("postgresql", "postgres"),
            "Unsupported database.",
        )
        require(
            args.pg_backup and args.pg_backup.is_file(),
            "Use --pg-backup with a verified pg_dump archive first.",
        )
        with args.pg_backup.open("rb") as f:
            require(
                f.read(5) == b"PGDMP",
                "Expected a custom-format pg_dump. Verify it with pg_restore --list.",
            )
    backup = Path(mkdtemp(prefix="BriefReady-Backup-", dir=old.parent))
    print("Private backup folder:", backup, flush=True)
    skip = {
        ".git",
        ".venv",
        "venv",
        "node_modules",
        "dist",
        "test-results",
        "playwright-report",
        "__pycache__",
        ".pytest_cache",
        ".ruff_cache",
        ".vite",
    }
    with ZipFile(backup / "source.zip", "x", compression=ZIP_DEFLATED) as archive:
        for folder, dirs, files in os.walk(old):
            dirs[:] = [
                d for d in dirs if d not in skip and not (Path(folder) / d).is_symlink()
            ]
            for name in files:
                f = Path(folder) / name
                if (
                    f.is_symlink()
                    or (name.startswith(".env") and name != ".env.example")
                    or name.endswith((".pyc", ".log", ".zip"))
                    or any(x in name for x in (".db", ".sqlite"))
                ):
                    continue
                archive.write(f, f.relative_to(old))
    with ZipFile(backup / "source.zip") as z:
        require(z.testzip() is None, "Failed to verify source backup.")
    if sqlite:
        count = snapshot(old / database, backup / database.name)
        require(
            snapshot(backup / database.name, new / database) == count,
            "Unexpected project count.",
        )
        print(
            f"SQLite backup and copy verified. Projects across all workspaces: {count}"
        )
    else:
        shutil.copyfile(args.pg_backup, backup / "postgres.dump")
        print(
            "Using your existing PostgreSQL server. Phase 6 uses the existing revision 0004."
        )
    for env in envs:
        shutil.copyfile(old / env, new / env)
    print(
        "Configuration copied privately. Original files preserved. Run Phase 6 migrations next."
    )


if __name__ == "__main__":
    main()
