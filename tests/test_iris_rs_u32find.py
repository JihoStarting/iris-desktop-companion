"""iris_rs.u32_find harus sama dengan regex alternasi literal di _re_lab (by: KangJiho).
Dilewati bila modul Rust belum dikompilasi ulang."""
import random
import re
import struct

import pytest

iris_rs = pytest.importorskip("iris_rs")
if not hasattr(iris_rs, "u32_find"):
    pytest.skip("iris_rs belum punya u32_find: kompilasi ulang dengan maturin develop --release", allow_module_level=True)


def ref(d, vals):
    rx = re.compile(b"|".join(re.escape(struct.pack("<I", v)) for v in vals), re.S)
    return [(m.start(), struct.unpack("<I", m.group(0))[0]) for m in rx.finditer(d)]


@pytest.mark.parametrize("n", [0, 3, 4, 5, 1000, 50_003])
def test_sama_dengan_regex(n):
    r = random.Random(n)
    d = bytes(r.choice(b"ab\x00") for _ in range(n))   # abjad kecil: banyak kecocokan dan tumpang tindih
    vals = {struct.unpack("<I", bytes(r.choice(b"ab\x00") for _ in range(4)))[0] for _ in range(12)}
    assert iris_rs.u32_find(d, vals) == ref(d, sorted(vals))
