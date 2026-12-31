"""Interfaces shared by hosted adapters and test fixtures."""

from typing import Protocol, TypeVar

from pydantic import BaseModel

from app.agents.contracts import Findings, Question, Source

T = TypeVar("T", bound=BaseModel)


class StructuredProvider(Protocol):
    async def generate(self, *, instruction: str, source: Source, schema: type[T]) -> T: ...


class PreflightPipeline(Protocol):
    async def review(self, source: Source) -> tuple[Findings, tuple[Question, ...]]: ...
