"""test_a64_mte.py (v99.67): MTE (stg / stzg / st2g / stz2g / ldg / stgm / stzgm / ldgm / stgp / irg / gmi / addg / subg / subp / subps / cmpp), ldraa / ldrab,
crc32* dan pacga di disassembler AArch64 bawaan. Vektor dirakit dari ARM ARM; BELUM dibandingkan dengan capstone (tidak terpasang di lingkungan pembuat)."""
import importlib.util, random, sys
from pathlib import Path
sp = importlib.util.spec_from_file_location("rt", Path(__file__).parent / "rea_triage.py")
rt = importlib.util.module_from_spec(sp); sys.modules["rt"] = rt; sp.loader.exec_module(rt)
bad = 0; n = 0
def dis(w):
    m, o, _ = rt._a64_dis(w, 0x1000)
    return (m + " " + o).strip() if m != ".word" else ".word"
def chk(w, exp):
    global bad, n
    n += 1; got = dis(w)
    if got != exp: bad += 1; print("BEDA %08x got=%r exp=%r" % (w, got, exp))
LIT = {
 0xD9200820: "stg x0, [x1]", 0xD9201820: "stg x0, [x1, #0x10]", 0xD9201C20: "stg x0, [x1, #0x10]!", 0xD9201420: "stg x0, [x1], #0x10",
 0xD920083F: "stg sp, [x1]", 0xD93FF820: "stg x0, [x1, #-0x10]", 0xD9600820: "stzg x0, [x1]", 0xD9A00820: "st2g x0, [x1]", 0xD9E00820: "stz2g x0, [x1]",
 0xD9601020: "ldg x0, [x1, #0x10]", 0xD9600020: "ldg x0, [x1]", 0xD9200020: "stzgm x0, [x1]", 0xD9A00020: "stgm x0, [x1]", 0xD9E00020: "ldgm x0, [x1]",
 0xD9201020: ".word", 0xD9A01020: ".word", 0xD9E01020: ".word", 0xD9000820: ".word",
 0x9ADF1020: "irg x0, x1", 0x9AC21020: "irg x0, x1, x2", 0x9AC21420: "gmi x0, x1, x2", 0x9AC20020: "subp x0, x1, x2", 0xBAC20020: "subps x0, x1, x2",
 0xBAC2003F: "cmpp x1, x2", 0x1AC20020: ".word", 0x91810420: "addg x0, x1, #0x10, #1", 0xD1810420: "subg x0, x1, #0x10, #1",
 0x69008440: "stgp x0, x1, [x2, #0x10]", 0x68808440: "stgp x0, x1, [x2], #0x10", 0x69808440: "stgp x0, x1, [x2, #0x10]!",
 0xF8201420: "ldraa x0, [x1, #8]", 0xF8201C20: "ldraa x0, [x1, #8]!", 0xF8A01420: "ldrab x0, [x1, #8]", 0xF8601420: "ldraa x0, [x1, #-0xff8]",
 0xF8200420: "ldraa x0, [x1]", 0x1AC24020: "crc32b w0, w1, w2", 0x1AC24420: "crc32h w0, w1, w2", 0x1AC24820: "crc32w w0, w1, w2", 0x9AC24C20: "crc32x w0, w1, x2", 0x1AC25820: "crc32cw w0, w1, w2",
 0x9AC25C20: "crc32cx w0, w1, x2", 0x9AC24020: ".word", 0x1AC24C20: ".word", 0x9AC23020: "pacga x0, x1, x2", 0x1AC23020: ".word",
}
for w, e in LIT.items(): chk(w, e)
# sapuan MTE load/store tag: semua opc x op2 x imm9 tertentu
NM = ("stg", "stzg", "st2g", "stz2g")
for opc in range(4):
    for op2 in range(4):
        for imm9 in (0, 1, 255, 256, 511):
            w = 0xD9200000 | (opc << 22) | (imm9 << 12) | (op2 << 10) | (1 << 5) | 2
            sx = imm9 - 512 if imm9 >= 256 else imm9
            if op2 == 0:
                if opc == 1: base = "x2, [x1%s]" % ((", #%s" % (hex(sx * 16) if sx >= 0 else "-" + hex(-sx * 16))) if sx else ""); exp = "ldg " + base if sx else "ldg x2, [x1]"
                elif sx: exp = ".word"
                else: exp = "%s x2, [x1]" % ("stzgm", None, "stgm", "ldgm")[opc]
            else:
                off = "#" + (str(sx * 16) if abs(sx * 16) < 10 else (hex(sx * 16) if sx >= 0 else "-" + hex(-sx * 16)))
                mem = {1: "[x1], %s", 2: ("[x1, %s]" if sx else "[x1]"), 3: "[x1, %s]!"}[op2]
                exp = "%s x2, %s" % (NM[opc], mem % off if "%s" in mem else mem)
            chk(w, exp)
print("cek: %d  beda: %d" % (n, bad))
rnd = random.Random(67); exc = 0
for _ in range(600000):
    w = rnd.getrandbits(32)
    try: rt._a64_dis(w, 0x1000)
    except Exception as e:
        exc += 1
        if exc < 5: print("GALAT %08x %r" % (w, e))
print("fuzz 600000 kata, galat %d" % exc)
sys.exit(1 if bad or exc else 0)
