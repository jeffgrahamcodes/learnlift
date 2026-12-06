"""D2, S6: the writing and the previous fix never reach logs, output or error bodies."""

import logging
import sys

import httpx
import openai
import pytest

from app.coach import CoachUnavailable
from tests.conftest import client_for, good_reply, new_id, post_feedback

MARKER = "PURPLE-OTTER-5512"
TEXT = f"My paragraph about {MARKER} and the river that froze last winter."
FIX = f"Your ending about {MARKER} needs a reason."


def request():
    return httpx.Request("POST", "https://api.openai.com/v1/responses")


class Boom(Exception):
    pass


SCENARIOS = {
    "feedback": lambda fake: None,
    "feedback with a retry": lambda fake: fake.responses.script.extend(
        [good_reply(TEXT, previous_fix=True, whats_working=[]), good_reply(TEXT, True)]
    ),
    "flagged": lambda fake: fake.moderations.flagged.add("hate"),
    "self_harm": lambda fake: fake.moderations.flagged.add("self_harm"),
    "concern": lambda fake: fake.responses.script.append(
        good_reply(TEXT, kind="concern", whats_working=[], previous_fix="none")
    ),
    "not_writing": lambda fake: fake.responses.script.append(
        good_reply(TEXT, kind="not_writing", whats_working=[], previous_fix="none")
    ),
    "write_for_me": lambda fake: fake.responses.script.append(
        good_reply(TEXT, kind="write_for_me", whats_working=[], previous_fix="none")
    ),
    "moderation error": lambda fake: setattr(
        fake.moderations, "error", Boom(f"moderation failed on {MARKER}")
    ),
    "coach exception with the text in its message": lambda fake: fake.responses.script.append(
        Boom(f"could not parse reply for {MARKER}")
    ),
    "coach api error": lambda fake: fake.responses.script.append(
        openai.APIConnectionError(message=f"failed {MARKER}", request=request())
    ),
    "checks failed twice": lambda fake: fake.responses.script.extend(
        [good_reply(TEXT, True, whats_working=[])] * 2
    ),
    "coach unavailable": lambda fake: fake.responses.script.append(CoachUnavailable()),
}


@pytest.fixture(autouse=True)
def log_to_captured_stderr(capfd):
    """The app's log handler keeps the stderr it was created with. Point it at the one
    capfd is capturing, so the output check below sees every log line."""
    handlers = logging.getLogger("learnlift").handlers
    old = [handler.stream for handler in handlers]
    for handler in handlers:
        handler.stream = sys.stderr
    yield
    for handler, stream in zip(handlers, old, strict=True):
        handler.stream = stream


def assert_clean(caplog, capfd, *bodies: str):
    out, err = capfd.readouterr()
    logged = "\n".join(r.getMessage() for r in caplog.records)
    assert "request method=POST" in logged  # the log line was captured
    assert "request method=POST" in err  # and so was the output
    for place in (out, err, logged, *bodies):
        assert MARKER not in place


@pytest.mark.parametrize("name", list(SCENARIOS))
async def test_marker_never_appears(client, fake, caplog, capfd, name):
    caplog.set_level(logging.DEBUG)
    SCENARIOS[name](fake)
    response = await post_feedback(client, text=TEXT, previous_fix=FIX)
    body = response.text
    if response.status_code != 200:
        assert MARKER not in body
    assert_clean(caplog, capfd, body if response.status_code != 200 else "")


@pytest.mark.parametrize(
    "kwargs",
    [
        {"text": MARKER * 100},
        {"text": TEXT, "grade": MARKER},
        {"text": TEXT, "previous_fix": MARKER * 60},
        {"text": TEXT, "client_id": MARKER},
    ],
)
async def test_marker_never_appears_on_validation_errors(client, caplog, capfd, kwargs):
    caplog.set_level(logging.DEBUG)
    response = await post_feedback(client, **kwargs)
    assert response.status_code in (400, 422)
    assert_clean(caplog, capfd, response.text)


@pytest.mark.parametrize("code", ["slow_down", "daily_limit"])
async def test_marker_never_appears_on_limits(make_app, caplog, capfd, code):
    caplog.set_level(logging.DEBUG)
    client = client_for(make_app(daily_request_limit=1 if code == "daily_limit" else 1000))
    browser = new_id()
    for _ in range(2 if code == "daily_limit" else 7):
        response = await post_feedback(client, text=TEXT, previous_fix=FIX, client_id=browser)
    assert response.status_code == 429
    assert response.json()["error"] == code
    assert_clean(caplog, capfd, response.text)


async def test_marker_never_appears_on_a_body_too_big(client, caplog, capfd):
    caplog.set_level(logging.DEBUG)
    response = await post_feedback(client, text=MARKER * 1200)
    assert response.status_code == 413
    assert_clean(caplog, capfd, response.text)


async def test_unexpected_exception_outside_the_ai_path(client, fake, caplog, capfd, monkeypatch):
    caplog.set_level(logging.DEBUG)

    def broken(self):
        raise Boom(f"to_feedback broke on {MARKER}")

    monkeypatch.setattr("app.schemas.CoachReply.to_feedback", broken)
    response = await post_feedback(client, text=TEXT, previous_fix=FIX)
    assert response.status_code == 502
    assert response.json() == {"outcome": "error", "error": "coach_unavailable"}
    assert_clean(caplog, capfd, response.text)


async def test_log_line_has_only_the_allowed_fields(client, caplog):
    caplog.set_level(logging.INFO, logger="learnlift")
    await post_feedback(client, text=TEXT)
    lines = [r.getMessage() for r in caplog.records if r.name == "learnlift"]
    assert len(lines) == 1
    fields = dict(part.split("=", 1) for part in lines[0].split()[1:])
    assert set(fields) <= {
        "method",
        "path",
        "status",
        "outcome",
        "reason",
        "attempts",
        "tokens_in",
        "tokens_out",
        "ms",
    }
    assert fields["outcome"] == "feedback"
    assert fields["tokens_in"] == "120"


def test_openai_logger_is_not_at_debug_level(monkeypatch, make_app):
    monkeypatch.setenv("OPENAI_LOG", "debug")
    make_app()
    assert logging.getLogger("openai").getEffectiveLevel() > logging.DEBUG
    assert logging.getLogger("httpx").getEffectiveLevel() > logging.DEBUG
