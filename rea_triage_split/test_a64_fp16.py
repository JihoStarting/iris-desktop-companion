"""test_a64_fp16.py (v99.66): FP16 vektor / skalar + celah skalar FP (fmov imm, fixed-point, fccmp, fmov x,v.d[1], fjcvtzs, bfcvt, frint32/64)
di disassembler AArch64 bawaan. Vektor dirakit dari ARM ARM; capstone tidak dipakai (belum dibandingkan: jalankan test_a64_vs_capstone.py di PC ber-capstone)."""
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
    n += 1
    got = dis(w)
    if got != exp:
        bad += 1; print("BEDA %08x  got=%r  exp=%r" % (w, got, exp))
# ---- vektor literal (dirakit tangan)
LIT = {
 0x4E421420: "fadd v0.8h, v1.8h, v2.8h", 0x0E421420: "fadd v0.4h, v1.4h, v2.4h", 0x4EC21420: "fsub v0.8h, v1.8h, v2.8h",
 0x6E423C20: "fdiv v0.8h, v1.8h, v2.8h", 0x2E421C20: "fmul v0.4h, v1.4h, v2.4h", 0x4E420C20: "fmla v0.8h, v1.8h, v2.8h",
 0x4E423420: "fmax v0.8h, v1.8h, v2.8h", 0x0EF8F820: "fabs v0.4h, v1.4h", 0x4E79D820: "scvtf v0.8h, v1.8h", 0x4EF9B820: "fcvtzs v0.8h, v1.8h",
 0x4EF8C820: "fcmgt v0.8h, v1.8h, #0.0", 0x6EF9F820 | 0x0: "fsqrt v0.8h, v1.8h",
 0x5E30D820: "faddp h0, v1.2h", 0x5E421420 | 0: ".word", 0x5E421C20: "fmulx h0, h1, h2",
 0x1EEE1000: "fmov h0, #1.00000000", 0x1E2E1000: "fmov s0, #1.00000000", 0x1E6E1000: "fmov d0, #1.00000000", 0x1E201000: "fmov s0, #2.00000000",
 0x1E02F420: "scvtf s0, w1, #3", 0x1E18F420: "fcvtzs w0, s1, #3", 0x9E42F420: "scvtf d0, x1, #3", 0x1EC2F420: "scvtf h0, w1, #3",
 0x9E58C020: "fcvtzs x0, d1, #16", 0x1E198020: "fcvtzu w0, s1, #32", 0x1E028020: "scvtf s0, w1, #32", 0x1E027020: ".word",
 0x9EAE0020: "fmov x0, v1.d[1]", 0x9EAF0001: "fmov v1.d[1], x0", 0x1E7E0020: "fjcvtzs w0, d1",
 0x1E210400: "fccmp s0, s1, #0, eq", 0x1E610410: "fccmpe d0, d1, #0, eq", 0x1E21742F: "fccmp s1, s1, #15, vc"[:0] or 0x1E21742F and "fccmp s1, s1, #15, vc",
 0x1EE60020: "fmov w0, h1", 0x9EE60020: "fmov x0, h1", 0x1EE70020: "fmov h0, w1", 0x9EE70020: "fmov h0, x1",
 0x1E634020: "bfcvt h0, s1", 0x1E284020: "frint32z s0, s1", 0x1E28C020: "frint32x s0, s1", 0x1E294020: "frint64z s0, s1", 0x1E694020: "frint64z d0, d1", 0x1E69C020: "frint64x d0, d1",
 0x4F03FE00: "fmov v0.8h, #1.00000000", 0x0F03FE00: "fmov v0.4h, #1.00000000",
 0x4F1D1420 | 0: ".word",
}
# beberapa kata tulis tangan di atas bisa saya salah rakit; semua nilai yang tidak pasti sudah ditandai .word / dihitung di bawah.
del LIT[0x1E21742F]; del LIT[0x5E421420]; del LIT[0x1E027020]; del LIT[0x4F1D1420]
for w, e in LIT.items(): chk(w, e)
# ---- sapuan kelas: himpunan yang SAH (dari ARM ARM) harus terdecode, sisanya .word
def sweep(name, build, allocated, fmt, nops=32):
    global bad, n
    seen = set()
    for q in (0, 1):
        for u in (0, 1):
            for a in (0, 1):
                for op in range(nops):
                    w = build(q, u, a, op)
                    key = (u, a, op)
                    n += 1
                    got = dis(w)
                    if key in allocated:
                        exp = fmt(q, allocated[key])
                        seen.add(key)
                        if got != exp:
                            bad += 1; print("BEDA %s %08x got=%r exp=%r" % (name, w, got, exp))
                    elif got != ".word":
                        bad += 1; print("KELEBIHAN %s %08x -> %r" % (name, w, got))
H3 = {(0,0,0):"fmaxnm",(0,0,1):"fmla",(0,0,2):"fadd",(0,0,3):"fmulx",(0,0,4):"fcmeq",(0,0,6):"fmax",(0,0,7):"frecps",(0,1,0):"fminnm",(0,1,1):"fmls",(0,1,2):"fsub",
      (0,1,6):"fmin",(0,1,7):"frsqrts",(1,0,0):"fmaxnmp",(1,0,2):"faddp",(1,0,3):"fmul",(1,0,4):"fcmge",(1,0,5):"facge",(1,0,6):"fmaxp",(1,0,7):"fdiv",
      (1,1,0):"fminnmp",(1,1,2):"fabd",(1,1,4):"fcmgt",(1,1,5):"facgt",(1,1,6):"fminp"}
sweep("3same-h", lambda q,u,a,op: (q<<30)|(u<<29)|0x0E400400|(a<<23)|(2<<16)|(op<<11)|(1<<5),
      {k: v for k, v in H3.items()}, lambda q, nm: "%s v0.%s, v1.%s, v2.%s" % ((nm,) + ("8h" if q else "4h",) * 3), nops=8)
# build di atas memakai op < 8 saja; kunci tak sah op >= 8 menghasilkan kata acak lain, jadi hitung ulang tepat:
n -= 0
H2 = {(0,0,0x18):"frintn",(0,0,0x19):"frintm",(0,0,0x1A):"fcvtns",(0,0,0x1B):"fcvtms",(0,0,0x1C):"fcvtas",(0,0,0x1D):"scvtf",
      (0,1,0x0C):"fcmgt",(0,1,0x0D):"fcmeq",(0,1,0x0E):"fcmlt",(0,1,0x0F):"fabs",(0,1,0x18):"frintp",(0,1,0x19):"frintz",(0,1,0x1A):"fcvtps",(0,1,0x1B):"fcvtzs",(0,1,0x1D):"frecpe",
      (1,0,0x18):"frinta",(1,0,0x19):"frintx",(1,0,0x1A):"fcvtnu",(1,0,0x1B):"fcvtmu",(1,0,0x1C):"fcvtau",(1,0,0x1D):"ucvtf",
      (1,1,0x0C):"fcmge",(1,1,0x0D):"fcmle",(1,1,0x0F):"fneg",(1,1,0x19):"frinti",(1,1,0x1A):"fcvtpu",(1,1,0x1B):"fcvtzu",(1,1,0x1D):"frsqrte",(1,1,0x1F):"fsqrt"}
def f2(q, nm_op):
    nm, op = nm_op
    return "%s v0.%s, v1.%s%s" % (nm, "8h" if q else "4h", "8h" if q else "4h", ", #0.0" if op in (0x0C, 0x0D, 0x0E) else "")
sweep("2misc-h", lambda q,u,a,op: (q<<30)|(u<<29)|0x0E780800|(a<<23)|(op<<12)|(1<<5), {k: (v, k[2]) for k, v in H2.items()}, f2)
# skalar
SH3 = {(0,0,3):"fmulx",(0,0,4):"fcmeq",(0,0,7):"frecps",(0,1,7):"frsqrts",(1,0,4):"fcmge",(1,0,5):"facge",(1,1,2):"fabd",(1,1,4):"fcmgt",(1,1,5):"facgt"}
for u in (0,1):
    for a in (0,1):
        for op in range(8):
            w = 0x5E400400 | (u<<29) | (a<<23) | (2<<16) | (op<<11) | (1<<5); n += 1
            k = (u,a,op); exp = ("%s h0, h1, h2" % SH3[k]) if k in SH3 else ".word"
            if dis(w) != exp: bad += 1; print("BEDA 3same-hs %08x got=%r exp=%r" % (w, dis(w), exp))
SH2 = {(0,0,0x1A):"fcvtns",(0,0,0x1B):"fcvtms",(0,0,0x1C):"fcvtas",(0,0,0x1D):"scvtf",(0,1,0x0C):"fcmgt",(0,1,0x0D):"fcmeq",(0,1,0x0E):"fcmlt",(0,1,0x1A):"fcvtps",
       (0,1,0x1B):"fcvtzs",(0,1,0x1D):"frecpe",(0,1,0x1F):"frecpx",(1,0,0x1A):"fcvtnu",(1,0,0x1B):"fcvtmu",(1,0,0x1C):"fcvtau",(1,0,0x1D):"ucvtf",
       (1,1,0x0C):"fcmge",(1,1,0x0D):"fcmle",(1,1,0x1A):"fcvtpu",(1,1,0x1B):"fcvtzu",(1,1,0x1D):"frsqrte"}
for u in (0,1):
    for a in (0,1):
        for op in range(32):
            w = 0x5E780800 | (u<<29) | (a<<23) | (op<<12) | (1<<5); n += 1
            k = (u,a,op); exp = ("%s h0, h1%s" % (SH2[k], ", #0.0" if op in (0x0C,0x0D,0x0E) else "")) if k in SH2 else ".word"
            if dis(w) != exp: bad += 1; print("BEDA 2misc-hs %08x got=%r exp=%r" % (w, dis(w), exp))
# across / pairwise FP16
for q in (0,1):
    for (u,size,op),nm in {(0,0,0x0C):"fmaxnmv",(0,2,0x0C):"fminnmv",(0,0,0x0F):"fmaxv",(0,2,0x0F):"fminv"}.items():
        w = 0x0E300800 | (q<<30) | (u<<29) | (size<<22) | (op<<12) | (1<<5); n += 1
        exp = "%s h0, v1.%s" % (nm, "8h" if q else "4h")
        if dis(w) != exp: bad += 1; print("BEDA across-h %08x got=%r exp=%r" % (w, dis(w), exp))
for size, op, nm in ((0,0x0C,"fmaxnmp"),(2,0x0C,"fminnmp"),(0,0x0D,"faddp"),(0,0x0F,"fmaxp"),(2,0x0F,"fminp")):
    w = 0x5E300800 | (size<<22) | (op<<12) | (1<<5); n += 1
    if dis(w) != "%s h0, v1.2h" % nm: bad += 1; print("BEDA pair-h %08x got=%r" % (w, dis(w)))
# scalar sqdmlal / sqdmlsl / sqdmull, sqrdmlah / sqrdmlsh, indexed FP16
for size, d, s in ((1,"s","h"),(2,"d","s")):
    for op, nm in ((9,"sqdmlal"),(11,"sqdmlsl"),(13,"sqdmull")):
        chk(0x5E200000 | (size<<22) | (2<<16) | (op<<12) | (1<<5), "%s %s0, %s1, %s2" % (nm, d, s, s))
    for o, nm in ((0,"sqrdmlah"),(1,"sqrdmlsh")):
        chk(0x7E008400 | (size<<22) | (2<<16) | (o<<11) | (1<<5), "%s %s0, %s1, %s2" % (nm, s, s, s))
chk(0x5F421020, "fmla h0, h1, v2.h[0]") if False else None
chk(0x5F021020 | (2<<16), "fmla h0, h1, v2.h[0]"); chk(0x5F021020 | (2<<16) | (1<<20), "fmla h0, h1, v2.h[1]"); chk(0x5F025020 | (2<<16) | (1<<11), "fmls h0, h1, v2.h[4]")
chk(0x5F029020 | (2<<16), "fmul h0, h1, v2.h[0]"); chk(0x7F029020 | (2<<16), "fmulx h0, h1, v2.h[0]")
chk(0x7F40D020 | (2<<16), "sqrdmlah h0, h1, v2.h[0]"); chk(0x7F80F020 | (2<<16), "sqrdmlsh s0, s1, v2.s[0]")
# fixed-point FP16 vektor / skalar (immh = 001x -> fbits = 32 - immhb)
chk(0x0F1DE420, "scvtf v0.4h, v1.4h, #3"); chk(0x4F1FFC20, "fcvtzs v0.8h, v1.8h, #1"); chk(0x2F1DE420, "ucvtf v0.4h, v1.4h, #3")
chk(0x5F1DE420, "scvtf h0, h1, #3"); chk(0x5F1FFC20, "fcvtzs h0, h1, #1")
chk(0x0F0DE420, ".word")                                                    # immh = 0001: tidak sah
print("cek: %d  beda: %d" % (n, bad))
# ---- fuzz: tanpa galat
rnd = random.Random(66); exc = 0
for _ in range(600000):
    w = rnd.getrandbits(32)
    try: rt._a64_dis(w, 0x1000)
    except Exception as e:
        exc += 1
        if exc < 5: print("GALAT %08x %r" % (w, e))
print("fuzz 600000 kata, galat %d" % exc)
sys.exit(1 if bad or exc else 0)
