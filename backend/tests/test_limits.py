"""E5; concerns 5 and 6: the four limits, their order, and which address is trusted."""

import pytest
from limits.storage import memory

from app.limits import network_address
from tests.conftest import client_for, new_id, post_feedback


class Clock:
    def __init__(self, start: float = 1_800_000_000.0):
        self.now = start

    def time(self) -> float:
        return self.now


@pytest.fixture
def clock(monkeypatch):
    fake = Clock()
    monkeypatch.setattr(memory, "time", fake)
    return fake


def assert_code(response, status: int, code: str):
    assert response.status_code == status, response.text
    assert response.json()["error"] == code


async def test_thirty_browsers_from_one_address_all_get_feedback(client, clock):
    for _ in range(30):
        response = await post_feedback(client, client_id=new_id())
        assert response.json()["outcome"] == "feedback"


async def test_one_browser_7th_request_in_a_minute_is_slowed(client, clock):
    browser = new_id()
    for _ in range(6):
        assert (await post_feedback(client, client_id=browser)).status_code == 200
    response = await post_feedback(client, client_id=browser)
    assert_code(response, 429, "slow_down")
    assert int(response.headers["Retry-After"]) > 0
    # Another browser on the same network isn't affected
    assert (await post_feedback(client, client_id=new_id())).status_code == 200


async def test_one_browser_41st_request_in_an_hour_is_slowed(client, clock):
    browser = new_id()
    for minute in range(7):
        clock.now += 61
        for _ in range(6 if minute < 6 else 4):
            assert (await post_feedback(client, client_id=browser)).status_code == 200
    clock.now += 61
    response = await post_feedback(client, client_id=browser)
    assert_code(response, 429, "slow_down")
    assert int(response.headers["Retry-After"]) > 0


async def test_61st_request_in_a_minute_from_one_address_is_slowed(client, clock):
    for _ in range(60):
        assert (await post_feedback(client, client_id=new_id())).status_code == 200
    response = await post_feedback(client, client_id=new_id())
    assert_code(response, 429, "slow_down")
    assert int(response.headers["Retry-After"]) > 0


async def test_per_network_daily_cap(make_app, clock):
    application = make_app(daily_request_limit=10)  # one network gets 5
    school = client_for(application, "198.51.100.1")
    for _ in range(5):
        assert (await post_feedback(school, client_id=new_id())).status_code == 200
    response = await post_feedback(school, client_id=new_id())
    assert_code(response, 429, "daily_limit")
    # A different network still gets feedback
    other = client_for(application, "198.51.100.2")
    assert (await post_feedback(other, client_id=new_id())).status_code == 200


async def test_global_ceiling_turns_away_a_new_browser_on_a_new_network(make_app, clock):
    application = make_app(daily_request_limit=4)  # each network gets 2
    sent = 0
    for network in ("198.51.100.1", "198.51.100.2"):
        for _ in range(2):
            response = await post_feedback(client_for(application, network), client_id=new_id())
            assert response.status_code == 200
            sent += 1
    assert sent == 4
    fresh = client_for(application, "203.0.113.99")
    response = await post_feedback(fresh, client_id=new_id())
    assert_code(response, 429, "daily_limit")
    assert int(response.headers["Retry-After"]) > 0


async def test_slow_down_does_not_use_up_the_global_ceiling(make_app, clock):
    application = make_app(daily_request_limit=20)  # one network gets 10
    browser = new_id()
    client = client_for(application, "198.51.100.1")
    for _ in range(6):
        assert (await post_feedback(client, client_id=browser)).status_code == 200
    for _ in range(30):
        assert_code(await post_feedback(client, client_id=browser), 429, "slow_down")
    # 6 used of 20. Other networks can still use the other 14.
    for i in range(14):
        other = client_for(application, f"203.0.113.{i + 1}")
        assert (await post_feedback(other, client_id=new_id())).status_code == 200
    last = client_for(application, "203.0.113.200")
    assert_code(await post_feedback(last, client_id=new_id()), 429, "daily_limit")


# What Render's proxies add after the student's network: two of its own hops, the
# rightmost private (seen with the address check on the live service)
RENDER_HOPS = "192.0.2.10, 10.30.66.5"


async def test_made_up_leftmost_forwarded_for_entry_does_not_change_the_key(client, clock):
    # The student's network is third from the right (FORWARDED_FOR_POSITION = 3)
    for i in range(60):
        spoofed = {"X-Forwarded-For": f"203.0.113.{i}, 198.51.100.77, {RENDER_HOPS}"}
        response = await post_feedback(client, client_id=new_id(), headers=spoofed)
        assert response.status_code == 200
    spoofed = {"X-Forwarded-For": f"203.0.113.250, 198.51.100.77, {RENDER_HOPS}"}
    response = await post_feedback(client, client_id=new_id(), headers=spoofed)
    assert_code(response, 429, "slow_down")


class FakeRequest:
    def __init__(self, headers: list[tuple[str, str]], host: str = "10.0.0.5"):
        from starlette.datastructures import Headers

        self.headers = Headers(raw=[(k.encode(), v.encode()) for k, v in headers])
        self.client = type("Client", (), {"host": host})()


@pytest.mark.parametrize("made_up", ["", "203.0.113.7, ", "203.0.113.7, 203.0.113.8, "])
def test_network_address_is_third_from_the_right(made_up):
    # However many entries the client makes up, and never Render's own hops
    request = FakeRequest([("x-forwarded-for", f"{made_up}198.51.100.20, {RENDER_HOPS}")])
    assert network_address(request) == "198.51.100.20"


def test_network_address_joins_repeated_headers():
    request = FakeRequest(
        [("x-forwarded-for", "203.0.113.7, 198.51.100.20"), ("x-forwarded-for", RENDER_HOPS)]
    )
    assert network_address(request) == "198.51.100.20"


def test_network_address_without_header_is_the_socket_address():
    assert network_address(FakeRequest([], host="10.0.0.5")) == "10.0.0.5"


async def test_health_is_never_limited(make_app, clock):
    application = make_app(daily_request_limit=1)
    client = client_for(application)
    assert (await post_feedback(client)).status_code == 200
    assert_code(await post_feedback(client), 429, "daily_limit")
    for _ in range(100):
        assert (await client.get("/api/health")).status_code == 200


async def test_e2e_setting_lifts_only_the_network_minute_limit(make_app, clock):
    application = make_app(e2e_lift_network_limit=True)
    client = client_for(application)
    for _ in range(80):
        assert (await post_feedback(client, client_id=new_id())).status_code == 200
    browser = new_id()
    for _ in range(6):
        assert (await post_feedback(client, client_id=browser)).status_code == 200
    assert_code(await post_feedback(client, client_id=browser), 429, "slow_down")
