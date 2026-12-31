import re
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)
    app_env: Literal["local", "test", "production"] = "local"
    database_url: str = "sqlite:///./briefready.db"
    allowed_origins: str = ",".join(
        f"http://{host}:{port}"
        for host in ("127.0.0.1", "localhost")
        for port in (5173, 4173, 8000)
    )
    cookie_secure: bool = False
    ai_enabled: bool = True
    ai_instance_per_minute: int = Field(18, ge=1, le=120)
    ai_instance_per_day: int = Field(150, ge=1, le=5000)
    workspace_creations_per_minute: int = Field(60, ge=1, le=1000)
    db_pool_size: int = Field(4, ge=1, le=20)
    db_max_overflow: int = Field(2, ge=0, le=10)
    ai_provider: str = "adaption"
    ai_model: str | None = None
    ai_api_key: SecretStr | None = None
    ai_base_url: str = ""
    ai_timeout_seconds: float = Field(120, ge=1, le=120)
    ai_simulation_timeout_seconds: float = Field(240, ge=1, le=600)
    ai_stress_timeout_seconds: float = Field(240, ge=1, le=600)
    ai_max_retries: int = Field(1, ge=0, le=3)
    ai_max_tokens: int = Field(8192, ge=256, le=32768)
    ai_run_timeout_seconds: int = Field(300, ge=5, le=600)
    ai_requests_per_minute: int = Field(10, ge=1, le=120)

    review_hours: int = Field(24, ge=1, le=168)
    review_limit: int = Field(60, ge=1, le=1000)
    readiness_weights: list[int] = Field(
        default_factory=lambda: [25, 20, 15, 10, 10, 10, 10], min_length=7, max_length=7
    )

    @property
    def stress_request_seconds(self) -> float:
        # Leave headroom for the outer job deadline to report a specific failure.
        return min(self.ai_stress_timeout_seconds, self.ai_run_timeout_seconds - 1)

    @property
    def simulation_request_seconds(self) -> float:
        return min(self.ai_simulation_timeout_seconds, self.ai_run_timeout_seconds - 1)

    @property
    def bootstrap(self) -> bool:
        return self.app_env == "production" and self.allowed_origins == "bootstrap"

    @property
    def origins(self) -> list[str]:
        if self.bootstrap:
            return []
        return [s.strip() for s in self.allowed_origins.split(",") if s.strip()]

    @model_validator(mode="after")
    def check_environment(self):
        if any(not 1 <= w <= 100 for w in self.readiness_weights):
            raise ValueError("Use seven weights from 1 through 100")
        for prefix in ("postgres://", "postgresql://"):
            if self.database_url.startswith(prefix):
                self.database_url = self.database_url.replace(prefix, "postgresql+psycopg://", 1)
        if (not self.origins and not self.bootstrap) or "*" in self.allowed_origins:
            raise ValueError("Configure explicit frontend origins")
        if self.app_env != "production":
            return self
        if not self.cookie_secure:
            raise ValueError("Set COOKIE_SECURE=true for production")
        try:
            db = make_url(self.database_url)
            valid = (
                db.drivername == "postgresql+psycopg"
                and db.host
                and db.database
                and db.username
                and db.password
                and db.query.get("sslmode", "require") in ("require", "verify-ca", "verify-full")
            )
        except (ValueError, ArgumentError):
            valid = False
        if not valid:
            raise ValueError("DATABASE_URL needs a complete PostgreSQL connection with TLS")
        for origin in self.origins:
            try:
                url = urlsplit(origin)
                host = url.hostname or ""
                valid = (
                    url.scheme == "https"
                    and host
                    and "." in host
                    and host != "127.0.0.1"
                    and not host.endswith(".invalid")
                    and re.fullmatch(r"[a-z0-9.-]+", host)
                    and origin
                    == "https://" + host + (f":{url.port}" if url.port and url.port != 443 else "")
                )
            except ValueError:
                valid = False
            if not valid:
                raise ValueError(
                    "ALLOWED_ORIGINS needs exact HTTPS origins without paths or trailing slashes"
                )
        if self.bootstrap and self.ai_enabled:
            raise ValueError("Set AI_ENABLED=false during closed bootstrap")
        return self


settings = Settings()
