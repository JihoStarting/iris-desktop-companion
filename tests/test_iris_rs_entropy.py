"""iris_rs.entropy harus sama dengan rumus Python _entropy (by: KangJiho).
Dilewati bila modul Rust belum dikompilasi (atau belum dikompilasi ulang setelah fungsi entropy ditambahkan)."""
import collections
import math
import os
import random

import pytest

iris_rs = pytest.importorskip("iris_rs")
if not hasattr(iris_rs, "entropy"):
    pytest.skip("iris_rs belum punya entropy: kompilasi ulang dengan maturin develop --release", allow_module_level=True)


def ref(b: bytes) -> float:
    if not b:
        return 0.0
    n = len(b)
    return -sum((v / n) * math.log2(v / n) for v in collections.Counter(b).values())


@pytest.mark.parametrize("data", [
    b"", b"\x00", b"A" * 1000, bytes(range(256)) * 40, b"abc", b"ab" * 3 + b"c",
    random.Random(1).randbytes(100_003), os.urandom(65_536),
])
def test_sama_dengan_python(data):
    assert iris_rs.entropy(data) == pytest.approx(ref(data), abs=1e-9)


def test_ambang_tidak_bergeser():
    # byte acak mendekati 8; teks biasa jauh di bawah 7,2 (ambang _entropy_regions)
    assert iris_rs.entropy(os.urandom(1 << 20)) > 7.99
    assert iris_rs.entropy(b"hello world " * 10_000) < 4
