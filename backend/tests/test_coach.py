"""F1 to F6, S5: the call, the reply checks with one retry, and each kind's outcome."""

import openai
import pytest

from app.coach import quote_in_text, quoted_segments
from app.schemas import Strength
from tests.conftest import REFUSAL, good_reply, post_feedback

TEXT = (
    "Last January the river behind my grandma's house froze all the way across. "
    "My cousin Dev and I walked down to look at it. We threw rocks but they just bounced."
)
FIX = "Your ending tells the reader the day mattered but doesn't show why."


def fails(**changes):
    return good_reply(TEXT, **changes)


async def test_valid_reply_gives_feedback_in_three_parts(client, fake):
    fake.responses.script = [
        good_reply(
            TEXT,
            whats_working=[
                Strength(
                    quote="the river behind my grandma's house froze", why="You set the scene."
                ),
                Strength(quote="they just bounced", why="It shows how thick the ice was."),
            ],
        )
    ]
    response = await post_feedback(client, text=TEXT)
    assert response.status_code == 200
    body = response.json()
    assert body["outcome"] == "feedback"
    feedback = body["feedback"]
    assert list(feedback) == ["whats_working", "one_thing_to_fix", "next_step", "previous_fix"]
    assert [s["quote"] for s in feedback["whats_working"]] == [
        "the river behind my grandma's house froze",
        "they just bounced",
    ]
    assert feedback["one_thing_to_fix"] and feedback["next_step"]
    assert feedback["previous_fix"] is None
    assert len(fake.responses.calls) == 1


async def test_the_call(client, fake):
    await post_feedback(client, text=TEXT, grade=8)
    call = fake.responses.calls[0]
    assert call["model"] == "test-model"
    assert call["store"] is False
    assert "8th grade" in call["instructions"]
    assert "{grade_name}" not in call["instructions"]
    assert call["input"].startswith("<writing>\n" + TEXT + "\n</writing>")
    assert "<previous_fix>" not in call["input"]
    assert call["text_format"].__name__ == "CoachReply"


async def test_previous_fix_goes_inside_its_tags(client, fake):
    response = await post_feedback(client, text=TEXT, previous_fix=FIX)
    call = fake.responses.calls[0]
    assert f"<previous_fix>\n{FIX}\n</previous_fix>" in call["input"]
    assert response.json()["feedback"]["previous_fix"] == "partly"


@pytest.mark.parametrize("grade,name", [(6, "6th"), (7, "7th"), (8, "8th")])
async def test_grade_is_in_the_instructions(client, fake, grade, name):
    await post_feedback(client, text=TEXT, grade=grade)
    assert f"student in {name} grade" in fake.responses.calls[0]["instructions"]


def three_strengths():
    s = Strength(quote="they just bounced", why="Good.")
    return [s, s, s]


FAILING_REPLIES = {
    "zero strengths": lambda: fails(whats_working=[]),
    "three strengths": lambda: fails(whats_working=three_strengths()),
    "quote not in text": lambda: fails(
        whats_working=[Strength(quote="the ice cracked like thunder", why="Vivid.")]
    ),
    "quote over 20 words": lambda: fails(
        whats_working=[Strength(quote=" ".join(TEXT.split()[:21]), why="Long.")]
    ),
    "empty why": lambda: fails(whats_working=[Strength(quote="they just bounced", why="  ")]),
    "empty fix": lambda: fails(one_thing_to_fix=""),
    "empty next step": lambda: fails(next_step=" "),
    "fix over 600": lambda: fails(one_thing_to_fix="a" * 601),
    "next step over 600": lambda: fails(next_step="a" * 601),
    "why over 600": lambda: fails(
        whats_working=[Strength(quote="they just bounced", why="a" * 601)]
    ),
    "quoted rewrite in fix": lambda: fails(
        one_thing_to_fix='Try this ending: "The ice groaned under us."'
    ),
    "quoted rewrite in next step": lambda: fails(
        next_step="Change it to “we sprinted home” so it moves faster."
    ),
    "status when no fix was sent": lambda: fails(previous_fix="fixed"),
}


@pytest.mark.parametrize("name", list(FAILING_REPLIES))
async def test_each_failing_check_retries_once_then_succeeds(client, fake, name):
    fake.responses.script = [FAILING_REPLIES[name](), good_reply(TEXT)]
    response = await post_feedback(client, text=TEXT)
    assert response.status_code == 200
    assert response.json()["outcome"] == "feedback"
    assert len(fake.responses.calls) == 2


@pytest.mark.parametrize("name", list(FAILING_REPLIES))
async def test_each_failing_check_on_both_tries_gives_502(client, fake, name):
    fake.responses.script = [FAILING_REPLIES[name](), FAILING_REPLIES[name]()]
    response = await post_feedback(client, text=TEXT)
    assert response.status_code == 502
    assert response.json() == {"outcome": "error", "error": "coach_unavailable"}
    assert len(fake.responses.calls) == 2


async def test_none_status_when_a_fix_was_sent_retries(client, fake):
    fake.responses.script = [good_reply(TEXT, previous_fix=False), good_reply(TEXT, True)]
    response = await post_feedback(client, text=TEXT, previous_fix=FIX)
    assert response.status_code == 200
    assert len(fake.responses.calls) == 2

    fake.responses.calls.clear()
    fake.responses.script = [good_reply(TEXT, previous_fix=False)] * 2
    response = await post_feedback(client, text=TEXT, previous_fix=FIX)
    assert response.status_code == 502


async def test_a_refusal_retries(client, fake):
    fake.responses.script = [REFUSAL, good_reply(TEXT)]
    assert (await post_feedback(client, text=TEXT)).status_code == 200
    fake.responses.script = [REFUSAL, REFUSAL]
    assert (await post_feedback(client, text=TEXT)).status_code == 502


async def test_an_api_error_gives_502(client, fake):
    fake.responses.script = [openai.APIConnectionError(request=_request())]
    response = await post_feedback(client, text=TEXT)
    assert response.status_code == 502
    assert response.json()["error"] == "coach_unavailable"


def _request():
    import httpx

    return httpx.Request("POST", "https://api.openai.com/v1/responses")


# Quote matching


@pytest.mark.parametrize(
    "quote",
    [
        "THE RIVER behind my grandma's house",
        "the   river\nbehind my",
        "“the river behind my grandma’s house”",
        '"they just bounced"',
        "they just bounced.",
    ],
)
def test_quote_matching_ignores_case_spacing_and_quote_style(quote):
    assert quote_in_text(quote, TEXT)


@pytest.mark.parametrize("quote", ["the river behind my house", "", "   ", "bounced off"])
def test_quote_matching_rejects_words_not_in_the_text(quote):
    assert not quote_in_text(quote, TEXT)


def test_quote_matching_with_curly_apostrophes_in_the_text():
    assert quote_in_text("grandma's house", "My grandma’s house is blue.")


@pytest.mark.parametrize(
    "part",
    [
        "Your second sentence doesn't show why it's important to you.",
        "You’re close. Your ending doesn’t say what you’d remember.",
        "Look at the students' reasons and the writer's claim.",
    ],
)
def test_apostrophes_are_not_quotation_marks(part):
    assert quoted_segments(part) == []


def test_quoted_segments_finds_each_style():
    part = (
        'Your words "they just bounced" work, and “froze all the way” too, '
        "and ‘walked down’ as well."
    )
    assert quoted_segments(part) == ["they just bounced", "froze all the way", "walked down"]


async def test_apostrophes_in_feedback_do_not_retry(client, fake):
    fake.responses.script = [
        fails(
            one_thing_to_fix="Your ending doesn't show why the day mattered, and it’s flat.",
            next_step="Add what you'd still picture about the river.",
        )
    ]
    assert (await post_feedback(client, text=TEXT)).status_code == 200
    assert len(fake.responses.calls) == 1


async def test_quoting_the_students_own_words_is_allowed(client, fake):
    fake.responses.script = [
        fails(
            one_thing_to_fix='After "they just bounced," the reader wants to know what came next.'
        )
    ]
    assert (await post_feedback(client, text=TEXT)).status_code == 200
    assert len(fake.responses.calls) == 1


# Gap 3: example words are named without quotation marks


def test_prompt_names_example_words_without_quotation_marks():
    from app.coach import PROMPT

    for word in ("first", "also", "because", "however", "as a result"):
        assert f'"{word}"' not in PROMPT
        assert f"“{word}”" not in PROMPT
        assert word in PROMPT
    assert "without quotation marks" in PROMPT


async def test_example_word_without_quotes_passes(client, fake):
    fake.responses.script = [
        fails(one_thing_to_fix="Your ideas need a transition such as however between them.")
    ]
    assert (await post_feedback(client, text=TEXT)).status_code == 200
    assert len(fake.responses.calls) == 1


async def test_example_word_in_quotes_counts_as_a_rewrite(client, fake):
    fake.responses.script = [
        fails(one_thing_to_fix='Your ideas need a transition like "however" between them.'),
        good_reply(TEXT),
    ]
    assert (await post_feedback(client, text=TEXT)).status_code == 200
    assert len(fake.responses.calls) == 2


# Kinds and the cap


@pytest.mark.parametrize("kind", ["not_writing", "write_for_me", "concern"])
async def test_kinds_map_to_their_outcomes(client, fake, kind):
    fake.responses.script = [good_reply(TEXT, kind=kind, whats_working=[], previous_fix="none")]
    response = await post_feedback(client, text=TEXT)
    assert response.status_code == 200
    assert response.json() == {"outcome": kind}


async def test_coach_slower_than_the_cap_gives_502(make_client, fake):
    client = make_client(request_cap_seconds=0.05)
    fake.responses.delay = 1
    response = await post_feedback(client, text=TEXT)
    assert response.status_code == 502
    assert response.json()["error"] == "coach_unavailable"
