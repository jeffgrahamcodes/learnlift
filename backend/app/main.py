"""LearnLift API.

Middleware, outermost first: CORS, the request log (which also turns any unexpected
exception into a 502 without logging it), then the body-size guard. No error response
or log line ever holds the student's writing, the previous fix or the coach's reply (D2).
"""

import functools
import json
import logging
import time

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from openai import AsyncOpenAI
from slowapi.errors import RateLimitExceeded
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app import coach, moderation, stub
from app.api import feedback, health
from app.config import Settings, load_settings
from app.limits import make_limiter, rate_limited
from app.schemas import error_body

MAX_BODY_BYTES = 16 * 1024

log = logging.getLogger("learnlift")


def configure_logging() -> None:
    if not log.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
        log.addHandler(handler)
    log.setLevel(logging.INFO)
    # The SDK's debug logs include request bodies. Keep them off whatever OPENAI_LOG says.
    for name in ("openai", "httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)
    # slowapi's warnings name the browser ID and network address
    logging.getLogger("slowapi").setLevel(logging.ERROR)
    # Our request log line replaces uvicorn's access log, which includes the client address
    logging.getLogger("uvicorn.access").disabled = True


async def _send_json(send: Send, status: int, body: dict) -> None:
    payload = json.dumps(body).encode()
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(payload)).encode()),
            ],
        }
    )
    await send({"type": "http.response.body", "body": payload})


class BodySizeGuard:
    """Reject a body over 16 KB from Content-Length, before anything reads it. A POST
    without Content-Length is rejected too, since browsers always send one (plan risk 14)."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["method"] in ("POST", "PUT", "PATCH"):
            headers = dict(scope["headers"])
            length = headers.get(b"content-length")
            code, status = None, 0
            if length is None or not length.isdigit():
                code, status = "invalid", 400
            elif int(length) > MAX_BODY_BYTES:
                code, status = "too_long", 413
            if code:
                scope.setdefault("state", {}).setdefault("log", {})["outcome"] = code
                await _send_json(send, status, error_body(code))
                return
        await self.app(scope, receive, send)


class RequestLog:
    """One line per request: method, path, status, outcome, timing and token counts."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        info: dict = {}
        scope.setdefault("state", {})["log"] = info
        status = 500
        started = False
        start = time.perf_counter()

        async def send_wrapper(message: Message) -> None:
            nonlocal status, started
            if message["type"] == "http.response.start":
                status = message["status"]
                started = True
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception as exc:  # never let the exception (and its message) reach uvicorn's log
            info["outcome"] = "coach_unavailable"
            info["reason"] = type(exc).__name__
            if not started:
                status = 502
                await _send_json(send, 502, error_body("coach_unavailable"))
        finally:
            elapsed_ms = round((time.perf_counter() - start) * 1000)
            fields = [
                f"method={scope['method']}",
                f"path={scope['path']}",
                f"status={status}",
            ]
            for key in ("outcome", "reason", "attempts", "tokens_in", "tokens_out"):
                if key in info:
                    fields.append(f"{key}={info[key]}")
            fields.append(f"ms={elapsed_ms}")
            log.info("request " + " ".join(fields))


async def validation_failed(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Replaces FastAPI's 422, which echoes the input back."""
    types = {error["type"] for error in exc.errors()}
    if types and types <= {"too_long", "empty"}:
        code = "too_long" if "too_long" in types else "empty"
        status = 422
    else:
        code, status = "invalid", 400
    request.state.log["outcome"] = code
    return JSONResponse(error_body(code), status_code=status)


def create_app(settings: Settings | None = None, openai_client: AsyncOpenAI | None = None):
    settings = settings or load_settings()
    configure_logging()

    app = FastAPI(title="LearnLift API", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings
    app.state.limiter = make_limiter()

    if settings.ai_stub:
        app.state.moderate = stub.moderate
        app.state.coach = stub.coach
    else:
        client = openai_client or AsyncOpenAI(
            api_key=settings.openai_api_key, timeout=coach.CLIENT_TIMEOUT_SECONDS, max_retries=1
        )
        app.state.moderate = functools.partial(moderation.check, client)
        app.state.coach = functools.partial(coach.get_reply, client, settings.openai_model)

    app.add_exception_handler(RequestValidationError, validation_failed)
    app.add_exception_handler(RateLimitExceeded, rate_limited)

    app.include_router(health.router, prefix="/api")
    app.include_router(feedback.build_router(settings, app.state.limiter), prefix="/api")

    # Added innermost first
    app.add_middleware(BodySizeGuard)
    app.add_middleware(RequestLog)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-Client-Id"],
        expose_headers=["Retry-After"],
    )
    return app


app = create_app()
