"""Dekompresi Zstd lewat iris_rs harus sama dengan dekoder Python di rea_triage (by: KangJiho).
Perlu paket `zstandard` untuk membuat data uji; dilewati bila tidak ada."""
import random
import runpy
from pathlib import Path

import pytest

iris_rs = pytest.importorskip("iris_rs")
zstandard = pytest.importorskip("zstandard")
if not hasattr(iris_rs, "zstd_frame"):
    pytest.skip("iris_rs belum punya zstd_frame: kompilasi ulang dengan maturin develop --release", allow_module_level=True)


@pytest.fixture(scope="module")
def run():
    g = runpy.run_path(str(Path(__file__).parents[1] / "rea_triage_split" / "rea_triage.py"), run_name="lib")
    g = g["_zstd_decompress"].__globals__
    rs = g["_rs_zstd_frame"]

    def go(data, use_rust, **kw):
        g["_rs_zstd_frame"] = rs if use_rust else None
        try:
            return g["_zstd_decompress"](data, **kw)
        except ValueError as e:
            return "galat: %s" % e
    return go


def sample(n, seed):
    r = random.Random(seed)
    words = [r.randbytes(r.randint(1, 12)) for _ in range(200)]
    return b"".join(r.choice(words) for _ in range(n))


@pytest.mark.parametrize("n", [0, 1, 100, 5000, 100_000])
@pytest.mark.parametrize("level", [1, 9, 19])
@pytest.mark.parametrize("csum", [False, True])
def test_frame_sah(run, n, level, csum):
    raw = sample(n, n + level)
    z = zstandard.ZstdCompressor(level=level, write_checksum=csum).compress(raw)
    assert run(z, True) == run(z, False) == raw
    assert run(z + z + b"ekor", True) == raw * 2


def test_batas_keluaran(run):
    z = zstandard.ZstdCompressor(write_content_size=False).compress(bytes(1_000_000))
    assert run(z, True, max_out=1000) == run(z, False, max_out=1000)
    assert run(z, True, max_out=1000).startswith("galat:")


def test_data_rusak(run):
    """Dengan checksum, data rusak tidak boleh lolos sebagai hasil yang berbeda."""
    raw = sample(3000, 1)
    z = zstandard.ZstdCompressor(write_checksum=True).compress(raw)
    r = random.Random(2)
    for _ in range(600):
        bad = bytearray(z)
        bad[r.randrange(4, len(bad))] ^= 1 << r.randrange(8)
        a, b = run(bytes(bad), True), run(bytes(bad), False)
        assert a == b
