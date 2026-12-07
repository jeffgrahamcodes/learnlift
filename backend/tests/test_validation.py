"""W1, W6, D2: every bad request gets the right code, and no error echoes the input."""

import json

import pytest

from app import coach
from app.schemas import CoachReply, Strength
from tests.conftest import new_id, post_feedback

MARKER = "ZEBRA-MARKER-7731"


def reply_with_fix(fix: str) -> CoachReply:
    return CoachReply(
        kind="feedback",
        whats_working=[Strength(quote="Some writing", why="It says what the paragraph is about.")],
        one_thing_to_fix=fix,
        next_step="Add one detail.",
        previous_fix="none",
    )


def code(response) -> str:
    return response.json()["error"]


async def test_1000_code_points_accepted_1001_too_long(client):
    assert (await post_feedback(client, text="a" * 1000)).json()["outcome"] == "feedback"
    response = await post_feedback(client, text="a" * 1001)
    assert response.status_code == 422
    assert code(response) == "too_long"


async def test_emoji_counts_as_one(client):
    # 999 letters and one emoji (two UTF-16 units, one code point) is 1,000
    assert (await post_feedback(client, text="a" * 999 + "\U0001f600")).status_code == 200
    assert (await post_feedback(client, text="a" * 1000 + "\U0001f600")).status_code == 422


async def test_crlf_counts_as_one(client):
    text = "a" * 998 + "\r\n" + "b"  # 1,000 after \r\n becomes \n
    assert (await post_feedback(client, text=text)).status_code == 200
    assert (await post_feedback(client, text=text + "c")).status_code == 422


@pytest.mark.parametrize("text", ["", "   ", "\n\t \r\n "])
async def test_empty_and_whitespace_only(client, text):
    response = await post_feedback(client, text=text)
    assert response.status_code == 422
    assert code(response) == "empty"


@pytest.mark.parametrize("grade", [5, 9, "7th", "7", 7.5, True, None])
async def test_bad_grade_is_invalid(client, grade):
    response = await post_feedback(client, grade=grade)
    assert response.status_code == 400
    assert code(response) == "invalid"


async def test_missing_grade_is_invalid(client):
    response = await client.post(
        "/api/feedback", json={"text": "My paragraph."}, headers={"X-Client-Id": new_id()}
    )
    assert response.status_code == 400
    assert code(response) == "invalid"


@pytest.mark.parametrize("grade", [6, 7, 8])
async def test_good_grades(client, grade):
    assert (await post_feedback(client, grade=grade)).status_code == 200


async def test_previous_fix_length(client):
    assert (await post_feedback(client, previous_fix="f" * 600)).status_code == 200
    response = await post_feedback(client, previous_fix="f" * 601)
    assert response.status_code == 422
    assert code(response) == "too_long"


async def test_the_longest_fix_the_coach_can_give_comes_back(client):
    # The previous fix is the last reply's One thing to fix. If the reply checks allow a
    # longer fix than the request does, that piece can't get feedback on any later draft.
    fix = "f" * coach.MAX_PART
    assert coach.check_reply(reply_with_fix(fix), "Some writing here.", None) == []
    assert (await post_feedback(client, previous_fix=fix)).status_code == 200


@pytest.mark.parametrize("previous_fix", ["", "   "])
async def test_empty_previous_fix_is_rejected(client, previous_fix):
    response = await post_feedback(client, previous_fix=previous_fix)
    assert response.status_code == 400
    assert code(response) == "invalid"


async def test_missing_client_id_is_invalid(client):
    response = await client.post("/api/feedback", json={"text": "My paragraph.", "grade": 7})
    assert response.status_code == 400
    assert code(response) == "invalid"


@pytest.mark.parametrize(
    "client_id",
    ["", "not-a-uuid", "12345", "6ba7b810-9dad-11d1-80b4-00c04fd430c8"],  # last is a v1 UUID
)
async def test_malformed_client_id_is_invalid(client, client_id):
    response = await post_feedback(client, client_id=client_id or " ")
    assert response.status_code == 400
    assert code(response) == "invalid"


async def test_bad_json_is_invalid(client):
    response = await client.post(
        "/api/feedback",
        content=b'{"text": "My paragraph", "grade": ',
        headers={"Content-Type": "application/json", "X-Client-Id": new_id()},
    )
    assert response.status_code == 400
    assert code(response) == "invalid"


async def test_body_over_16kb_is_413(client):
    body = json.dumps({"text": "a" * 17000, "grade": 7}).encode()
    response = await client.post(
        "/api/feedback",
        content=body,
        headers={"Content-Type": "application/json", "X-Client-Id": new_id()},
    )
    assert response.status_code == 413
    assert code(response) == "too_long"


async def test_post_without_content_length_is_rejected(client, fake):
    async def chunks():
        yield b'{"text": "My paragraph.", "grade": 7}'

    response = await client.post(
        "/api/feedback",
        content=chunks(),
        headers={"Content-Type": "application/json", "X-Client-Id": new_id()},
    )
    assert response.status_code == 400
    assert code(response) == "invalid"
    assert fake.responses.calls == []


@pytest.mark.parametrize(
    "kwargs",
    [
        {"text": MARKER * 100},
        {"text": "   " + MARKER.replace(MARKER, "   ")},
        {"text": MARKER, "grade": "9th " + MARKER},
        {"text": MARKER, "previous_fix": MARKER * 50},
        {"text": MARKER, "previous_fix": ""},
        {"text": MARKER, "client_id": MARKER},
    ],
)
async def test_no_error_body_contains_the_input(client, kwargs):
    response = await post_feedback(client, **kwargs)
    assert response.status_code >= 400
    assert MARKER not in response.text
    assert set(response.json()) == {"outcome", "error"}


async def test_failed_validation_counts_toward_no_limit(make_client, fake):
    client = make_client(daily_request_limit=4)  # this network gets 2 a day
    client_id = new_id()
    for _ in range(10):
        response = await post_feedback(client, text="a" * 1001, client_id=client_id)
        assert response.status_code == 422
        response = await post_feedback(client, grade=9, client_id=client_id)
        assert response.status_code == 400
    # None of the 20 counted: the browser and the network still have their full allowance
    for _ in range(2):
        assert (await post_feedback(client, client_id=client_id)).status_code == 200
    third = await post_feedback(client, client_id=client_id)
    assert third.json()["error"] == "daily_limit"
    assert len(fake.responses.calls) == 2
