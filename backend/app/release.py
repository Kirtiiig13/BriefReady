"""Run from backend using python -m app.release. No reloader, shared process, or shell interpolation."""

import argparse
import os
import sys


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--migrate-only", action="store_true")
    modes.add_argument("--serve-only", action="store_true")
    args = parser.parse_args()
    if os.getenv("APP_ENV") != "production":
        raise ValueError("APP_ENV")
    from app.core.config import settings

    if settings.ai_enabled:
        from app.services.providers import config

        config()
    if not args.migrate_only:
        port = int(os.environ["PORT"])
        if not 0 < port <= 65535:
            raise ValueError("PORT")
    from app.core.health import ready
    from app.database.session import SessionFactory, engine

    if not args.serve_only:
        from alembic import command
        from alembic.config import Config

        command.upgrade(Config("alembic.ini"), "head")
    with SessionFactory() as db:
        if not ready(db):
            raise RuntimeError("schema")
    engine.dispose()
    print(
        "BriefReady schema ready. "
        + ("Closed bootstrap." if settings.bootstrap else "Origins configured."),
        flush=True,
    )
    if args.migrate_only:
        return
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        workers=1,
        access_log=False,
        proxy_headers=False,
        timeout_graceful_shutdown=20,
    )


def main():
    try:
        run()
    except Exception as exc:
        # Avoid driver exception text and validation input echo in hosted build/runtime logs.
        fields = ""
        if hasattr(exc, "errors") and type(exc).__name__ == "ValidationError":
            fields = ", ".join(str(e["loc"][0]).upper() for e in exc.errors() if e.get("loc"))
        if type(exc).__name__ == "ValidationError":
            fields = fields or "DATABASE_URL, COOKIE_SECURE, ALLOWED_ORIGINS or bootstrap settings"
        elif type(exc).__name__ == "AIError":
            fields = "AI_ENABLED, AI_PROVIDER, AI_MODEL, AI_API_KEY and AI_BASE_URL"
        elif type(exc).__name__ in ("ValueError", "KeyError"):
            fields = "APP_ENV and PORT"
        print(
            f"BriefReady release stopped ({type(exc).__name__}). Check {fields or 'PostgreSQL, TLS and the migration head'}. No traffic accepted.",
            file=sys.stderr,
        )
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
