"""Request and response models.

Characters are counted as Unicode code points after turning \\r\\n into \\n (spec W1).
Python's len() already counts code points, so an emoji counts as one, as it does in the
browser's countChars().
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator
from pydantic_core import PydanticCustomError

MAX_TEXT = 1000
# Each part of a coach reply (checked in app/coach.py)
MAX_PART = 600
# The previous fix is the last reply's One thing to fix sent back, so it takes the same
# limit. A lower one would turn away every later draft of a piece whose fix was longer.
MAX_PREVIOUS_FIX = MAX_PART

Grade = Literal[6, 7, 8]
PreviousFixStatus = Literal["fixed", "partly", "not_yet"]
ErrorCode = Literal["invalid", "too_long", "empty", "slow_down", "daily_limit", "coach_unavailable"]


def normalize(text: str) -> str:
    return text.replace("\r\n", "\n")


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    text: str = Field(strict=True)
    grade: StrictInt
    previous_fix: Annotated[str, Field(strict=True)] | None = None

    @field_validator("text")
    @classmethod
    def check_text(cls, value: str) -> str:
        value = normalize(value)
        if not value.strip():
            raise PydanticCustomError("empty", "No writing")
        if len(value) > MAX_TEXT:
            raise PydanticCustomError("too_long", "Writing is too long")
        return value

    @field_validator("grade")
    @classmethod
    def check_grade(cls, value: int) -> int:
        if value not in (6, 7, 8):
            raise PydanticCustomError("invalid", "Grade must be 6, 7 or 8")
        return value

    @field_validator("previous_fix")
    @classmethod
    def check_previous_fix(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = normalize(value)
        if not value.strip():
            raise PydanticCustomError("invalid", "Previous fix is empty")
        if len(value) > MAX_PREVIOUS_FIX:
            raise PydanticCustomError("too_long", "Previous fix is too long")
        return value


class Strength(BaseModel):
    quote: str
    why: str


class Feedback(BaseModel):
    whats_working: list[Strength]
    one_thing_to_fix: str
    next_step: str
    previous_fix: PreviousFixStatus | None


class CoachReply(BaseModel):
    """What the model returns (structured output)."""

    kind: Literal["feedback", "not_writing", "write_for_me", "concern"]
    whats_working: list[Strength]
    one_thing_to_fix: str
    next_step: str
    previous_fix: Literal["fixed", "partly", "not_yet", "none"]

    def to_feedback(self) -> Feedback:
        return Feedback(
            whats_working=self.whats_working,
            one_thing_to_fix=self.one_thing_to_fix,
            next_step=self.next_step,
            previous_fix=None if self.previous_fix == "none" else self.previous_fix,
        )


def error_body(code: ErrorCode) -> dict[str, str]:
    return {"outcome": "error", "error": code}
