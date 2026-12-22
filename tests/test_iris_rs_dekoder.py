"""LZ4, DXT, dan BC4/BC5 versi Rust harus sama dengan versi Python di rea_triage (by: KangJiho).
Dilewati bila modul Rust belum dikompilasi ulang."""
import random
import runpy
from pathlib import Path

import pytest

iris_rs = pytest.importorskip("iris_rs")
if not hasattr(iris_rs, "lz4_block"):
    pytest.skip("iris_rs belum punya dekoder: kompilasi ulang dengan maturin develop --release", allow_module_level=True)


@pytest.fixture(scope="module")
def py():
    """Fungsi Python asli, dengan jalur Rust dimatikan."""
    g = runpy.run_path(str(Path(__file__).parents[1] / "rea_triage_split" / "rea_triage.py"), run_name="lib")
    g = g["_lz4_block"].__globals__
    for k in ("_rs_lz4_block", "_rs_dxt_decode", "_rs_bc45_decode"):
        g[k] = None
    return g


@pytest.mark.parametrize("w,h", [(1, 1), (4, 4), (7, 5), (64, 33)])
def test_tekstur(py, w, h):
    r = random.Random(w * h)
    for seed in range(30):
        d = r.randbytes(3 + ((w + 3) // 4) * ((h + 3) // 4) * 16)
        for k in (1, 3, 5):
            assert iris_rs.dxt_decode(d, 3, w, h, k) == py["_dxt_decode"](d, 3, w, h, "DXT%d" % k)
        for two in (False, True):
            for signed in (False, True):
                assert iris_rs.bc45_decode(d, 3, w, h, two, signed) == py["_bc45_decode"](d, 3, w, h, two, signed)


def test_tekstur_terpotong():
    with pytest.raises(ValueError):
        iris_rs.dxt_decode(bytes(7), 0, 4, 4, 1)


def test_lz4_acak_sama(py):
    """Masukan acak dan sintetis: berhasil dengan hasil sama, atau sama-sama gagal."""
    r = random.Random(5)
    ok = 0
    for i in range(20000):
        if i % 2:   # blok sah: literal lalu satu salinan (bisa tumpang tindih), lalu literal penutup
            lit = r.randbytes(r.randint(1, 14))
            off, ml = r.randint(1, len(lit)), r.randint(0, 14)
            src = bytes([len(lit) << 4 | ml]) + lit + off.to_bytes(2, "little") + b"\x10z"
            size = len(lit) + ml + 4 + 1
        else:
            src, size = r.randbytes(r.randint(0, 20)), r.randint(0, 60)
        try:
            ref = py["_lz4_block"](src, size)
        except ValueError:
            ref = None
        assert iris_rs.lz4_block(src, size) == ref
        ok += ref is not None
    assert ok > 9000
