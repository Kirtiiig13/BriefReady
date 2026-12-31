"""Enforce the production browser boundary before body parsing and log only route metadata."""

import json
import logging
import time
from uuid import uuid4

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from app.core.config import settings

MAX_BODY = 1024 * 1024
PROBES = {"/api/v1/health", "/api/v1/live"}
log = logging.getLogger("uvicorn.error")


class Boundary:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        started = time.monotonic()
        prod = settings.app_env == "production"
        request_id = uuid4().hex
        method = scope["method"]
        code = None
        category = None

        def emit():
            endpoint = scope.get("endpoint")
            event = dict(
                event="http",
                request_id=request_id,
                operation=getattr(endpoint, "__name__", "boundary"),
                status=code,
                category=category
                or ("server" if code >= 500 else "request" if code >= 400 else "ok"),
                elapsed_ms=round((time.monotonic() - started) * 1000, 1),
            )
            params = scope.get("path_params", {})
            if "study_id" in params or "analysis_id" in params:
                from uuid import UUID

                job = params.get("study_id") or params.get("analysis_id")
                if isinstance(job, UUID):
                    event["job"] = str(job)
            log.info(json.dumps(event))

        async def response(message):
            nonlocal code
            if message["type"] == "http.response.start":
                code = message["status"]
                h = MutableHeaders(scope=message)
                h["Cache-Control"] = "no-store"
                h["X-Content-Type-Options"] = "nosniff"
                h["Referrer-Policy"] = "no-referrer"
                h["X-Frame-Options"] = "DENY"
                h["X-Request-ID"] = request_id
                if prod:
                    h["Content-Security-Policy"] = (
                        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
                    )
                    h["Strict-Transport-Security"] = "max-age=31536000"
                    emit()
            await send(message)

        async def reject(status, detail, reason):
            nonlocal category
            category = reason
            await JSONResponse({"detail": detail}, status)(scope, receive, response)

        headers = Headers(scope=scope)
        if settings.bootstrap and scope["path"] not in PROBES:
            return await reject(503, "Workspace setup in progress.", "bootstrap")
        write = method not in ("GET", "HEAD", "OPTIONS")
        origins = headers.getlist("origin")
        if write and (
            (origins and (len(origins) != 1 or origins[0] not in settings.origins))
            or (prod and not origins)
            or headers.get("sec-fetch-site") == "cross-site"
        ):
            return await reject(403, "Origin not permitted", "origin")
        if write:
            size = headers.get("content-length", "0")
            if not size.isascii() or not size.isdigit() or len(size) > 12 or int(size) > MAX_BODY:
                return await reject(413, "Request exceeds the 1 MiB limit.", "size")
            raw = bytearray()
            while True:
                part = await receive()
                if part["type"] == "http.disconnect":
                    return
                data = part.get("body", b"")
                if len(raw) + len(data) > MAX_BODY:
                    return await reject(413, "Request exceeds the 1 MiB limit.", "size")
                raw.extend(data)
                if not part.get("more_body"):
                    break
            original = receive
            pending = True

            async def replay():
                nonlocal pending
                if pending:
                    pending = False
                    return {"type": "http.request", "body": bytes(raw), "more_body": False}
                return await original()

            receive = replay
        try:
            await self.app(scope, receive, response)
        except Exception as exc:
            if not prod:
                raise
            # No raw exception text, request body, paths, query strings or user headers in logs.
            log.error(
                json.dumps(
                    {"event": "exception", "category": type(exc).__name__, "request_id": request_id}
                )
            )
            if code is None:
                await reject(
                    500, "Request failed. Share the request ID with the operator.", "internal"
                )
