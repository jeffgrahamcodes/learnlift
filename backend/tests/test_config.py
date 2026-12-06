"""O2: settings come from the environment, and a missing one stops startup plainly."""

import pytest

from app.config import load_settings


def test_missing_model_stops_startup(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test-secret")
    with pytest.raises(SystemExit) as stopped:
        load_settings(_env_file=None)
    message = str(stopped.value)
    assert "OPENAI_MODEL is not set" in message
    assert "sk-test-secret" not in message
    assert "Traceback" not in message


def test_blank_model_counts_as_missing(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.setenv("OPENAI_MODEL", "  ")
    with pytest.raises(SystemExit, match="OPENAI_MODEL is not set"):
        load_settings(_env_file=None)


def test_missing_key_without_stub_stops_startup(monkeypatch):
    monkeypatch.setenv("OPENAI_MODEL", "some-model")
    with pytest.raises(SystemExit, match="OPENAI_API_KEY is not set"):
        load_settings(_env_file=None)


def test_missing_key_is_fine_with_the_stub(monkeypatch):
    monkeypatch.setenv("OPENAI_MODEL", "stub")
    monkeypatch.setenv("AI_STUB", "true")
    settings = load_settings(_env_file=None)
    assert settings.ai_stub is True
    assert settings.openai_api_key is None


def test_bad_number_is_named(monkeypatch):
    monkeypatch.setenv("OPENAI_MODEL", "m")
    monkeypatch.setenv("OPENAI_API_KEY", "k")
    monkeypatch.setenv("DAILY_REQUEST_LIMIT", "lots")
    with pytest.raises(SystemExit, match="DAILY_REQUEST_LIMIT is not valid"):
        load_settings(_env_file=None)


def test_allowed_origins_split_on_commas(monkeypatch):
    monkeypatch.setenv("OPENAI_MODEL", "m")
    monkeypatch.setenv("OPENAI_API_KEY", "k")
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://learnlift.vercel.app, http://localhost:3000,")
    settings = load_settings(_env_file=None)
    assert settings.allowed_origins == ["https://learnlift.vercel.app", "http://localhost:3000"]


def test_defaults(monkeypatch):
    monkeypatch.setenv("OPENAI_MODEL", "m")
    monkeypatch.setenv("OPENAI_API_KEY", "k")
    settings = load_settings(_env_file=None)
    assert settings.daily_request_limit == 1000
    assert settings.allowed_origins == ["http://localhost:3000"]
    assert settings.ai_stub is False
    assert settings.e2e_lift_network_limit is False
    assert settings.request_cap_seconds == 45
