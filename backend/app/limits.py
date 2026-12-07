"""Rate limits (spec E5; concerns 5 and 6).

slowapi checks a route's limits in the order they're added, counting the request against
each one, and stops at the first that's over. So the narrowest limits come first and the
global ceiling last: a request turned away with slow_down never uses up the day's ceiling
for everyone else (plan risk 4).
"""

import logging
import math
import time
from collections.abc import Callable
from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded

from app.config import Settings
from app.schemas import error_body

log = logging.getLogger("learnlift")

# Starting guesses (spec concern 11). A student revising asks every few minutes.
BROWSER_LIMIT = "6/minute;40/hour"
NETWORK_MINUTE_LIMIT = "60/minute"

# Which X-Forwarded-For entry is the student's network, counted from the right. Render's
# proxies add three entries: the address its edge got the request from (the student's
# network), then two of Render's own hops, the rightmost a private address like 10.30.66.5.
# Anything to the left came from the client and can be made up (concern 5). Found with
# the address check on the live service on 2026-12-07: one made-up entry arrived as four.
# If Render changes its proxies, run the check again (README, "Deploy").
FORWARDED_FOR_POSITION = 3


def network_daily_limit(settings: Settings) -> str:
    return f"{max(1, settings.daily_request_limit // 2)}/day"


def global_daily_limit(settings: Settings) -> str:
    return f"{settings.daily_request_limit}/day"


def network_address(request: Request) -> str:
    entries = [
        entry.strip()
        for header in request.headers.getlist("x-forwarded-for")
        for entry in header.split(",")
        if entry.strip()
    ]
    if len(entries) >= FORWARDED_FOR_POSITION:
        return entries[-FORWARDED_FOR_POSITION]
    return request.client.host if request.client else "unknown"


def browser_key(request: Request) -> str:
    return "browser:" + request.headers.get("x-client-id", "").strip().lower()


def global_key() -> str:
    return "global"


def make_limiter() -> Limiter:
    # In memory, fixed window: one Render instance, reset when it sleeps (concern 6)
    return Limiter(key_func=global_key, storage_uri="memory://", headers_enabled=False)


def apply_limits(endpoint: Callable[..., Any], limiter: Limiter, settings: Settings):
    """Wrap a route with the four limits, narrowest first and the global ceiling last."""

    def network_key(request: Request) -> str:
        address = network_address(request)
        if settings.address_check_log:
            count = sum(
                len([e for e in h.split(",") if e.strip()])
                for h in request.headers.getlist("x-forwarded-for")
            )
            log.info("address_check forwarded_entries=%d chosen=%s", count, address)
        return "network:" + address

    lift_network = settings.e2e_lift_network_limit

    endpoint = limiter.limit(BROWSER_LIMIT, key_func=browser_key, error_message="slow_down")(
        endpoint
    )
    endpoint = limiter.limit(
        NETWORK_MINUTE_LIMIT,
        key_func=network_key,
        error_message="slow_down",
        exempt_when=lambda: lift_network,
    )(endpoint)
    endpoint = limiter.limit(
        network_daily_limit(settings), key_func=network_key, error_message="daily_limit"
    )(endpoint)
    endpoint = limiter.limit(
        global_daily_limit(settings), key_func=global_key, error_message="daily_limit"
    )(endpoint)
    return endpoint


async def rate_limited(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    code = "daily_limit" if exc.detail == "daily_limit" else "slow_down"
    retry_after = 60
    current = getattr(request.state, "view_rate_limit", None)
    if current is not None:
        limiter: Limiter = request.app.state.limiter
        reset_at, _remaining = limiter.limiter.get_window_stats(current[0], *current[1])
        retry_after = max(1, math.ceil(reset_at - time.time()))
    request.state.log["outcome"] = code
    return JSONResponse(
        error_body(code), status_code=429, headers={"Retry-After": str(retry_after)}
    )
