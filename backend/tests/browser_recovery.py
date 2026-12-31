"""Local end-to-end test fixture. Fail the first matching simulation, then use the usual offline tests."""

import asyncio
import json

from app.schemas.intelligence import Explanation, Risks
from app.services import providers
from tests.browser_app import app as app

fixture = providers.provider()
real = fixture.generate
triggered = set()


async def once(*, instruction, source, schema):
    # Leave a repeatable window in which to exercise cancellation via the UI.
    if schema is Risks:
        await asyncio.sleep(1)
    if (
        schema is Explanation
        and json.loads(source.context)["proposal"].startswith(
            "Add a multi-vendor seller dashboard for test access"
        )
        and source.project_id not in triggered
    ):
        triggered.add(source.project_id)
        raise providers.AIError(
            "AI request timed out. Check your provider before trying again.", 504
        )
    return await real(instruction=instruction, source=source, schema=schema)


fixture.generate = once
