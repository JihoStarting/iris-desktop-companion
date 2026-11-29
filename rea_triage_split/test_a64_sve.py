"""test_a64_sve.py (v99.69; diperluas v99.70-v99.72): SVE tahap 1 di disassembler AArch64 bawaan (p49).
Jangkar = kata SVE nyata yang dihafal pembuatnya + vektor dirakit dari ARM ARM. BELUM dibandingkan dengan capstone / LLVM (tidak terpasang di lingkungan pembuat).
Juga: non-regresi terhadap v99.68 (argumen opsional: path rea_triage.py lama) -> di luar ruang SVE hasil harus identik; di dalam, hanya kata yang dulu .word yang boleh berubah."""
import importlib.util, random, sys
from pathlib import Path
def load(p, name):
    sp = importlib.util.spec_from_file_location(name, p); m = importlib.util.module_from_spec(sp); sys.modules[name] = m; sp.loader.exec_module(m); return m
rt = load(Path(__file__).parent / "rea_triage.py", "rt")
bad = n = 0
def dis(w, m=None):
    m = m or rt; a, o, _ = m._a64_dis(w, 0x1000); return (a + " " + o).strip() if a != ".word" else ".word"
def chk(w, e):
    global bad, n
    n += 1; g = dis(w)
    if g != e: bad += 1; print("BEDA %08x got=%r exp=%r" % (w, g, e))
# --- jangkar (kata nyata) ---
for w, e in ((0x2518E3E0, "ptrue p0.b"), (0x2518E400, "pfalse p0.b"), (0x25A807E0, "whilelt p0.s, wzr, w8"), (0xA540A000, "ld1w {z0.s}, p0/z, [x0]"),
             (0xA5414000, "ld1w {z0.s}, p0/z, [x0, x1, lsl #2]"), (0xE540E000, "st1w {z0.s}, p0, [x0]"), (0x04200000, "add z0.b, z0.b, z0.b"),
             (0x04613020, "mov z0.d, z1.d"), (0x04BF5020, "rdvl x0, #1"), (0x043F57FF, "addvl sp, sp, #-1"), (0x0420E3E0, "cntb x0"),
             (0x25B8C020, "mov z0.s, #1"), (0x04A14000, "index z0.s, #0, #1"), (0x85804000, "ldr z0, [x0]"), (0xE5804000, "str z0, [x0]"),
             (0x65808020, "fadd z0.s, p0/m, z0.s, z1.s"), (0x2481A000, "cmpeq p0.s, p0/z, z0.s, z1.s")):
    chk(w, e)
# --- vektor dirakit dari ARM ARM ---
cases = []
def add(w, e): cases.append((w, e))
add(0x04A00020, "add z0.s, z1.s, z0.s")
add(0x04E00421, "sub z1.d, z1.d, z0.d")
add(0x04A03000, "eor z0.d, z0.d, z0.d")
add(0x04E03020, "bic z0.d, z1.d, z0.d")
add(0x2598E3E1, "ptrue p1.s")
add(0x25D8E0A2, "ptrue p2.d, vl5")
add(0x2519E3E1, "ptrues p1.b")
add(0x25200000 | (1 << 16) | (1 << 12) | (1 << 10) | (2 << 5), "whilelt p0.b, x2, x1")
add(0x25200000 | (3 << 22) | (1 << 11) | (1 << 10) | (1 << 4) | (3 << 5) | (4 << 16) | 5, "whilels p5.d, w3, w4")
add(0x2550C000 | (3 << 10) | (4 << 5), "ptest p3, p4.b")
add(0x25208000 | (2 << 22) | (1 << 10) | (2 << 5), "cntp x0, p1, p2.s")
add(0x25004000 | (1 << 16) | (2 << 10) | (3 << 5) | 4, "and p4.b, p2/z, p3.b, p1.b")
add(0x25004000 | (3 << 10) | (3 << 5) | (3 << 16) | 1, "mov p1.b, p3/z, p3.b")
add(0x25004000 | (1 << 23) | (5 << 10) | (5 << 5) | (5 << 16) | 2, "mov p2.b, p5.b")
add(0x25004000 | (1 << 9) | (1 << 4) | (2 << 16) | (3 << 10) | (1 << 5) | 7, "sel p7.b, p3, p1.b, p2.b")
add(0x25004000 | (1 << 9) | (1 << 4) | (7 << 16) | (3 << 10) | (1 << 5) | 7, "mov p7.b, p3/m, p1.b")
add(0x25004000 | (1 << 9) | (6 << 16) | (6 << 10) | (1 << 5) | 2, "not p2.b, p6/z, p1.b")
add(0x25004000 | (1 << 22) | (1 << 9) | (6 << 16) | (6 << 10) | (1 << 5) | 2, "nots p2.b, p6/z, p1.b")
add(0x25B8C020 | (1 << 13), "mov z0.s, #1, lsl #8")
add(0x25F8C000 | (0xFF << 5) | 3, "mov z3.d, #-1")
add(0x2538C020 | (1 << 13), ".word")                                                    # size b + sh = 1: tidak sah
add(0x25A0C000 | (7 << 5) | 1, "add z1.s, z1.s, #7")
add(0x25E1C000 | (1 << 13) | (9 << 5), "sub z0.d, z0.d, #9, lsl #8")
add(0x25A2C000 | (2 << 16) | 0, ".word")                                                 # opc 2 tidak dialokasikan
add(0x25008000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 4, "cmpeq p4.s, p1/z, z2.s, #3")
add(0x25008010 | (2 << 22) | (0x1F << 16), "cmpne p0.s, p0/z, z0.s, #-1")
add(0x25002000 | (3 << 22) | (4 << 16) | (5 << 5), "cmplt p0.d, p0/z, z5.d, #4")
add(0x25000010 | (1 << 22) | (2 << 16), "cmpgt p0.h, p0/z, z0.h, #2")
add(0x24000000 | (1 << 22) | (2 << 16) | (3 << 5), "cmphs p0.h, p0/z, z3.h, z2.h")
add(0x24008010 | (3 << 22) | (1 << 16), "cmpgt p0.d, p0/z, z0.d, z1.d")
add(0x2400A010 | (2 << 22) | (1 << 16) | (1 << 10), "cmpne p0.s, p1/z, z0.s, z1.s")
add(0x04000000 | (2 << 22) | (1 << 5) | (3 << 10), "add z0.s, p3/m, z0.s, z1.s")
add(0x04100000 | (3 << 22) | (2 << 5) | 1 | (2 << 10), "mul z1.d, p2/m, z1.d, z2.d")
add(0x04140000 | (2 << 22), "sdiv z0.s, p0/m, z0.s, z0.s")
add(0x04140000 | (1 << 22), ".word")                                                    # sdiv .h tidak ada
add(0x04021000, ".word")
add(0x04002000 | (2 << 22) | (1 << 16) | (1 << 10) | (2 << 5), "uaddv d0, p1, z2.s")
add(0x04182000 | (1 << 22) | (4 << 5) | 3, "orv h3, p0, z4.h")
add(0x04204000 | (2 << 22) | (1 << 10) | (1 << 5) | (3 << 16), "index z0.s, w1, #3")
add(0x04204000 | (3 << 22) | (3 << 10) | (1 << 5) | (2 << 16), "index z0.d, x1, x2")
add(0x04204000 | (2 << 22) | (2 << 10) | (0x1F << 5) | (2 << 16), "index z0.s, #-1, w2")
add(0x04BF5000 | (0x3F << 5) | 2, "rdvl x2, #-1")
add(0x04605000 | (31 << 16) | (4 << 5) | 31, "addpl sp, sp, #4")
add(0x0420E3E0 | (3 << 22) | (1 << 16) | 8, "cntd x8, all, mul #2")
add(0x0420E000 | (2 << 22) | (4 << 5) | 8, "cntw x8, vl4")
add(0x0430E3E0 | (2 << 22) | 8, "incw x8")
add(0x0430E7E0 | (1 << 22) | 8, "dech x8")
add(0x04629C00, "lsl z0.s, z0.s, #2")
add(0x05203800 | (2 << 22) | (3 << 5) | 1, "mov z1.s, w3")
add(0x05203800 | (3 << 22) | (31 << 5), "mov z0.d, sp")
add(0x05202000 | (4 << 16) | (4 << 5) | 5, "mov z5.s, s4")
add(0x05202000 | (12 << 16) | (4 << 5) | 5, "mov z5.s, z4.s[1]")
add(0x05202000 | (0 << 16) | 5, ".word")
add(0x0520C000 | (2 << 22) | (1 << 16) | (3 << 10) | (2 << 5) | 4, "sel z4.s, p3, z2.s, z1.s")
add(0x0520C000 | (2 << 22) | (4 << 16) | (3 << 10) | (2 << 5) | 4, "mov z4.s, p3/m, z2.s")
add(0x05206000 | (2 << 22) | (1 << 16) | (2 << 10) | (2 << 5) | 3, "uzp1 z3.s, z2.s, z1.s")
add(0x05206000 | (3 << 22) | (5 << 10), "trn2 z0.d, z0.d, z0.d")
add(0x65000000 | (2 << 22) | (1 << 16) | (2 << 5) | 3 | (2 << 10), "fmul z3.s, z2.s, z1.s")
add(0x65000000 | (0 << 22), ".word")
add(0x65008000 | (3 << 22) | (13 << 16) | (1 << 10) | (2 << 5) | 3, "fdiv z3.d, p1/m, z3.d, z2.d")
add(0x65002000 | (3 << 22) | (1 << 10) | (2 << 5) | 3, "faddv d3, p1, z2.d")
add(0x65A20020 | (1 << 13), "fmls z0.s, p0/m, z1.s, z2.s")
add(0x65A20020 | (4 << 13), "fmad z0.s, p0/m, z1.s, z2.s")
add(0x85804000 | (1 << 10) | (2 << 16) | (3 << 5) | 4, "ldr z4, [x3, #17, mul vl]")
add(0x85800000 | (0x3F << 16) | (7 << 10) | (1 << 5) | 2, "ldr p2, [x1, #-1, mul vl]")
add(0xE5804000 | (1 << 16) | (31 << 5), "str z0, [sp, #8, mul vl]")
add(0xA400A000 | (0 << 21) | (3 << 5) | 1 | (0xF << 16) | (1 << 10), "ld1b {z1.b}, p1/z, [x3, #-1, mul vl]")
add(0xA400A000 | (4 << 21) | 1, "ld1sw {z1.d}, p0/z, [x0]")
add(0xA400A000 | (15 << 21) | (2 << 16) | 1, "ld1d {z1.d}, p0/z, [x0, #2, mul vl]")
add(0xA4004000 | (15 << 21) | (2 << 16) | (1 << 10) | 1, "ld1d {z1.d}, p1/z, [x0, x2, lsl #3]")
add(0xA4004000 | (0 << 21) | (2 << 16), "ld1b {z0.b}, p0/z, [x0, x2]")
add(0xA4004000 | (0 << 21) | (31 << 16), ".word")
add(0xE400E000 | (1 << 24) | (2 << 21) | (1 << 16), "st1w {z0.s}, p0, [x0, #1, mul vl]")
add(0xE400E000 | (0 << 23) | (2 << 21) | (3 << 5), "st1b {z0.s}, p0, [x3]")
add(0xE4004000 | (1 << 24) | (3 << 21) | (2 << 16) | (1 << 5), "st1w {z0.d}, p0, [x1, x2, lsl #2]")
add(0xE400E000 | (1 << 24) | (0 << 21), ".word")                                         # size < msz: tidak sah
add(0x8540C000, "ld1rw {z0.s}, p0/z, [x0]")
add(0x84408000, "ld1rb {z0.b}, p0/z, [x0]")
add(0x85C0E000, "ld1rd {z0.d}, p0/z, [x0]")
add(0x8541C000, "ld1rw {z0.s}, p0/z, [x0, #4]")
add(0x85C0E000 | (63 << 16) | (1 << 10), "ld1rd {z0.d}, p1/z, [x0, #504]")
add(0xA420E000, "ld2b {z0.b, z1.b}, p0/z, [x0]")
add(0xA441E000, "ld3b {z0.b, z1.b, z2.b}, p0/z, [x0, #3, mul vl]")
add(0xA460E000 | (0xF << 16) | 30, "ld4b {z30.b, z31.b, z0.b, z1.b}, p0/z, [x0, #-4, mul vl]")
add(0xA5A0C000 | (2 << 16) | (1 << 10) | 5, "ld2d {z5.d, z6.d}, p1/z, [x0, x2, lsl #3]")
add(0xA420C000 | (31 << 16), ".word")
add(0xA55F6000, "ldff1w {z0.s}, p0/z, [x0]")
add(0xA5026000, "ldff1sh {z0.d}, p0/z, [x0, x2, lsl #1]")
add(0xA411A000, "ldnf1b {z0.b}, p0/z, [x0, #1, mul vl]")
add(0xE430E000, "st2b {z0.b, z1.b}, p0, [x0]")
add(0xE5606000 | (2 << 16) | 1, "st4w {z1.s, z2.s, z3.s, z4.s}, p0, [x0, x2, lsl #2]")
add(0xE5B0E000 | (1 << 16), "st2d {z0.d, z1.d}, p0, [x0, #2, mul vl]")

add(0x0416A000, "abs z0.b, p0/m, z0.b")
add(0x041EA000 | (2 << 22) | (1 << 10) | (3 << 5) | 4, "not z4.s, p1/m, z3.s")
add(0x0450A000, "sxtb z0.h, p0/m, z0.h")
add(0x0410A000, ".word")
add(0x0494A000, ".word")
add(0x04D4A000, "sxtw z0.d, p0/m, z0.d")
add(0x041CA000 | (1 << 22), "fabs z0.h, p0/m, z0.h")
add(0x041CA000, ".word")
add(0x044083E0, "asr z0.s, p0/m, z0.s, #1")
add(0x04408000 | (3 << 8) | (7 << 5) | 0 | (3 << 16), "lsl z0.s, p0/m, z0.s, #31")
add(0x65004000 | (2 << 22) | (1 << 16) | (1 << 10) | (2 << 5) | 3, "fcmge p3.s, p1/z, z2.s, z1.s")
add(0x65004010 | (3 << 22), "fcmgt p0.d, p0/z, z0.d, z0.d")
add(0x65006000 | (1 << 22), "fcmeq p0.h, p0/z, z0.h, z0.h")
add(0x65006010 | (2 << 22), "fcmne p0.s, p0/z, z0.s, z0.s")
add(0x6500C000 | (2 << 22), "fcmuo p0.s, p0/z, z0.s, z0.s")
add(0x6500C010 | (2 << 22), "facge p0.s, p0/z, z0.s, z0.s")                            # v99.72: facge = [15:13] 110 + [4] 1 (v99.69-v99.71 salah: 111 + 0)
add(0x6500E000 | (2 << 22), ".word")                                                  # 111 + [4] 0 tidak dialokasikan
add(0x6500E010 | (2 << 22), "facgt p0.s, p0/z, z0.s, z0.s")
add(0x65004000, ".word")
add(0x2528C000 | (2 << 22) | (0xFF << 5), "smax z0.s, z0.s, #-1")
add(0x2529C000 | (2 << 22) | (0xFF << 5) | 1, "umax z1.s, z1.s, #255")
add(0x252BC000 | (3 << 22) | (5 << 5) | 2, "umin z2.d, z2.d, #5")
add(0x252AC000 | (3 << 22) | (0x80 << 5), "smin z0.d, z0.d, #-128")
add(0x2530C000 | (1 << 22) | (3 << 5), "mul z0.h, z0.h, #3")
add(0x252CC000, ".word")
add(0x2531C000, ".word")
add(0xA400E000, "ldnt1b {z0.b}, p0/z, [x0]")
add(0xA580E000 | (1 << 16), "ldnt1d {z0.d}, p0/z, [x0, #1, mul vl]")
add(0xA500C000 | (2 << 16) | (1 << 10), "ldnt1w {z0.s}, p1/z, [x0, x2, lsl #2]")
add(0xA400C000 | (31 << 16), ".word")
add(0xE410E000, "stnt1b {z0.b}, p0, [x0]")
add(0xE5006000 | (2 << 16) | (1 << 10), "stnt1w {z0.s}, p1, [x0, x2, lsl #2]")

# --- tahap 2c (v99.72): mla / mls / mad / msb, cmp<cc> lebar + imm tak bertanda, cpy / fcpy / fdup, fcm<cc> #0.0, frint* / fsqrt / fcvt* ---
add(0x04004000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 4, "mla z4.s, p1/m, z2.s, z3.s")
add(0x04006000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 4, "mls z4.s, p1/m, z2.s, z3.s")
add(0x0400C000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 4, "mad z4.s, p1/m, z3.s, z2.s")
add(0x0400E000 | (3 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 4, "msb z4.d, p1/m, z3.d, z2.d")
add(0x24002000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmpeq p1.s, p1/z, z2.s, z3.d")
add(0x24002010 | (0 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmpne p1.b, p1/z, z2.b, z3.d")
add(0x24004000 | (1 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmpge p1.h, p1/z, z2.h, z3.d")
add(0x24006010 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmple p1.s, p1/z, z2.s, z3.d")
add(0x2400C000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmphs p1.s, p1/z, z2.s, z3.d")
add(0x2400E010 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmpls p1.s, p1/z, z2.s, z3.d")
add(0x24002000 | (3 << 22) | (3 << 16), ".word")                                         # elemen lebar tidak ada untuk .d
add(0x24200000 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmphs p1.s, p1/z, z2.s, #12")
add(0x24202010 | (2 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "cmpls p1.s, p1/z, z2.s, #12")
add(0x24202000 | (0 << 22) | (0x7F << 14) | (1 << 10) | (2 << 5) | 1, "cmplo p1.b, p1/z, z2.b, #127")
add(0x05100000 | (2 << 22) | (5 << 16) | (0 << 14) | (0 << 13) | (0x86 << 5) | 3, "mov z3.s, p5/z, #-122")
add(0x05100000 | (2 << 22) | (5 << 16) | (1 << 14) | (1 << 13) | (0x86 << 5) | 3, "mov z3.s, p5/m, #-122, lsl #8")
add(0x05100000 | (0 << 22) | (5 << 16) | (1 << 14) | (1 << 13) | (1 << 5) | 3, ".word")   # .b + sh = 1 tidak sah
add(0x0510C000 | (2 << 22) | (5 << 16) | (0x70 << 5) | 3, "fmov z3.s, p5/m, #1.00000000")
add(0x0510C000 | (0 << 22) | (5 << 16) | (0x70 << 5) | 3, ".word")
add(0x2539C000 | (3 << 22) | (0x80 << 5) | 3, "fmov z3.d, #-2.00000000")
add(0x2539C000 | (0 << 22) | (0x70 << 5) | 3, ".word")
add(0x65102000 | (2 << 22) | (1 << 10) | (2 << 5) | 1, "fcmge p1.s, p1/z, z2.s, #0.0")
add(0x65102010 | (2 << 22) | (1 << 10) | (2 << 5) | 1, "fcmgt p1.s, p1/z, z2.s, #0.0")
add(0x65112000 | (3 << 22) | (1 << 10) | (2 << 5) | 1, "fcmlt p1.d, p1/z, z2.d, #0.0")
add(0x65122000 | (2 << 22) | (1 << 10) | (2 << 5) | 1, "fcmeq p1.s, p1/z, z2.s, #0.0")
add(0x65132000 | (2 << 22) | (1 << 10) | (2 << 5) | 1, "fcmne p1.s, p1/z, z2.s, #0.0")
add(0x65122010 | (2 << 22), ".word")                                                    # fcmeq tidak punya bentuk [4] = 1
add(0x6500A000 | (3 << 22) | (3 << 16) | (1 << 10) | (2 << 5) | 1, "frintz z1.d, p1/m, z2.d")
add(0x6500A000 | (0 << 22) | (3 << 16), ".word")
add(0x6500A000 | (2 << 22) | (5 << 16), ".word")                                         # opc 5 tidak dialokasikan
add(0x6500A000 | (2 << 22) | (13 << 16) | (1 << 10) | (2 << 5) | 1, "fsqrt z1.s, p1/m, z2.s")
add(0x6500A000 | (3 << 22) | (12 << 16) | (1 << 10) | (2 << 5) | 1, "frecpx z1.d, p1/m, z2.d")
add(0x6500A000 | (2 << 22) | (8 << 16) | (1 << 10) | (2 << 5) | 1, "fcvt z1.h, p1/m, z2.s")
add(0x6500A000 | (3 << 22) | (11 << 16) | (1 << 10) | (2 << 5) | 1, "fcvt z1.d, p1/m, z2.s")
add(0x6500A000 | (2 << 22) | (10 << 16) | (1 << 10) | (2 << 5) | 1, "bfcvt z1.h, p1/m, z2.s")
add(0x6500A000 | (2 << 22) | (20 << 16) | (1 << 10) | (2 << 5) | 1, "scvtf z1.s, p1/m, z2.s")
add(0x6500A000 | (3 << 22) | (21 << 16) | (1 << 10) | (2 << 5) | 1, "ucvtf z1.s, p1/m, z2.d")
add(0x6500A000 | (3 << 22) | (28 << 16) | (1 << 10) | (2 << 5) | 1, "fcvtzs z1.d, p1/m, z2.s")
add(0x6500A000 | (1 << 22) | (31 << 16) | (1 << 10) | (2 << 5) | 1, "fcvtzu z1.d, p1/m, z2.h")
add(0x6500A000 | (0 << 22) | (10 << 16) | (1 << 10) | (2 << 5) | 1, "fcvtx z1.s, p1/m, z2.d")
add(0x6500A000 | (0 << 22) | (30 << 16) | (1 << 10) | (2 << 5) | 1, "flogb z1.d, p1/m, z2.d")

for w, e in cases: chk(w, e)
# --- sapuan: tiap kata SVE tak boleh melempar galat; hitung yang dikenali ---
rr = random.Random(69); exc = known = tot = 0
for _ in range(400000):
    w = (rr.getrandbits(32) & ~0x1E000000) | 0x04000000
    tot += 1
    try:
        a, o, t = rt._a64_dis(w, 0x1000)
        if a != ".word": known += 1
    except Exception as ex:
        exc += 1
        if exc < 5: print("GALAT %08x %r" % (w, ex))
print("sapuan SVE acak: %d kata, dikenali %d (%.1f%%), galat %d" % (tot, known, 100.0 * known / tot, exc))
# --- non-regresi terhadap versi lama (opsional) ---
if len(sys.argv) > 1:
    old = load(sys.argv[1], "rt_old"); diff = ch = 0
    for _ in range(600000):
        w = rr.getrandbits(32); a, b = old._a64_dis(w, 0x1000), rt._a64_dis(w, 0x1000)
        if a != b:
            if (w & 0x1E000000) == 0x04000000 and a[0] == ".word": ch += 1
            elif a[0] == "facge" and (w & 0xFF20E010) == 0x6500E000: ch += 1                    # v99.72: encoding facge lama salah (111 + [4] 0)
            else:
                diff += 1
                if diff < 5: print("REGRESI %08x old=%r new=%r" % (w, a, b))
    print("non-regresi vs lama: beda di luar SVE: %d, SVE yang kini terdekode: %d" % (diff, ch)); exc += diff
print("cek: %d  beda: %d" % (n, bad))
sys.exit(1 if bad or exc else 0)
