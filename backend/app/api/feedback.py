"""POST /api/feedback: validate, limits, moderation, coach, outcome (spec "Request flow")."""

import asyncio
from typing import Annotated

from fastapi import APIRouter, Header, Request
from fastapi.responses import JSONResponse
from pydantic import UUID4
from slowapi import Limiter

from app.config import Settings
from app.limits import apply_limits
from app.schemas import FeedbackRequest, error_body


def build_router(settings: Settings, limiter: Limiter) -> APIRouter:
    router = APIRouter()

    async def feedback(
        request: Request,
        body: FeedbackRequest,
        x_client_id: Annotated[UUID4, Header()],
    ) -> JSONResponse:
        # FastAPI validates the body and header before this runs, and the limits wrap
        # this function, so a request that fails validation counts toward no limit.
        log = request.state.log
        moderate = request.app.state.moderate
        coach = request.app.state.coach
        try:
            async with asyncio.timeout(settings.request_cap_seconds):
                texts = [body.text] if body.previous_fix is None else [body.text, body.previous_fix]
                verdict = await moderate(texts)
                if verdict != "ok":
                    log["outcome"] = verdict
                    return JSONResponse({"outcome": verdict})
                result = await coach(body.text, body.grade, body.previous_fix)
        except Exception as exc:  # any failure, including the cap: never echo anything
            log["outcome"] = "coach_unavailable"
            log["reason"] = type(exc).__name__
            partial = getattr(exc, "result", None)
            if partial is not None:
                log["tokens_in"] = partial.input_tokens
                log["tokens_out"] = partial.output_tokens
            return JSONResponse(error_body("coach_unavailable"), status_code=502)

        log["tokens_in"] = result.input_tokens
        log["tokens_out"] = result.output_tokens
        if result.attempts > 1:
            log["attempts"] = result.attempts
        reply = result.reply
        log["outcome"] = reply.kind
        if reply.kind == "feedback":
            return JSONResponse(
                {"outcome": "feedback", "feedback": reply.to_feedback().model_dump()}
            )
        return JSONResponse({"outcome": reply.kind})

    router.post("/feedback")(apply_limits(feedback, limiter, settings))
    return router
