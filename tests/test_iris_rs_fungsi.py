"""iris_rs.add_diff dan iris_rs.u32_hits harus sama dengan kode Python yang digantikannya (by: KangJiho).
Dilewati bila modul Rust belum dikompilasi ulang."""
import random
import struct

import pytest

iris_rs = pytest.importorskip("iris_rs")
if not (hasattr(iris_rs, "add_diff") and hasattr(iris_rs, "u32_hits")):
    pytest.skip("iris_rs belum punya add_diff / u32_hits: kompilasi ulang dengan maturin develop --release", allow_module_level=True)

R = random.Random(7)


@pytest.mark.parametrize("n", [0, 1, 2, 3, 1000, 100_001])
def test_add_diff(n):
    d = R.randbytes(n)
    ref = bytes((b - a) & 255 for a, b in zip(d, d[1:]))
    out = iris_rs.add_diff(d)
    assert isinstance(out, bytes)
    assert out == ref


@pytest.mark.parametrize("n", [0, 3, 4, 7, 4000, 400_003])
def test_u32_hits(n):
    code = R.randbytes(n)
    words = struct.unpack("<%dI" % (n // 4), code[: n // 4 * 4]) if n >= 4 else ()
    vals = set(R.sample(words, min(len(words), 5))) | {0xDEADBEEF, 0, 0xFFFFFFFF} if words else {0xDEADBEEF}
    ref = [(i, w) for i, w in enumerate(words) if w in vals]
    out = iris_rs.u32_hits(code, vals)
    assert out == ref
    assert all(isinstance(i, int) and isinstance(w, int) for i, w in out)


def test_u32_hits_ekor_tidak_utuh_diabaikan():
    code = struct.pack("<I", 0x11223344) + b"\x44\x33\x22"
    assert iris_rs.u32_hits(code, {0x11223344, 0x00223344}) == [(0, 0x11223344)]
