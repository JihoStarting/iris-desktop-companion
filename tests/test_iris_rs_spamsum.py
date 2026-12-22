"""iris_rs.spamsum harus identik dengan _spamsum Python (by: KangJiho). Dilewati bila modul Rust belum dikompilasi ulang."""
import random

import pytest

iris_rs = pytest.importorskip("iris_rs")
if not hasattr(iris_rs, "spamsum"):
    pytest.skip("iris_rs belum punya spamsum: kompilasi ulang dengan maturin develop --release", allow_module_level=True)

_B64C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"


def ref(data: bytes, bs: int):
    h1 = h2 = h3 = 0
    win = [0] * 7
    n = 0
    bh1 = bh2 = 0x28021967
    s1, s2 = [], []
    M = 0xFFFFFFFF
    b2 = bs * 2
    r = 0
    for c in data:
        bh1 = ((bh1 * 0x01000193) ^ c) & M
        bh2 = ((bh2 * 0x01000193) ^ c) & M
        h2 = (h2 - h1 + 7 * c) & M
        h1 = (h1 + c - win[n % 7]) & M
        win[n % 7] = c
        n += 1
        h3 = ((h3 << 5) ^ c) & M
        r = (h1 + h2 + h3) & M
        if r % bs == bs - 1 and len(s1) < 63:
            s1.append(_B64C[bh1 & 63])
            bh1 = 0x28021967
        if r % b2 == b2 - 1 and len(s2) < 31:
            s2.append(_B64C[bh2 & 63])
            bh2 = 0x28021967
    if r:
        s1.append(_B64C[bh1 & 63])
        s2.append(_B64C[bh2 & 63])
    return "".join(s1), "".join(s2)


def rs(data: bytes, bs: int):
    a, b = iris_rs.spamsum(data, bs)
    return "".join(_B64C[i] for i in a), "".join(_B64C[i] for i in b)


@pytest.mark.parametrize("n,bs", [(0, 3), (64, 3), (500, 3), (5000, 6), (20000, 12), (200_000, 96)])
@pytest.mark.parametrize("kind", ["acak", "teks", "nol"])
def test_sama_dengan_python(n, bs, kind):
    r = random.Random(n + bs)
    d = {"acak": r.randbytes(n), "teks": bytes(r.choice(b"abcdef ") for _ in range(n)), "nol": bytes(n)}[kind]
    assert rs(d, bs) == ref(d, bs)


def test_bs_nol_ditolak():
    with pytest.raises(ValueError):
        iris_rs.spamsum(b"abc", 0)
