"""E1, O3: health wakes the server without OpenAI; CORS allows only ALLOWED_ORIGINS."""

from tests.conftest import new_id, post_feedback

ALLOWED = "http://localhost:3000"
OTHER = "https://evil.example"


async def test_health(client, fake):
    response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert fake.moderations.calls == []
    assert fake.responses.calls == []


async def test_allowed_origin_gets_cors_headers(client):
    response = await post_feedback(client, headers={"Origin": ALLOWED})
    assert response.headers["access-control-allow-origin"] == ALLOWED
    assert "retry-after" in response.headers["access-control-expose-headers"].lower()


async def test_allowed_origin_preflight_allows_client_id(client):
    response = await client.options(
        "/api/feedback",
        headers={
            "Origin": ALLOWED,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-client-id",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ALLOWED
    allowed = response.headers["access-control-allow-headers"].lower()
    assert "x-client-id" in allowed
    assert "content-type" in allowed


async def test_errors_carry_cors_headers_too(client):
    response = await post_feedback(client, text="a" * 1001, headers={"Origin": ALLOWED})
    assert response.status_code == 422
    assert response.headers["access-control-allow-origin"] == ALLOWED
    big = await client.post(
        "/api/feedback",
        content=b"x" * 20000,
        headers={"Origin": ALLOWED, "X-Client-Id": new_id(), "Content-Type": "application/json"},
    )
    assert big.status_code == 413
    assert big.headers["access-control-allow-origin"] == ALLOWED


async def test_other_origin_gets_no_cors_headers(client):
    response = await post_feedback(client, headers={"Origin": OTHER})
    assert "access-control-allow-origin" not in response.headers
    preflight = await client.options(
        "/api/feedback",
        headers={
            "Origin": OTHER,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-client-id",
        },
    )
    assert "access-control-allow-origin" not in preflight.headers


async def test_several_allowed_origins(make_client):
    client = make_client(allowed_origins="https://learnlift.vercel.app, http://localhost:3000")
    for origin in ("https://learnlift.vercel.app", "http://localhost:3000"):
        response = await client.get("/api/health", headers={"Origin": origin})
        assert response.headers["access-control-allow-origin"] == origin
