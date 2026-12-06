"""S1 to S4, S7: moderation runs first, self-harm wins, violence alone doesn't block."""

import asyncio

import httpx
import openai
import pytest

from app.moderation import BLOCKING, SELF_HARM
from tests.conftest import post_feedback


async def test_moderation_gets_the_text_and_the_previous_fix(client, fake):
    await post_feedback(client, text="My new draft.", previous_fix="Add a detail.")
    assert fake.moderations.calls[0]["input"] == ["My new draft.", "Add a detail."]
    assert fake.moderations.calls[0]["model"] == "omni-moderation-latest"


async def test_moderation_without_a_previous_fix_gets_only_the_text(client, fake):
    await post_feedback(client, text="My first draft.")
    assert fake.moderations.calls[0]["input"] == ["My first draft."]


@pytest.mark.parametrize("category", SELF_HARM)
async def test_self_harm_categories(client, fake, category):
    fake.moderations.flagged = {category}
    response = await post_feedback(client)
    assert response.status_code == 200
    assert response.json() == {"outcome": "self_harm"}
    assert fake.responses.calls == []


@pytest.mark.parametrize("category", BLOCKING)
async def test_blocking_categories(client, fake, category):
    fake.moderations.flagged = {category}
    response = await post_feedback(client)
    assert response.json() == {"outcome": "flagged"}
    assert fake.responses.calls == []


def test_eight_blocking_categories():
    assert len(BLOCKING) == 8


async def test_self_harm_wins_over_other_categories(client, fake):
    fake.moderations.flagged = {"hate", "harassment", "self_harm_intent", "violence"}
    assert (await post_feedback(client)).json() == {"outcome": "self_harm"}


@pytest.mark.parametrize(
    "flagged", [{"violence"}, {"violence_graphic"}, {"violence", "violence_graphic"}]
)
async def test_violence_alone_gets_feedback(client, fake, flagged):
    fake.moderations.flagged = flagged
    response = await post_feedback(client)
    assert response.json()["outcome"] == "feedback"


@pytest.mark.parametrize(
    "error",
    [
        openai.APIConnectionError(request=httpx.Request("POST", "https://api.openai.com")),
        openai.APITimeoutError(request=httpx.Request("POST", "https://api.openai.com")),
        RuntimeError("boom"),
    ],
)
async def test_moderation_failure_is_coach_unavailable(client, fake, error):
    fake.moderations.error = error
    response = await post_feedback(client)
    assert response.status_code == 502
    assert response.json() == {"outcome": "error", "error": "coach_unavailable"}
    assert fake.responses.calls == []


async def test_moderation_slower_than_the_cap(make_client, fake):
    client = make_client(request_cap_seconds=0.05)
    fake.moderations.delay = 1
    response = await post_feedback(client)
    assert response.status_code == 502
    assert response.json()["error"] == "coach_unavailable"
    assert fake.responses.calls == []
    await asyncio.sleep(0)
