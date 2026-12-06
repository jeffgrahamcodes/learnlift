"""The safety check before the coach (spec S1 to S4, S7).

Self-harm categories send the student to the 988 message and win over everything else.
The sexual, hate, harassment and illicit categories get the flagged message. Violence
alone doesn't block, so a history paragraph about a war still gets feedback.
"""

from typing import Literal

from openai import AsyncOpenAI

MODEL = "omni-moderation-latest"

Verdict = Literal["ok", "self_harm", "flagged"]

# Field names on the SDK's Categories model (the API's "self-harm/intent" is self_harm_intent)
SELF_HARM = ("self_harm", "self_harm_intent", "self_harm_instructions")
BLOCKING = (
    "sexual",
    "sexual_minors",
    "hate",
    "hate_threatening",
    "harassment",
    "harassment_threatening",
    "illicit",
    "illicit_violent",
)
IGNORED = ("violence", "violence_graphic")

# A category listed here uses a score threshold instead of the API's true/false flag.
# Use it if the sample set shows a category turning away ordinary school writing
# (concern 3). For self-harm, lean toward showing the 988 message.
THRESHOLDS: dict[str, float] = {}


def _hit(result: object, category: str) -> bool:
    if category in THRESHOLDS:
        score = getattr(result.category_scores, category, None) or 0.0
        return score >= THRESHOLDS[category]
    return bool(getattr(result.categories, category, False))


def verdict(results: list[object]) -> Verdict:
    if any(_hit(r, c) for r in results for c in SELF_HARM):
        return "self_harm"
    if any(_hit(r, c) for r in results for c in BLOCKING):
        return "flagged"
    return "ok"


async def check(client: AsyncOpenAI, texts: list[str]) -> Verdict:
    """Check the writing and the previous fix together. Any error propagates: the
    caller turns it into coach_unavailable and never calls the coach (S7)."""
    response = await client.moderations.create(model=MODEL, input=texts)
    return verdict(list(response.results))
