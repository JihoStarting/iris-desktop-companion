"""Layanan palsu untuk tes integrasi: Hermes, 9Router, dan VOICEVOX dalam satu server kecil (satu port, tiga awalan)."""
import json
import socket
import threading
import time

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse


def _sse(chunks, run_id="run-test-1", pause=0.0):
    def gen():
        for c in chunks:
            yield "data: " + json.dumps({"id": run_id, "choices": [{"delta": {"content": c}}]}) + "\n\n"
            if pause:
                time.sleep(pause)
        yield "data: [DONE]\n\n"
    return StreamingResponse(gen(), media_type="text/event-stream")


class Fakes:
    def __init__(self):
        self.hermes_mode = "ok"        # ok | down (HTTP 503) | slow
        self.hermes_reply = ["Tugas selesai: ", "halo dari Hermes palsu."]
        self.llm_reply = "[happy] こんにちは。 ||| Halo dari 9Router palsu.\n"
        self.vv_query_failures = 0     # berapa kali /audio_query membalas 503 dulu
        self.hermes_requests, self.llm_requests, self.stops, self.vv_calls = [], [], [], []
        self.app = self._build()
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        self.port = s.getsockname()[1]
        s.close()
        self.server = uvicorn.Server(uvicorn.Config(self.app, host="127.0.0.1", port=self.port, log_level="error"))
        self.thread = threading.Thread(target=self.server.run, daemon=True)

    @property
    def base(self):
        return f"http://127.0.0.1:{self.port}"

    def start(self):
        self.thread.start()
        for _ in range(100):
            if self.server.started:
                return self
            time.sleep(0.05)
        raise RuntimeError("server palsu tidak naik")

    def stop(self):
        self.server.should_exit = True
        self.thread.join(timeout=5)

    def reset(self):
        self.hermes_mode, self.vv_query_failures = "ok", 0
        for l in (self.hermes_requests, self.llm_requests, self.stops, self.vv_calls):
            l.clear()

    def _build(self):
        app = FastAPI()
        f = self

        @app.get("/hermes/v1/health")
        async def h_health():
            return {"status": "ok"}

        @app.post("/hermes/v1/chat/completions")
        async def h_chat(req: Request):
            body = await req.json()
            f.hermes_requests.append({"auth": req.headers.get("authorization"), "body": body})
            if f.hermes_mode == "down":
                return JSONResponse({"error": "sedang mati"}, status_code=503)
            return _sse(f.hermes_reply, pause=0.0 if f.hermes_mode == "ok" else 0.05)

        @app.post("/hermes/v1/runs/{rid}/stop")
        async def h_stop(rid: str):
            f.stops.append(rid)
            return {"ok": True}

        @app.get("/9r/")
        async def r_root():
            return {"ok": True}

        @app.post("/9r/v1/chat/completions")
        async def r_chat(req: Request):
            body = await req.json()
            f.llm_requests.append(body)
            return _sse([f.llm_reply], run_id="chat-1")

        @app.post("/vv/audio_query")
        async def vv_query(text: str = "", speaker: int = 0):
            f.vv_calls.append("audio_query")
            if f.vv_query_failures > 0:
                f.vv_query_failures -= 1
                return JSONResponse({"detail": "sibuk"}, status_code=503)
            return {"accent_phrases": [{"moras": [{"text": "コ", "vowel": "o", "vowel_length": 0.1, "pitch": 5.0, "consonant": "k", "consonant_length": 0.05}],
                                        "accent": 1, "pause_mora": None, "is_interrogative": False}],
                    "speedScale": 1.0, "pitchScale": 0.0, "intonationScale": 1.0, "volumeScale": 1.0,
                    "prePhonemeLength": 0.1, "postPhonemeLength": 0.1, "outputSamplingRate": 24000, "outputStereo": False}

        @app.post("/vv/synthesis")
        async def vv_synth():
            f.vv_calls.append("synthesis")
            from fastapi.responses import Response
            return Response(b"RIFF....WAVEfmt fake-audio", media_type="audio/wav")

        @app.get("/vv/version")
        async def vv_version():
            return "0.0-test"

        return app
