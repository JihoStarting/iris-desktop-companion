"""Sensor rahasia (kunci API, token, sandi, OTP, nomor kartu) sebelum teks dikirim ke model.

Berbasis pola: bisa meleset atau salah sensor, jadi bukan jaminan. Gambar tidak disensor.
Matikan dengan IRIS_REDACT=0.
"""
from __future__ import annotations

import os
import re

import iris_log

MASK = "[DISEMBUNYIKAN]"

_WHOLE = [re.compile(p, re.S) for p in (
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?(?:-----END [A-Z ]*PRIVATE KEY-----|\Z)",
    r"\bsk-[A-Za-z0-9_\-]{20,}",
    r"\bnvapi-[A-Za-z0-9_\-]{20,}",
    r"\bgh[pousr]_[A-Za-z0-9]{30,}",
    r"\bgithub_pat_[A-Za-z0-9_]{30,}",
    r"\bAIza[A-Za-z0-9_\-]{35}",
    r"\bAKIA[A-Z0-9]{16}\b",
    r"\bxox[baprs]-[A-Za-z0-9\-]{10,}",
    r"\beyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}",
    r"\b\d{8,10}:[A-Za-z0-9_\-]{35}\b",   # token bot Telegram
)]
# kelompok 1 dipertahankan, sisanya disensor
_VALUE = [re.compile(p, re.I) for p in (
    # API_KEY=..., "password": "..."  (nilai harus berisi angka dan bukan pemanggilan fungsi)
    r"""((?:api[_\-]?key|secret|token|passw(?:or)?d|kata ?sandi|pwd)["']?\s*[:=]\s*["']?)(?=[^\s"',;()\[]*\d)[^\s"',;()\[]{8,}(?![^\s"',;])""",
    r"(\bbearer\s+)(?=[A-Za-z_\-.]*\d)[A-Za-z0-9_\-.=]{16,}",
    r"(\b(?:otp|kode (?:verifikasi|otp)|verification code)\b\D{0,20}?)\b\d{4,8}\b",
)]
_CARD = re.compile(r"(?<![\w-])[3-6](?:[ -]?\d){12,18}(?![\w-])")


def _luhn(digits: str) -> bool:
    total = 0
    for i, c in enumerate(reversed(digits)):
        n = int(c) * (2 if i % 2 else 1)
        total += n - 9 if n > 9 else n
    return total % 10 == 0


def enabled() -> bool:
    return os.getenv("IRIS_REDACT", "1").strip() != "0"


def redact(text: str) -> str:
    if not text or not enabled():
        return text
    text = iris_log.mask(text)   # rahasia yang sudah didaftarkan (kunci 9Router, token companion)
    for rx in _WHOLE:
        text = rx.sub(MASK, text)
    for rx in _VALUE:
        text = rx.sub(lambda m: m.group(1) + MASK, text)
    return _CARD.sub(lambda m: MASK if _luhn(re.sub(r"\D", "", m.group())) else m.group(), text)


def redact_messages(messages: list[dict]) -> list[dict]:
    """Salinan messages dengan teks tersensor; bagian gambar dan daftar aslinya tidak diubah."""
    out = []
    for m in messages:
        c = m.get("content")
        if isinstance(c, str):
            c = redact(c)
        elif isinstance(c, list):
            c = [{**p, "text": redact(p["text"])} if isinstance(p, dict) and isinstance(p.get("text"), str) else p for p in c]
        out.append({**m, "content": c} if "content" in m else m)
    return out
