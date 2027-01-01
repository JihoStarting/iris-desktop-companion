"""Bagian suara (VOICEVOX) yang dipisah dari server.py: gaya suara, timeline lip-sync, dan nyala ulang mesin.

by: KangJiho
"""
import os
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

VOICE_STYLE_ON = os.getenv("IRIS_VOICE_STYLE", "1").strip() != "0"
EMO_VOICE = {
    "happy":     {"speed": 1.05, "pitch": 0.03,  "intonation": 1.15},
    "sad":       {"speed": 0.92, "pitch": -0.04, "intonation": 0.85},
    "angry":     {"speed": 1.05, "pitch": -0.02, "intonation": 1.25},
    "surprised": {"speed": 1.08, "pitch": 0.06,  "intonation": 1.30},
    "shy":       {"speed": 0.95, "pitch": 0.02,  "intonation": 0.90},
    # v41: emosi tambahan
    "tease":     {"speed": 1.03, "pitch": 0.03,  "intonation": 1.20},
    "smug":      {"speed": 0.97, "pitch": -0.01, "intonation": 1.20},
    "excited":   {"speed": 1.12, "pitch": 0.05,  "intonation": 1.30},
    "worried":   {"speed": 0.97, "pitch": 0.01,  "intonation": 1.05},
    "sleepy":    {"speed": 0.88, "pitch": -0.03, "intonation": 0.75},
    "confused":  {"speed": 0.96, "pitch": 0.03,  "intonation": 1.10},
}


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def apply_voice_style(query: dict, emotion: str) -> None:
    """Ubah audio_query VOICEVOX sesuai emosi (di tempat). Tidak melakukan apa-apa kalau dimatikan atau emosinya netral."""
    p = EMO_VOICE.get(emotion)
    if not VOICE_STYLE_ON or not p:
        return
    query["speedScale"] = _clamp((query.get("speedScale") or 1.0) * p["speed"], 0.5, 2.0)
    query["pitchScale"] = _clamp((query.get("pitchScale") or 0.0) + p["pitch"], -0.15, 0.15)
    query["intonationScale"] = _clamp((query.get("intonationScale") or 1.0) * p["intonation"], 0.0, 2.0)


def extract_moras(query: dict) -> list[dict]:
    """Ubah audio_query jadi timeline vokal [{vowel, start, end}] untuk lip-sync.
    Perkiraan waktu (detik), sudah memperhitungkan speedScale."""
    speed = query.get("speedScale") or 1.0
    t = (query.get("prePhonemeLength") or 0.0) / speed
    out = []
    for phrase in query.get("accent_phrases", []):
        for mora in phrase.get("moras", []):
            cons = mora.get("consonant_length") or 0.0
            vowel_len = mora.get("vowel_length") or 0.0
            start = t + cons / speed
            end = t + (cons + vowel_len) / speed
            out.append({"vowel": mora.get("vowel", ""), "start": round(start, 3), "end": round(end, 3)})
            t = end
        pause = phrase.get("pause_mora")
        if pause:
            t += (pause.get("vowel_length") or 0.0) / speed
    return out


class VoiceRestarter:
    """Menyalakan vv-engine\\run.exe saat VOICEVOX tidak tersambung (hanya Windows dan alamat lokal).
    IRIS_VOICE_RESTART=0 mematikan. Jeda antarpercobaan mencegah mesin dinyalakan berulang-ulang."""

    COOLDOWN = 120.0

    def __init__(self, base_dir: Path, url: str, log):
        self.folder = base_dir / "vv-engine"
        self.log_file = base_dir / "storage" / "logs" / "iris-voicevox-auto.log"
        self.url = urlparse(url)
        self.log = log
        self.blocked = False      # True = sengaja dimatikan lewat launcher
        self.use_gpu = True
        self._last = None

    def mark_ok(self) -> None:
        self.blocked = False
        self.use_gpu = True
        self._last = None

    def try_restart(self) -> bool:
        exe = self.folder / "run.exe"
        if (self.blocked or os.getenv("IRIS_VOICE_RESTART", "1").strip() == "0" or sys.platform != "win32"
                or self.url.hostname not in ("127.0.0.1", "localhost") or not exe.is_file()):
            return False
        now = time.monotonic()
        if self._last is not None and now - self._last < self.COOLDOWN:
            return False
        self._last = now
        args = [str(exe), "--host", "127.0.0.1", "--port", str(self.url.port or 50021), "--cpu_num_threads", "4"]
        if self.use_gpu:
            args.append("--use_gpu")
        try:
            self.log_file.parent.mkdir(parents=True, exist_ok=True)
            with open(self.log_file, "wb") as out:
                subprocess.Popen(args, cwd=self.folder, stdout=out, stderr=subprocess.STDOUT,
                                 creationflags=subprocess.CREATE_NO_WINDOW)
        except OSError as e:
            self.log(f"[WARN] VOICEVOX gagal dinyalakan ulang: {e}")
            return False
        self.log(f"[INFO] VOICEVOX dinyalakan ulang otomatis (GPU={self.use_gpu})")
        self.use_gpu = False      # kalau belum berhasil juga, percobaan berikutnya tanpa GPU
        return True
