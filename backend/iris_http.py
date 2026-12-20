"""Kebijakan timeout dan retry bersama untuk klien HTTP backend Iris (by: KangJiho).

Dulu tiap pemanggil `httpx` memilih angka sendiri (5 dtk, 10 dtk, 30/60 dtk, 30/180 dtk, 30/HERMES_TIMEOUT).
Sekarang semuanya lewat satu tabel `PRESETS`, dan percobaan ulang lewat satu fungsi `request_with_retry`.

Aturan retry (sengaja konservatif):
  - Gagal SEBELUM permintaan sampai ke server (ConnectError, ConnectTimeout) selalu aman diulang.
  - Permintaan idempoten (GET, atau POST yang hanya menghitung seperti VOICEVOX) juga diulang pada
    RemoteProtocolError / ReadError, dan pada status 429, 502, 503, 504.
  - ReadTimeout hanya diulang bila `retry_timeouts=True`: server mungkin masih bekerja, dan mengulang
    menggandakan waktu tunggu.
  - Permintaan yang punya efek samping (mis. memulai tugas Hermes, jawaban kartu izin) tidak boleh
    `idempotent=True`; yang itu hanya diulang bila koneksi belum terbentuk.
  - `Retry-After` (detik) dihormati, dibatasi `max_backoff`. Jeda naik dua kali lipat dengan sedikit acak.
  - Setelah percobaan habis: respons terakhir dikembalikan apa adanya (pemanggil tetap `raise_for_status()`),
    atau galat terakhir dilempar ulang dengan jenis aslinya, jadi `describe_*_error` di server.py tidak berubah.

Variabel lingkungan (opsional): IRIS_HTTP_RETRIES (bawaan 2), IRIS_HTTP_BACKOFF (bawaan 0.4 detik),
IRIS_HTTP_MAX_BACKOFF (bawaan 4 detik).
"""
from __future__ import annotations

import asyncio
import os
import random
from typing import Awaitable, Callable

import httpx

# nama -> (connect, read, write, pool); None = ikut `read`
PRESETS: dict[str, tuple[float, float, float, float]] = {
    "ping": (5.0, 5.0, 5.0, 5.0),            # cek hidup layanan, hentikan agen
    "short": (10.0, 10.0, 10.0, 10.0),       # jawaban kartu izin
    "default": (30.0, 60.0, 30.0, 30.0),     # panggilan model biasa
    "session": (30.0, 180.0, 30.0, 30.0),    # klien per koneksi /ws (balasan model panjang)
}

RETRY_STATUS = frozenset({429, 502, 503, 504})
_CONNECT_ERRORS = (httpx.ConnectError, httpx.ConnectTimeout)
_TRANSIENT_ERRORS = (httpx.RemoteProtocolError, httpx.ReadError)


def _env_num(name: str, default: float, cast=float, lo: float = 0.0) -> float:
    try:
        return max(lo, cast(os.getenv(name, "").strip() or default))
    except ValueError:
        return default


def timeout(kind: str = "default", *, connect: float | None = None, read: float | None = None) -> httpx.Timeout:
    """httpx.Timeout dari preset, dengan connect / read opsional ditimpa."""
    c, r, w, p = PRESETS.get(kind, PRESETS["default"])
    return httpx.Timeout(connect=c if connect is None else connect, read=r if read is None else read, write=w, pool=p)


def new_client(kind: str = "default", *, connect: float | None = None, read: float | None = None, **kw) -> httpx.AsyncClient:
    """Klien async: proxy sistem dimatikan (trust_env=False, seperti semua klien lama) dan timeout dari preset."""
    kw.setdefault("trust_env", False)
    return httpx.AsyncClient(timeout=timeout(kind, connect=connect, read=read), **kw)


def retry_delay(attempt: int, *, backoff: float, max_backoff: float, retry_after: str | None = None, rand: Callable[[], float] = random.random) -> float:
    """Jeda sebelum percobaan ke-(attempt+1). attempt mulai dari 0."""
    if retry_after:
        try:
            return min(max_backoff, max(0.0, float(retry_after)))
        except ValueError:
            pass   # tanggal HTTP-date: abaikan, pakai backoff biasa
    base = min(max_backoff, backoff * (2 ** attempt))
    return base * (0.5 + 0.5 * rand())


async def request_with_retry(
    client: httpx.AsyncClient,
    method: str,
    url: str,
    *,
    retries: int | None = None,
    idempotent: bool = True,
    retry_timeouts: bool | None = None,
    backoff: float | None = None,
    max_backoff: float | None = None,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    rand: Callable[[], float] = random.random,
    on_retry: Callable[[int, str], None] | None = None,
    **kw,
) -> httpx.Response:
    """client.request() dengan percobaan ulang sesuai aturan di atas. `retries` = jumlah ULANGAN (0 = sekali saja)."""
    n = int(_env_num("IRIS_HTTP_RETRIES", 2, int)) if retries is None else max(0, int(retries))
    bo = _env_num("IRIS_HTTP_BACKOFF", 0.4) if backoff is None else backoff
    mbo = _env_num("IRIS_HTTP_MAX_BACKOFF", 4.0) if max_backoff is None else max_backoff
    rt = idempotent if retry_timeouts is None else retry_timeouts
    for attempt in range(n + 1):
        last = attempt >= n
        try:
            r = await client.request(method, url, **kw)
        except _CONNECT_ERRORS as e:
            if last:
                raise
            why = type(e).__name__
            wait = retry_delay(attempt, backoff=bo, max_backoff=mbo, rand=rand)
        except httpx.ReadTimeout as e:
            if last or not rt:
                raise
            why = type(e).__name__
            wait = retry_delay(attempt, backoff=bo, max_backoff=mbo, rand=rand)
        except _TRANSIENT_ERRORS as e:
            if last or not idempotent:
                raise
            why = type(e).__name__
            wait = retry_delay(attempt, backoff=bo, max_backoff=mbo, rand=rand)
        else:
            if last or not idempotent or r.status_code not in RETRY_STATUS:
                return r
            why = f"HTTP {r.status_code}"
            wait = retry_delay(attempt, backoff=bo, max_backoff=mbo, retry_after=r.headers.get("retry-after"), rand=rand)
        if on_retry is not None:
            try:
                on_retry(attempt + 1, why)
            except Exception:   # pragma: no cover - pencatat tidak boleh menggagalkan permintaan   # noqa: S110
                pass
        await sleep(wait)
    raise RuntimeError("unreachable")   # pragma: no cover
