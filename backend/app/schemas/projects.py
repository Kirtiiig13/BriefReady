from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

Status = Literal["draft", "active", "archived"]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(max_length=4000)]
RequestText = Annotated[str, StringConstraints(max_length=50000)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @field_validator("*", mode="before")
    @classmethod
    def valid_text(cls, v):
        if isinstance(v, str) and "\x00" in v:
            raise ValueError("Null characters are not supported")
        return v

    @field_validator("client_name", mode="before", check_fields=False)
    @classmethod
    def normalize_client(cls, v):
        return v.strip() or None if isinstance(v, str) else v


class CreateProject(Input):
    name: Name
    client_name: Name | None = None
    description: Description = ""
    original_request: RequestText = ""
    status: Status = "draft"


class EditProject(Input):
    name: Name | None = None
    client_name: Name | None = None
    description: Description | None = None
    original_request: RequestText | None = None
    status: Status | None = None
    version: int | None = Field(None, ge=1)

    @model_validator(mode="after")
    def validate_patch(self):
        if not self.model_fields_set - {"version"}:
            raise ValueError("Supply at least one project field")
        if any(getattr(self, k) is None for k in self.model_fields_set - {"client_name"}):
            raise ValueError("Only the client name can be cleared with null")
        return self


class Summary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    client_name: str | None
    status: Status
    version: int
    created_at: datetime
    updated_at: datetime

    @field_validator("created_at", "updated_at")
    @classmethod
    def ensure_utc(cls, v):
        return v if v.tzinfo else v.replace(tzinfo=timezone.utc)


class ProjectOut(Summary):
    description: str
    original_request: str
