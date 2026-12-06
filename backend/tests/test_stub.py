"""The stand-in AI behind AI_STUB=true, used by the e2e tests and local UI work."""

import pytest

from tests.conftest import post_feedback

TEXT = "Biscuit barked at the thunder all night long."


@pytest.fixture
def stub_client(make_client):
    return make_client(ai_stub=True, openai_api_key=None)


@pytest.mark.parametrize(
    "marker", ["flagged", "self_harm", "concern", "not_writing", "write_for_me"]
)
async def test_each_marker_gives_its_outcome(stub_client, marker):
    response = await post_feedback(stub_client, text=f"{TEXT} [stub:{marker}]")
    assert response.status_code == 200
    assert response.json() == {"outcome": marker}


async def test_self_harm_marker_in_the_previous_fix(stub_client):
    response = await post_feedback(stub_client, text=TEXT, previous_fix="[stub:self_harm]")
    assert response.json() == {"outcome": "self_harm"}


async def test_fail_marker_gives_coach_unavailable(stub_client):
    response = await post_feedback(stub_client, text=f"{TEXT} [stub:fail]")
    assert response.status_code == 502
    assert response.json() == {"outcome": "error", "error": "coach_unavailable"}


async def test_other_writing_gets_feedback_quoting_its_first_four_words(stub_client, fake):
    response = await post_feedback(stub_client, text=TEXT, grade=6)
    body = response.json()
    assert body["outcome"] == "feedback"
    feedback = body["feedback"]
    assert feedback["whats_working"][0]["quote"] == "Biscuit barked at the"
    assert feedback["one_thing_to_fix"] and feedback["next_step"]
    assert "6th grade" in feedback["next_step"]
    assert feedback["previous_fix"] is None
    assert fake.moderations.calls == [] and fake.responses.calls == []


async def test_partly_when_a_previous_fix_is_sent(stub_client):
    response = await post_feedback(stub_client, text=TEXT, previous_fix="Add a sound.")
    assert response.json()["feedback"]["previous_fix"] == "partly"


async def test_stub_feedback_passes_the_reply_checks():
    from app import stub
    from app.coach import check_reply

    result = await stub.coach(TEXT, 7, "Add a sound.")
    assert check_reply(result.reply, TEXT, "Add a sound.") == []
    result = await stub.coach("  Short\n text ", 8, None)
    assert check_reply(result.reply, "  Short\n text ", None) == []
