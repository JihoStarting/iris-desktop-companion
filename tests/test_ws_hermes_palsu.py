"""Integrasi /ws: server.py asli melawan Hermes, 9Router, dan VOICEVOX palsu (tanpa layanan nyata, tanpa jaringan luar)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))   # modul backend (iris_log, iris_http, server)

import importlib
import os

import pytest

from iris_fakes import Fakes

pytestmark = pytest.mark.timeout(90)   # pytest-timeout (requirements-dev.txt)

TOKEN = "t" * 32
HDRS = {"x-iris-token": TOKEN, "origin": "app://iris"}


@pytest.fixture(scope="module")
def fakes():
    f = Fakes().start()
    yield f
    f.stop()


@pytest.fixture(scope="module")
def srv(fakes, tmp_path_factory):
    tmp = tmp_path_factory.mktemp("iris")
    env = {
        "HOME": str(tmp), "USERPROFILE": str(tmp),            # tidak membaca ~/.env asli
        "COMPANION_TOKEN": TOKEN, "COMPANION_ALLOWED_HOSTS": "testserver",
        "HERMES_URL": fakes.base + "/hermes/v1", "HERMES_API_KEY": "kunci-hermes-palsu-1234567890", "HERMES_STREAM": "1",
        "NINEROUTER_URL": fakes.base + "/9r/v1", "NINEROUTER_API_KEY": "kunci-9router-palsu-1234567890",
        "VOICEVOX_URL": fakes.base + "/vv",
        "IRIS_HISTORY_FILE": str(tmp / "hist.json"), "IRIS_MEMORY_FILE": str(tmp / "mem.json"), "IRIS_USAGE_FILE": str(tmp / "usage.json"),
        "IRIS_LOG_FILE": str(tmp / "app.log"),
        "IRIS_HEALTH_SEC": "3600", "IRIS_HTTP_BACKOFF": "0.01", "IRIS_HTTP_MAX_BACKOFF": "0.02",
        "AGENT_CONFIRM": "0", "HERMES_TIMEOUT": "20",
    }
    old = {k: os.environ.get(k) for k in env}
    os.environ.update(env)
    sys.modules.pop("server", None)
    mod = importlib.import_module("server")
    mod._test_tmp = tmp
    yield mod
    for k, v in old.items():
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v
    sys.modules.pop("server", None)
    import iris_log
    iris_log.shutdown()


@pytest.fixture()
def client(srv, fakes):
    from fastapi.testclient import TestClient
    fakes.reset()
    try:
        srv.history_clear_for_tests()
    except AttributeError:
        pass
    with TestClient(srv.app) as c:
        yield c


def collect(ws, until=("done",), limit=60):
    """Baca pesan sampai salah satu jenis di `until` muncul (atau `limit` pesan)."""
    got = []
    for _ in range(limit):
        m = ws.receive_json()
        got.append(m)
        if m.get("type") in until:
            break
    return got


def types(msgs):
    return [m.get("type") for m in msgs]


def test_ping_and_health(client):
    assert client.get("/ping", headers={"host": "testserver"}).json() == {"ok": True}
    r = client.get("/health", headers={"x-iris-token": TOKEN})
    assert r.status_code == 200
    body = r.json()
    assert "ok" in str(body["hermes"]).lower() or "HTTP 200" in str(body["hermes"])


def test_ws_rejects_wrong_token(client):
    from starlette.websockets import WebSocketDisconnect
    with pytest.raises(WebSocketDisconnect) as e:
        with client.websocket_connect("/ws", headers={"x-iris-token": "salah", "origin": "app://iris"}):
            pass
    assert e.value.code == 1008


def test_ws_rejects_foreign_origin(client):
    from starlette.websockets import WebSocketDisconnect
    with pytest.raises(WebSocketDisconnect) as e:
        with client.websocket_connect("/ws", headers={"x-iris-token": TOKEN, "origin": "https://jahat.example"}):
            pass
    assert e.value.code == 1008


def test_chat_turn_streams_segment_then_done(client, fakes):
    with client.websocket_connect("/ws", headers=HDRS) as ws:
        ws.send_json({"type": "user", "text": "halo Iris"})
        msgs = collect(ws)
    assert "segment" in types(msgs) and types(msgs)[-1] == "done"
    seg = next(m for m in msgs if m["type"] == "segment")
    assert "9Router palsu" in seg["text"]
    assert fakes.llm_requests, "9Router palsu tidak dipanggil"


def test_agen_goes_to_hermes_and_returns_card(client, fakes):
    with client.websocket_connect("/ws", headers=HDRS) as ws:
        ws.send_json({"type": "user", "text": "/agen hitung file di folder kerja"})
        msgs = collect(ws, until=("done", "error"))
    assert fakes.hermes_requests, "Hermes palsu tidak dipanggil"
    sent = fakes.hermes_requests[0]
    assert sent["auth"] == "Bearer kunci-hermes-palsu-1234567890" and sent["body"]["stream"] is True
    cards = [m for m in msgs if m["type"] == "agent_result"]
    assert cards and "Hermes palsu" in cards[0]["text"]


def test_hermes_down_gives_error_and_connection_survives(client, fakes):
    fakes.hermes_mode = "down"
    with client.websocket_connect("/ws", headers=HDRS) as ws:
        ws.send_json({"type": "user", "text": "/agen kerjakan sesuatu"})
        msgs = collect(ws, until=("done",))
        assert any(m["type"] in ("error", "agent_result", "segment") for m in msgs)
        joined = " ".join(str(m.get("text") or m.get("message") or "") for m in msgs).lower()
        assert "hermes" in joined
        fakes.hermes_mode = "ok"
        ws.send_json({"type": "user", "text": "halo lagi"})   # koneksi yang sama tetap hidup
        again = collect(ws)
    assert "segment" in types(again)


def test_malformed_frames_do_not_kill_connection(client):
    with client.websocket_connect("/ws", headers=HDRS) as ws:
        ws.send_text("{bukan json")
        assert ws.receive_json()["type"] == "error"
        ws.send_json([1, 2, 3])        # bukan objek: diabaikan
        ws.send_json({"type": "health"})
        assert any(m["type"] == "health" for m in collect(ws, until=("health",)))


def test_voicevox_blip_is_retried_once(client, fakes):
    fakes.vv_query_failures = 1   # satu 503 sesaat, lalu normal
    with client.websocket_connect("/ws", headers=HDRS) as ws:
        ws.send_json({"type": "speak", "jp": "こんにちは", "id": "Halo", "emotion": "neutral"})
        msgs = collect(ws, until=("voice_cache", "error", "segment"))
    assert fakes.vv_calls.count("audio_query") == 2 and "synthesis" in fakes.vv_calls
    assert "voice_cache" in types(msgs) or any(m.get("audio") for m in msgs)


def test_log_file_written_without_secrets(client, srv, fakes):
    with client.websocket_connect("/ws", headers=HDRS) as ws:
        ws.send_json({"type": "user", "text": "/agen cek log"})
        collect(ws, until=("done", "error"))
    import iris_log
    for h in list(iris_log._logger.handlers):
        h.flush()
    text = (srv._test_tmp / "app.log").read_text(encoding="utf-8")
    assert " INFO " in text and "Hermes mulai" in text
    for secret in (TOKEN, "kunci-hermes-palsu-1234567890", "kunci-9router-palsu-1234567890"):
        assert secret not in text
