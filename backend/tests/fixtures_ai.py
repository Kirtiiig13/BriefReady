"""Deterministic provider for automated tests only. No network activity."""

import asyncio

from pydantic import SecretStr

from app.agents.intake import Extraction, Interview, Review
from app.core.config import settings
from app.services import providers

SAMPLE = "🛍 Build a shop with payments and payments quickly."
STORE = (
    "We need an online shop for Orchid, our stationery brand. "
    "The shop needs product pages, a cart and online payments. "
    "We want to launch quickly. Our team will upload product photos."
)
CASES = [
    "Build an e-commerce website with product pages.",
    "I want a portfolio website.",
    "Create a food delivery application.",
    "Build a school management system.",
    "Create an AI chatbot.",
    "I need a mobile fitness application.",
    "Something.",
    "Budget is $500 and budget is $800.",
]


def item(text, kind="functional", status="confirmed", label=None, occurrence=0, conflict=False):
    return dict(
        label=label or text,
        kind=kind,
        status=status,
        quote=text if status in ("confirmed", "unclear") else "",
        occurrence=occurrence,
        conflict=conflict,
    )


class Fixture:
    def __init__(self, delay=0):
        self.calls = []
        self.delay = delay

    async def generate(self, *, instruction, source, schema):
        self.calls.append(schema)
        if self.delay:
            await asyncio.sleep(self.delay)
        if schema not in (Review, Interview, Extraction):
            from tests.intel_fixtures import response

            return schema.model_validate(response(source, schema))
        if schema == Review:
            return Review(
                conflict="incompatible" in source.context,
                reason="Check the previous decision.",
                followup="Should refunds be processed automatically or manually?",
                priority="medium",
                category="integrations",
            )
        if schema == Interview and source.original_request == STORE:
            return Interview.model_validate(
                {
                    "questions": [
                        dict(
                            index=5,
                            question="Which payment gateway will you use?",
                            priority="high",
                            category="integrations",
                        ),
                        dict(
                            index=3,
                            question="Which date should we plan to launch by?",
                            priority="high",
                            category="timeline",
                        ),
                        dict(
                            index=6,
                            question="How should refunds be handled?",
                            priority="medium",
                            category="features",
                        ),
                    ]
                }
            )
        if schema == Interview and source.original_request in CASES:
            # Exercise per-item local repair for the contradictory and vague cases.
            if source.original_request in CASES[-2:]:
                return Interview(questions=[])
            return Interview.model_validate(
                {
                    "questions": [
                        dict(
                            index=1,
                            question="When should we launch?",
                            priority="high",
                            category="timeline",
                        )
                    ]
                }
            )
        if schema == Interview:
            q = dict(
                index=2,
                question="Which payment gateway will you use?",
                priority="high",
                category="integrations",
            )
            return Interview.model_validate(
                {
                    "questions": [
                        q,
                        q,
                        {
                            **q,
                            "index": 1,
                            "question": "What is the deadline?",
                            "category": "timeline",
                            "priority": "medium",
                        },
                    ]
                }
            )
        assert schema == Extraction
        text = source.original_request
        if text == STORE:
            values = [
                item("an online shop for Orchid, our stationery brand", "objective"),
                item("product pages, a cart and online payments"),
                item("Our team will upload product photos", "responsibility"),
                item("launch quickly", "timeline", "unclear"),
                item("Saved carts", "functional", "suggested"),
                item("Payment gateway", "integration", "missing"),
                item("Refund process", "functional", "missing"),
            ]
        elif text == CASES[-1]:
            values = [item("$500", "budget"), item("$800", "budget")]
        elif text == CASES[-2]:
            values = [
                item("Something", "objective", "unclear"),
                item("Project goals", "objective", "missing"),
            ]
        elif text in CASES:
            values = [item(text, "deliverable"), item("Launch date", "timeline", "missing")]
        else:
            values = [
                item("payments", label="payments with free delivery", occurrence=1),
                item("quickly", "timeline"),
                item("Payment gateway", "integration", "missing"),
                item("Saved payment methods", "functional", "suggested"),
                item("a million dollars", "budget"),
                item("payments", occurrence=400),
            ]
        return Extraction.model_validate({"items": values})


def install(model):
    settings.ai_api_key = SecretStr("test-fixture")
    settings.ai_provider = "compatible"
    settings.ai_base_url = "http://127.0.0.1:1/v1"
    settings.ai_model = "test-fixture"
    providers.provider = lambda: model
