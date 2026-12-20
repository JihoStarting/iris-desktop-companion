"""Logging terstruktur untuk backend Iris (by: KangJiho).

Pengganti `print(...)` di server.py tanpa mengubah apa yang tampil di terminal / log peluncur:

  - Konsol: teks persis seperti dulu (tanpa tambahan), jadi `iris-server.out.log` buatan peluncur dan
    pencocokan teks di sisi peluncur tidak berubah.
  - Berkas: `storage/logs/iris-server-app.log` dengan waktu lengkap, tingkat (INFO / WARNING / ERROR),
    dirotasi otomatis. Nama berbeda dari `iris-server.out.log` supaya tidak berebut berkas dengan
    peluncur (di Windows berkas yang sedang dialihkan tidak bisa dirotasi proses lain).
  - Tingkat ditebak dari awalan lama: [FATAL] [ERROR] [WARN] [INFO]; baris lain ("[12:00:00] ... gagal")
    jadi WARNING bila memuat kata gagal / galat, selain itu INFO.
  - Rahasia (token, kunci API) yang didaftarkan lewat `register_secret` disamarkan di konsol dan berkas.

Variabel lingkungan (semua opsional):
  IRIS_LOG_FILE      jalur berkas log; `0` / `off` / `none` mematikan berkas (konsol tetap jalan)
  IRIS_LOG_LEVEL     DEBUG | INFO (bawaan) | WARNING | ERROR
  IRIS_LOG_MAX_MB    ukuran maksimum satu berkas sebelum dirotasi (bawaan 5)
  IRIS_LOG_BACKUPS   jumlah berkas lama yang disimpan (bawaan 3)
"""
from __future__ import annotations

import logging
import logging.handlers
import os
import re
import sys
from pathlib import Path

LOGGER_NAME = "iris"
DEFAULT_LOG_NAME = "iris-server-app.log"
MASK = "***"

_TAGS = (("[FATAL]", logging.CRITICAL), ("[ERROR]", logging.ERROR), ("[WARN]", logging.WARNING), ("[INFO]", logging.INFO))
_BAD_WORDS = re.compile(r"\b(gagal|galat|tidak terbaca|exception|traceback)\b", re.IGNORECASE)
_FATAL_WORDS = re.compile(r"\bgalat final\b", re.IGNORECASE)
_TS_PREFIX = re.compile(r"^\[\d{2}:\d{2}:\d{2}\]\s*")

_secrets: set[str] = set()
_logger = logging.getLogger(LOGGER_NAME)
_file_handler: logging.Handler | None = None
_console_handler: logging.Handler | None = None


def register_secret(value: str | None) -> None:
    """Daftarkan nilai rahasia (mis. COMPANION_TOKEN) agar disamarkan di semua keluaran log."""
    v = (value or "").strip()
    if len(v) >= 8:
        _secrets.add(v)


def mask(text: str) -> str:
    for s in _secrets:
        if s in text:
            text = text.replace(s, MASK)
    return text


class _MaskFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if _secrets:
            record.msg = mask(record.getMessage())
            record.args = None
        return True


class _ConsoleHandler(logging.StreamHandler):
    """Seperti print: tulis ke stdout saat ini, dan jangan jatuh bila konsol tak bisa menyandi karakter."""

    def __init__(self) -> None:
        super().__init__(sys.stdout)

    def flush(self) -> None:   # stdout bisa diganti / ditutup (pytest, pengalihan peluncur): jangan pakai self.stream yang basi
        stream = sys.stdout
        try:
            if stream is not None and not getattr(stream, "closed", False):
                stream.flush()
        except Exception:   # pragma: no cover   # noqa: S110 - pencatat tidak boleh mencatat galatnya sendiri
            pass

    def emit(self, record: logging.LogRecord) -> None:
        stream = sys.stdout
        if stream is None:   # pythonw / proses tanpa konsol
            return
        try:
            msg = self.format(record)
            try:
                stream.write(msg + "\n")
            except UnicodeEncodeError:
                enc = getattr(stream, "encoding", None) or "utf-8"
                stream.write((msg + "\n").encode(enc, "replace").decode(enc, "replace"))
            stream.flush()
        except Exception:   # pragma: no cover - log tidak boleh mematikan server
            self.handleError(record)


class _FileFormatter(logging.Formatter):
    """Waktu dan tingkat sudah ada di awal baris, jadi stempel [HH:MM:SS] lama dibuang."""

    def format(self, record: logging.LogRecord) -> str:
        record.message = _TS_PREFIX.sub("", record.getMessage())
        return f"{self.formatTime(record, '%Y-%m-%d %H:%M:%S')} {record.levelname:<8} {record.message}"


def classify(msg: str) -> int:
    """Tebak tingkat log dari awalan teks lama."""
    for tag, level in _TAGS:
        if msg.startswith(tag):
            return level
    if _FATAL_WORDS.search(msg):
        return logging.ERROR
    if _BAD_WORDS.search(msg):
        return logging.WARNING
    return logging.INFO


def _ensure_console() -> None:
    global _console_handler
    if _console_handler is None:
        _logger.setLevel(logging.DEBUG)
        _logger.propagate = False   # jangan dobel lewat root logger milik uvicorn
        _console_handler = _ConsoleHandler()
        _console_handler.setFormatter(logging.Formatter("%(message)s"))
        _console_handler.addFilter(_MaskFilter())
        _logger.addHandler(_console_handler)


def _level_from_env(raw: str | None) -> int:
    name = (raw or "INFO").strip().upper()
    return {"DEBUG": logging.DEBUG, "INFO": logging.INFO, "WARNING": logging.WARNING, "WARN": logging.WARNING, "ERROR": logging.ERROR}.get(name, logging.INFO)


def default_log_path() -> Path:
    return Path(__file__).resolve().parent.parent / "storage" / "logs" / DEFAULT_LOG_NAME


def configure(env: dict | None = None) -> Path | None:
    """Pasang konsol dan (bila tidak dimatikan) berkas berotasi. Aman dipanggil berulang. Mengembalikan jalur berkas."""
    global _file_handler
    env = os.environ if env is None else env
    _ensure_console()
    _logger.propagate = False   # tetap tunggal walau modul lain (uvicorn, pytest) menyentuh pengaturan logging
    level = _level_from_env(env.get("IRIS_LOG_LEVEL"))
    if _console_handler is not None:
        _console_handler.setLevel(level)
    raw = (env.get("IRIS_LOG_FILE") or "").strip()
    if raw.lower() in ("0", "off", "none", "false", "no"):
        _detach_file()
        return None
    path = Path(raw) if raw else default_log_path()
    if _file_handler is not None and Path(getattr(_file_handler, "baseFilename", "")) == path.resolve():
        _file_handler.setLevel(level)
        return path
    _detach_file()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            max_mb = max(0.1, float(env.get("IRIS_LOG_MAX_MB") or 5))
        except ValueError:
            max_mb = 5.0
        try:
            backups = max(0, int(env.get("IRIS_LOG_BACKUPS") or 3))
        except ValueError:
            backups = 3
        h = logging.handlers.RotatingFileHandler(path, maxBytes=int(max_mb * 1024 * 1024), backupCount=backups, encoding="utf-8", delay=True)
        h.setLevel(level)
        h.setFormatter(_FileFormatter())
        h.addFilter(_MaskFilter())
        _logger.addHandler(h)
        _file_handler = h
    except OSError as e:   # folder tidak bisa ditulis: server tetap jalan, hanya konsol
        _logger.warning("[WARN] berkas log tidak bisa dibuka (%s): %r; hanya konsol", path, e)
        return None
    return path


def _detach_file() -> None:
    global _file_handler
    if _file_handler is not None:
        _logger.removeHandler(_file_handler)
        try:
            _file_handler.close()
        except Exception:   # pragma: no cover   # noqa: S110 - pencatat tidak boleh mencatat galatnya sendiri
            pass
        _file_handler = None


def shutdown() -> None:
    _detach_file()


def log_print(*args, sep: str = " ", end: str = "\n", file=None, flush: bool = False, level: int | None = None) -> None:
    """Drop-in pengganti print(): argumen sama, `flush` dan `file` diabaikan (log selalu langsung ditulis)."""
    _ensure_console()
    msg = sep.join(str(a) for a in args)
    if end and end != "\n":
        msg += end.rstrip("\n")
    _logger.log(classify(msg) if level is None else level, msg)


get_logger = lambda: _logger   # noqa: E731 - pintasan untuk tes dan modul lain
