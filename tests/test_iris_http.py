import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))   # modul backend (iris_log, iris_http, server)

import asyncio

import httpx
import pytest

import iris_http


def run(coro):
    return asyncio.run(coro)


def make(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


class Sleeper:
    def __init__(self):
        self.calls = []

    async def __call__(self, s):
        self.calls.append(s)


def test_presets_match_old_values():
    t = iris_http.timeout("default", read=900.0)
    assert (t.connect, t.read, t.write, t.pool) == (30.0, 900.0, 30.0, 30.0)
    t = iris_http.timeout("ping", connect=1.5)
    assert (t.connect, t.read) == (1.5, 5.0)
    assert iris_http.timeout("session").read == 180.0
    assert iris_http.timeout("short").read == 10.0
    assert iris_http.timeout("nama-aneh").read == 60.0   # jatuh ke default


def test_new_client_ignores_system_proxy():
    async def go():
        async with iris_http.new_client("ping") as c:
            return c.timeout.connect, c._trust_env
    assert run(go()) == (5.0, False)


def test_retry_after_503_then_ok():
    seen = []

    def h(req):
        seen.append(1)
        return httpx.Response(503) if len(seen) < 3 else httpx.Response(200, json={"ok": True})

    async def go():
        sl = Sleeper()
        async with make(h) as c:
            r = await iris_http.request_with_retry(c, "GET", "http://x/", retries=2, sleep=sl, rand=lambda: 1.0, backoff=0.4)
        return r, sl.calls

    r, delays = run(go())
    assert r.status_code == 200 and len(seen) == 3
    assert delays == [0.4, 0.8]   # naik dua kali lipat


def test_gives_back_last_response_when_exhausted():
    async def go():
        async with make(lambda req: httpx.Response(503)) as c:
            return await iris_http.request_with_retry(c, "GET", "http://x/", retries=1, sleep=Sleeper())
    assert run(go()).status_code == 503   # pemanggil yang raise_for_status()


def test_non_retryable_status_returned_immediately():
    n = []

    def h(req):
        n.append(1)
        return httpx.Response(401)

    async def go():
        async with make(h) as c:
            return await iris_http.request_with_retry(c, "GET", "http://x/", retries=3, sleep=Sleeper())
    assert run(go()).status_code == 401 and len(n) == 1


def test_retry_after_header_is_honoured_and_capped():
    n = []

    def h(req):
        n.append(1)
        return httpx.Response(429, headers={"retry-after": "99"}) if len(n) == 1 else httpx.Response(200)

    async def go():
        sl = Sleeper()
        async with make(h) as c:
            await iris_http.request_with_retry(c, "GET", "http://x/", retries=1, sleep=sl, max_backoff=4.0)
        return sl.calls

    assert run(go()) == [4.0]


def test_connect_error_retried_even_when_not_idempotent_and_original_type_raised():
    n = []

    def h(req):
        n.append(1)
        raise httpx.ConnectError("mati", request=req)

    async def go():
        async with make(h) as c:
            with pytest.raises(httpx.ConnectError):
                await iris_http.request_with_retry(c, "POST", "http://x/", retries=2, idempotent=False, sleep=Sleeper())
    run(go())
    assert len(n) == 3


def test_non_idempotent_request_is_not_repeated_after_503():
    n = []

    def h(req):
        n.append(1)
        return httpx.Response(503)

    async def go():
        async with make(h) as c:
            return await iris_http.request_with_retry(c, "POST", "http://x/", retries=3, idempotent=False, sleep=Sleeper())
    assert run(go()).status_code == 503 and len(n) == 1


def test_read_timeout_not_retried_by_default_for_post_but_can_be_opted_in():
    for opt_in, expected in ((False, 1), (True, 3)):
        n = []

        def h(req):
            n.append(1)
            raise httpx.ReadTimeout("lambat", request=req)

        async def go():
            async with make(h) as c:
                with pytest.raises(httpx.ReadTimeout):
                    await iris_http.request_with_retry(c, "POST", "http://x/", retries=2, retry_timeouts=opt_in, sleep=Sleeper())
        run(go())
        assert len(n) == expected


def test_zero_retries_means_single_attempt():
    n = []

    def h(req):
        n.append(1)
        return httpx.Response(503)

    async def go():
        async with make(h) as c:
            await iris_http.request_with_retry(c, "GET", "http://x/", retries=0, sleep=Sleeper())
    run(go())
    assert len(n) == 1


def test_on_retry_callback_gets_attempt_and_reason():
    n, got = [], []

    def h(req):
        n.append(1)
        return httpx.Response(502) if len(n) == 1 else httpx.Response(200)

    async def go():
        async with make(h) as c:
            await iris_http.request_with_retry(c, "GET", "http://x/", retries=1, sleep=Sleeper(), on_retry=lambda a, w: got.append((a, w)))
    run(go())
    assert got == [(1, "HTTP 502")]


def test_env_default_retries(monkeypatch):
    monkeypatch.setenv("IRIS_HTTP_RETRIES", "1")
    n = []

    def h(req):
        n.append(1)
        return httpx.Response(503)

    async def go():
        async with make(h) as c:
            await iris_http.request_with_retry(c, "GET", "http://x/", sleep=Sleeper())
    run(go())
    assert len(n) == 2
