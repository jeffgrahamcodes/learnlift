from typing import Annotated

from pydantic import ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    openai_api_key: str | None = None
    openai_model: str | None = None
    allowed_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]
    daily_request_limit: int = 1000

    # Test only: deterministic stand-in for moderation and the coach (app/stub.py)
    ai_stub: bool = False
    # Test only: lifts the per-network minute limit for the e2e backend, where every
    # request comes from 127.0.0.1
    e2e_lift_network_limit: bool = False
    # For the deploy check of which X-Forwarded-For entry to trust. Logs only the
    # header's entry count and the chosen address. Off unless set.
    address_check_log: bool = False
    # The whole feedback request is capped at this many seconds (spec E3)
    request_cap_seconds: float = 45.0

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("openai_api_key", "openai_model", mode="before")
    @classmethod
    def blank_is_unset(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @model_validator(mode="after")
    def required_values(self) -> "Settings":
        missing = []
        if not self.openai_model:
            missing.append("OPENAI_MODEL is not set")
        if not self.ai_stub and not self.openai_api_key:
            missing.append("OPENAI_API_KEY is not set (it's required unless AI_STUB=true)")
        if missing:
            raise ValueError("; ".join(missing))
        return self


def load_settings(**overrides: object) -> Settings:
    """Read settings, or stop with a plain message naming what's wrong."""
    try:
        return Settings(**overrides)
    except ValidationError as exc:
        problems = []
        for error in exc.errors(include_input=False, include_url=False):
            field = ".".join(str(part) for part in error["loc"]).upper()
            if field:
                problems.append(f"{field} is not valid")
            else:
                problems.append(error["msg"].removeprefix("Value error, "))
        raise SystemExit(
            "LearnLift API can't start: "
            + "; ".join(problems)
            + ". Set it in backend/.env or the environment (see backend/.env.example)."
        ) from None
