"""test_a64_pac.py (v99.68): PAC data 1-sumber (pacia .. autdb, bentuk Z, xpaci / xpacd) dan nama hint tambahan (pacia1716, esb, psb csync, tsb csync, csdb).
Vektor dirakit dari ARM ARM; BELUM dibandingkan dengan capstone (tidak terpasang di lingkungan pembuat)."""
import importlib.util, random, sys
from pathlib import Path
sp = importlib.util.spec_from_file_location("rt", Path(__file__).parent / "rea_triage.py")
rt = importlib.util.module_from_spec(sp); sys.modules["rt"] = rt; sp.loader.exec_module(rt)
bad = n = 0
def dis(w):
    m, o, _ = rt._a64_dis(w, 0x1000); return (m + " " + o).strip() if m != ".word" else ".word"
def chk(w, e):
    global bad, n
    n += 1; g = dis(w)
    if g != e: bad += 1; print("BEDA %08x got=%r exp=%r" % (w, g, e))
N1 = ("pacia", "pacib", "pacda", "pacdb", "autia", "autib", "autda", "autdb")
NZ = ("paciza", "pacizb", "pacdza", "pacdzb", "autiza", "autizb", "autdza", "autdzb")
for opc in range(64):
    for rn in (1, 31):
        w = 0xDAC10000 | (opc << 10) | (rn << 5) | 2
        if opc < 8: e = "%s x2, %s" % (N1[opc], "sp" if rn == 31 else "x1")
        elif opc < 16: e = ("%s x2" % NZ[opc - 8]) if rn == 31 else ".word"
        elif opc in (16, 17): e = ("%s x2" % ("xpaci", "xpacd")[opc - 16]) if rn == 31 else ".word"
        else: e = ".word"
        chk(w, e)
chk(0x5AC10020, ".word"); chk(0xDAC10020, "pacia x0, x1"); chk(0xDAC143E0, "xpaci x0")
for w, e in ((0xD503211F, "pacia1716"), (0xD503215F, "pacib1716"), (0xD503219F, "autia1716"), (0xD50321DF, "autib1716"),
             (0xD503221F, "esb"), (0xD503223F, "psb csync"), (0xD503225F, "tsb csync"), (0xD503229F, "csdb"), (0xD503233F, "paciasp")):
    chk(w, e)
print("cek: %d  beda: %d" % (n, bad))
r = random.Random(68); exc = 0
for _ in range(600000):
    w = r.getrandbits(32)
    try: rt._a64_dis(w, 0x1000)
    except Exception as e:
        exc += 1
        if exc < 5: print("GALAT %08x %r" % (w, e))
print("fuzz 600000 kata, galat %d" % exc)
sys.exit(1 if bad or exc else 0)
