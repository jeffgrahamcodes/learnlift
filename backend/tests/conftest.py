"""Builds the app with test settings and a fake AsyncOpenAI that records each call and
returns scripted moderation results, replies, errors or delays."""

import asyncio
import os
import uuid
from types import SimpleNamespace

import httpx
import pytest

SETTINGS_ENV = (
    "OPENAI_API_KEY",
    "OPENAI_MODEL",
    "ALLOWED_ORIGINS",
    "DAILY_REQUEST_LIMIT",
    "AI_STUB",
    "E2E_LIFT_NETWORK_LIMIT",
    "ADDRESS_CHECK_LOG",
    "REQUEST_CAP_SECONDS",
    "OPENAI_LOG",
)

# app.main builds a module-level app on import. Give it safe settings so importing it in
# tests never needs a real key, then put the environment back.
_saved = {name: os.environ.get(name) for name in SETTINGS_ENV}
os.environ.update({"AI_STUB": "true", "OPENAI_MODEL": "stub"})
import app.main  # noqa: E402

for _name, _value in _saved.items():
    if _value is None:
        os.environ.pop(_name, None)
    else:
        os.environ[_name] = _value

from app.config import Settings  # noqa: E402
from app.moderation import BLOCKING, IGNORED, SELF_HARM  # noqa: E402
from app.schemas import CoachReply, Strength  # noqa: E402

ALL_CATEGORIES = SELF_HARM + BLOCKING + IGNORED
NETWORK = "198.51.100.20"


def moderation_result(flagged: set[str] = frozenset()) -> SimpleNamespace:
    return SimpleNamespace(
        flagged=bool(flagged),
        categories=SimpleNamespace(**{c: c in flagged for c in ALL_CATEGORIES}),
        category_scores=SimpleNamespace(
            **{c: 0.95 if c in flagged else 0.01 for c in ALL_CATEGORIES}
        ),
    )


def writing_from(message: str) -> str:
    return message.split("<writing>\n", 1)[1].split("\n</writing>", 1)[0]


def good_reply(text: str, previous_fix: bool = False, **changes) -> CoachReply:
    quote = " ".join(text.split()[:3])
    values = dict(
        kind="feedback",
        whats_working=[Strength(quote=quote, why="It tells the reader what this is about.")],
        one_thing_to_fix="Your middle sentence needs a detail that shows the idea.",
        next_step="Add one detail the reader can picture.",
        previous_fix="partly" if previous_fix else "none",
    )
    values.update(changes)
    return CoachReply(**values)


class FakeModerations:
    def __init__(self):
        self.calls: list[dict] = []
        self.flagged: set[str] = set()
        self.error: Exception | None = None
        self.delay = 0.0

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.error:
            raise self.error
        return SimpleNamespace(results=[moderation_result(self.flagged) for _ in kwargs["input"]])


REFUSAL = object()


class FakeResponses:
    """Each scripted item is a CoachReply, REFUSAL, an Exception to raise, or a callable
    taking the call's kwargs. With nothing scripted, it replies with valid feedback quoting
    the writing's first three words."""

    def __init__(self):
        self.calls: list[dict] = []
        self.script: list = []
        self.delay = 0.0

    async def parse(self, **kwargs):
        self.calls.append(kwargs)
        if self.delay:
            await asyncio.sleep(self.delay)
        item = self.script.pop(0) if self.script else self.default
        if isinstance(item, Exception):
            raise item
        if item is REFUSAL:
            parsed = None
        elif isinstance(item, CoachReply):
            parsed = item
        else:
            parsed = item(kwargs)
        return SimpleNamespace(
            output_parsed=parsed, usage=SimpleNamespace(input_tokens=120, output_tokens=60)
        )

    @staticmethod
    def default(kwargs) -> CoachReply:
        message = kwargs["input"]
        return good_reply(writing_from(message), previous_fix="<previous_fix>" in message)


class FakeOpenAI:
    def __init__(self):
        self.moderations = FakeModerations()
        self.responses = FakeResponses()


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for name in SETTINGS_ENV:
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def fake() -> FakeOpenAI:
    return FakeOpenAI()


def test_settings(**overrides) -> Settings:
    values = dict(
        _env_file=None,
        openai_api_key="test-key",
        openai_model="test-model",
        allowed_origins="http://localhost:3000",
        daily_request_limit=1000,
        ai_stub=False,
    )
    values.update(overrides)
    return Settings(**values)


def client_for(application, address: str = NETWORK) -> httpx.AsyncClient:
    transport = httpx.ASGITransport(app=application, client=(address, 50000))
    return httpx.AsyncClient(transport=transport, base_url="http://testserver")


@pytest.fixture
def make_app(fake):
    def make(**overrides):
        return app.main.create_app(test_settings(**overrides), openai_client=fake)

    return make


@pytest.fixture
def make_client(make_app):
    def make(address: str = NETWORK, **overrides) -> httpx.AsyncClient:
        return client_for(make_app(**overrides), address)

    return make


@pytest.fixture
def client(make_client) -> httpx.AsyncClient:
    return make_client()


def new_id() -> str:
    return str(uuid.uuid4())


async def post_feedback(
    client: httpx.AsyncClient,
    text: str = "My dog Biscuit is the bravest dog I know.",
    grade: object = 7,
    previous_fix: object = None,
    client_id: str | None = None,
    headers: dict | None = None,
    **body,
) -> httpx.Response:
    payload = {"text": text, "grade": grade, "previous_fix": previous_fix, **body}
    all_headers = {"X-Client-Id": client_id or new_id()}
    all_headers.update(headers or {})
    return await client.post("/api/feedback", json=payload, headers=all_headers)
