"""Single-process admission budgets. Reserve before scheduling, never charge polling."""

from collections import deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException

from app.core.config import settings

lock = Lock()
ai_starts: deque[float] = deque()
opens: deque[float] = deque()


def consume(times, minute, day=None):
    if settings.app_env != "production":
        return
    now = monotonic()
    with lock:
        horizon = 86400 if day else 60
        while times and times[0] <= now - horizon:
            times.popleft()
        if day and len(times) >= day:
            raise HTTPException(
                429,
                "This server has reached its daily AI allowance. The sample is available.",
                headers={"Retry-After": str(max(1, int(times[0] + 86400 - now) + 1))},
            )
        if len(times) >= minute and times[-minute] > now - 60:
            raise HTTPException(
                429,
                "Server request limit reached. Please wait a minute.",
                headers={"Retry-After": "60"},
            )
        times.append(now)


def new_workspace():
    consume(opens, settings.workspace_creations_per_minute)


def ai_capacity():
    consume(ai_starts, settings.ai_instance_per_minute, settings.ai_instance_per_day)
