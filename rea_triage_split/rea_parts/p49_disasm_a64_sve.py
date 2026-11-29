# rea_triage bagian 49/49: disasm_a64_sve. Dijalankan oleh rea_triage.py dalam namespace bersama; bukan modul mandiri.
# ----------------------- v99.69 [A1]: disassembler AArch64 bawaan, SVE tahap 1 (ruang op0 = 0010, bit 28:25) -----------------------
# Dipanggil dari `_a64_dis` untuk kata di ruang SVE (sebelumnya `.word`). Murni stdlib. Dipetakan dari ARM ARM (C4.1.37+, "SVE Encodings"); BELUM dibandingkan
# dengan capstone / LLVM (tidak ada di lingkungan pembuatnya): cetak alias (mov / not / lsl pada imm) dan bentuk imm bergeser mengikuti ARM ARM, bisa beda dari capstone.
# Tahap 1 mencakup: predikat (ptrue / pfalse / ptest / while* / cntp / logika predikat), ld1 / st1 kontigu (scalar + imm / scalar + scalar), ldr / str Z dan P,
# aritmetika integer (tak berpredikat, berpredikat, imm, reduksi, geser imm), index / dup / sel / zip / uzp / trn, cnt[bhwd] / inc / dec / rdvl / addvl / addpl,
# perbandingan vektor dan imm bertanda, FP dasar (fadd .. fdiv, fmla family, fmad family, faddv). Tahap 2a (v99.70): ld1r*, ldnf1, ldff1, ld2-4 / st2-4. Tahap 2c (v99.72): perbaikan facge; mla / mls / mad / msb; cmp<cc> elemen lebar + imm tak bertanda; cpy / fcpy / fdup imm; fcm<cc> lawan #0.0; frint* / fsqrt / frecpx / fcvt / scvtf / ucvtf / fcvtz*. Tahap 2b (v99.71): unary / geser imm berpredikat, fcm<cc>, imm smax / umax / smin / umin / mul, ldnt1 / stnt1. Belum: gather / scatter, SVE2, SME.
_SV_SZ = ("b", "h", "s", "d")
_SV_PAT = {0: "pow2", 1: "vl1", 2: "vl2", 3: "vl3", 4: "vl4", 5: "vl5", 6: "vl6", 7: "vl7", 8: "vl8", 9: "vl16", 10: "vl32", 11: "vl64", 12: "vl128",
           13: "vl256", 29: "mul4", 30: "mul3", 31: "all"}
_SV_LD1 = {0: ("ld1b", "b", 0), 1: ("ld1b", "h", 0), 2: ("ld1b", "s", 0), 3: ("ld1b", "d", 0), 4: ("ld1sw", "d", 2), 5: ("ld1h", "h", 1), 6: ("ld1h", "s", 1),
           7: ("ld1h", "d", 1), 8: ("ld1sh", "d", 1), 9: ("ld1sh", "s", 1), 10: ("ld1w", "s", 2), 11: ("ld1w", "d", 2), 12: ("ld1sb", "d", 0),
           13: ("ld1sb", "s", 0), 14: ("ld1sb", "h", 0), 15: ("ld1d", "d", 3)}
_SV_PBIN = {0: "add", 1: "sub", 3: "subr", 8: "smax", 9: "umax", 10: "smin", 11: "umin", 12: "sabd", 13: "uabd", 16: "mul", 18: "smulh", 19: "umulh",
            20: "sdiv", 21: "udiv", 22: "sdivr", 23: "udivr", 24: "orr", 25: "eor", 26: "and", 27: "bic"}
_SV_RED = {0: "saddv", 1: "uaddv", 8: "smaxv", 9: "umaxv", 10: "sminv", 11: "uminv", 24: "orv", 25: "eorv", 26: "andv"}
_SV_FBIN = {0: "fadd", 1: "fsub", 2: "fmul", 3: "fsubr", 4: "fmaxnm", 5: "fminnm", 6: "fmax", 7: "fmin", 8: "fabd", 9: "fscale", 10: "fmulx", 12: "fdivr", 13: "fdiv"}
_SV_FUN = {0: "frintn", 1: "frintp", 2: "frintm", 3: "frintz", 4: "frinta", 6: "frintx", 7: "frinti", 12: "frecpx", 13: "fsqrt"}
_SV_FCVT = {(2, 8): ("fcvt", "h", "s"), (3, 8): ("fcvt", "h", "d"), (2, 9): ("fcvt", "s", "h"), (3, 9): ("fcvt", "d", "h"), (0, 10): ("fcvtx", "s", "d"),
            (2, 10): ("bfcvt", "h", "s"), (3, 10): ("fcvt", "s", "d"), (3, 11): ("fcvt", "d", "s"), (3, 16): ("scvtf", "d", "s"), (3, 17): ("ucvtf", "d", "s"),
            (1, 18): ("scvtf", "h", "h"), (1, 19): ("ucvtf", "h", "h"), (1, 20): ("scvtf", "h", "s"), (2, 20): ("scvtf", "s", "s"), (3, 20): ("scvtf", "s", "d"),
            (1, 21): ("ucvtf", "h", "s"), (2, 21): ("ucvtf", "s", "s"), (3, 21): ("ucvtf", "s", "d"), (1, 22): ("scvtf", "h", "d"), (3, 22): ("scvtf", "d", "d"),
            (1, 23): ("ucvtf", "h", "d"), (3, 23): ("ucvtf", "d", "d"), (3, 24): ("fcvtzs", "s", "d"), (3, 25): ("fcvtzu", "s", "d"), (1, 26): ("fcvtzs", "h", "h"),
            (1, 27): ("fcvtzu", "h", "h"), (1, 28): ("fcvtzs", "s", "h"), (2, 28): ("fcvtzs", "s", "s"), (3, 28): ("fcvtzs", "d", "s"), (1, 29): ("fcvtzu", "s", "h"),
            (2, 29): ("fcvtzu", "s", "s"), (3, 29): ("fcvtzu", "d", "s"), (1, 30): ("fcvtzs", "d", "h"), (3, 30): ("fcvtzs", "d", "d"), (1, 31): ("fcvtzu", "d", "h"),
            (3, 31): ("fcvtzu", "d", "d"), (0, 26): ("flogb", "h", "h"), (0, 28): ("flogb", "s", "s"), (0, 30): ("flogb", "d", "d")}
_SV_FRED = {0: "faddv", 4: "fmaxnmv", 5: "fminnmv", 6: "fmaxv", 7: "fminv"}
_SV_PLOG = {(0, 0, 0, 0): "and", (0, 0, 0, 1): "bic", (0, 0, 1, 0): "eor", (0, 0, 1, 1): "sel", (0, 1, 0, 0): "ands", (0, 1, 0, 1): "bics", (0, 1, 1, 0): "eors",
            (1, 0, 0, 0): "orr", (1, 0, 0, 1): "orn", (1, 0, 1, 0): "nor", (1, 0, 1, 1): "nand", (1, 1, 0, 0): "orrs", (1, 1, 0, 1): "orns", (1, 1, 1, 0): "nors",
            (1, 1, 1, 1): "nands"}


def _sv_z(n: int, s: str | None = None) -> str:
    return "z%d" % n if s is None else "z%d.%s" % (n, s)


def _sv_p(n: int, s: str | None = None) -> str:
    return "p%d" % n if s is None else "p%d.%s" % (n, s)


def _sv_zlist(n: int, cnt: int, s: str) -> str:
    return "{" + ", ".join(_sv_z((n + i) & 31, s) for i in range(cnt)) + "}"


def _sv_x(n: int, sp: bool = False, w: bool = False) -> str:
    if n == 31:
        return ("wsp" if w else "sp") if sp else ("wzr" if w else "xzr")
    return ("w%d" if w else "x%d") % n


def _sv_sx(v: int, bits: int) -> int:
    return v - (1 << bits) if (v >> (bits - 1)) & 1 else v


def _sv_pat(n: int, mul: int = 1) -> str:
    """Pola: 'all' dan mul 1 tidak dicetak; mul != 1 memaksa pola ikut dicetak."""
    p = _SV_PAT.get(n, "#%d" % n)
    if mul != 1:
        return ", %s, mul #%d" % (p, mul)
    return "" if n == 31 else ", " + p


def _sv_mem_imm(rn: int, imm: int) -> str:
    return "[%s]" % _sv_x(rn, True) if imm == 0 else "[%s, #%d, mul vl]" % (_sv_x(rn, True), imm)


def _sv_mem_reg(rn: int, rm: int, sh: int) -> str:
    return "[%s, %s]" % (_sv_x(rn, True), _sv_x(rm)) if sh == 0 else "[%s, %s, lsl #%d]" % (_sv_x(rn, True), _sv_x(rm), sh)


def _sv_immsh(imm8: int, sh: int, signed: bool) -> str:
    v = _sv_sx(imm8, 8) if signed else imm8
    return "#%d" % v if not sh else "#%d, lsl #8" % v


def _a64_sve(w: int):
    """Satu kata di ruang SVE -> (mnemonik, operand, None) atau None bila belum didukung (pemanggil mengembalikan .word)."""
    top = w >> 24
    rd, rn, rm = w & 31, (w >> 5) & 31, (w >> 16) & 31
    sz = (w >> 22) & 3
    S = _SV_SZ
    if top == 0x04:
        if (w & 0xFF20E000) == 0x04200000:                                      # add / sub / sqadd / uqadd / sqsub / uqsub (tak berpredikat)
            nm = {0: "add", 1: "sub", 4: "sqadd", 5: "uqadd", 6: "sqsub", 7: "uqsub"}.get((w >> 10) & 7)
            if nm:
                return nm, "%s, %s, %s" % (_sv_z(rd, S[sz]), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
            return None
        if (w & 0xFF20FC00) == 0x04203000:                                      # and / orr / eor / bic (tak berpredikat, selalu .d)
            nm = ("and", "orr", "eor", "bic")[sz]
            if nm == "orr" and rn == rm:
                return "mov", "%s, %s" % (_sv_z(rd, "d"), _sv_z(rn, "d")), None
            return nm, "%s, %s, %s" % (_sv_z(rd, "d"), _sv_z(rn, "d"), _sv_z(rm, "d")), None
        if (w & 0xFF20E000) == 0x04000000:                                      # aritmetika biner berpredikat
            opc = (w >> 16) & 31
            nm = _SV_PBIN.get(opc)
            if not nm or (opc in (20, 21, 22, 23) and sz < 2):
                return None
            return nm, "%s, %s/m, %s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rd, S[sz]), _sv_z(rn, S[sz])), None
        if (w & 0xFF20C000) == 0x04004000:                                      # mla / mls (Zda, Pg/m, Zn, Zm)
            return ("mls" if (w >> 13) & 1 else "mla"), "%s, %s/m, %s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
        if (w & 0xFF20C000) == 0x0400C000:                                      # mad / msb (Zdn, Pg/m, Zm, Za)
            return ("msb" if (w >> 13) & 1 else "mad"), "%s, %s/m, %s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rm, S[sz]), _sv_z(rn, S[sz])), None
        if (w & 0xFF20E000) == 0x04002000:                                      # reduksi berpredikat
            opc = (w >> 16) & 31
            nm = _SV_RED.get(opc)
            if not nm or (opc == 0 and sz == 3):
                return None
            dst = "d%d" % rd if opc in (0, 1) else "%s%d" % (S[sz], rd)
            return nm, "%s, %s, %s" % (dst, _sv_p((w >> 10) & 7), _sv_z(rn, S[sz])), None
        if (w & 0xFF20E000) == 0x0400A000:                                      # unary berpredikat (sxt* / uxt* / abs / neg / cls / clz / cnt / cnot / fabs / fneg / not)
            opc = (w >> 16) & 31
            nm = {16: "sxtb", 17: "uxtb", 18: "sxth", 19: "uxth", 20: "sxtw", 21: "uxtw", 22: "abs", 23: "neg", 24: "cls", 25: "clz", 26: "cnt", 27: "cnot",
                  28: "fabs", 29: "fneg", 30: "not"}.get(opc)
            lo = {16: 1, 17: 1, 18: 2, 19: 2, 20: 3, 21: 3, 28: 1, 29: 1}.get(opc, 0)
            if not nm or sz < lo:
                return None
            return nm, "%s, %s/m, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz])), None
        if (w & 0xFF38E000) == 0x04008000:                                      # asr / lsr / lsl / asrd imm berpredikat
            nm = {0: "asr", 1: "lsr", 3: "lsl", 4: "asrd"}.get((w >> 16) & 7)
            tsz = (((w >> 22) & 3) << 2) | ((w >> 8) & 3)
            if not nm or tsz == 0:
                return None
            sh = tsz.bit_length() - 1
            v = (tsz << 3) | ((w >> 5) & 7)
            amt = v - (8 << sh) if nm == "lsl" else 2 * (8 << sh) - v
            return nm, "%s, %s/m, %s, #%d" % (_sv_z(rd, S[sh]), _sv_p((w >> 10) & 7), _sv_z(rd, S[sh]), amt), None
        if (w & 0xFF20F000) == 0x04204000:                                      # index
            ii = (w >> 10) & 3
            w64 = sz == 3
            a = _sv_x(rn, False, not w64) if ii & 1 else "#%d" % _sv_sx(rn, 5)
            b = _sv_x(rm, False, not w64) if ii & 2 else "#%d" % _sv_sx(rm, 5)
            return "index", "%s, %s, %s" % (_sv_z(rd, S[sz]), a, b), None
        if (w & 0xFFFFF800) == 0x04BF5000:                                      # rdvl
            return "rdvl", "%s, #%d" % (_sv_x(rd), _sv_sx((w >> 5) & 63, 6)), None
        if (w & 0xFFA0F800) == 0x04205000:                                      # addvl / addpl
            return ("addpl" if (w >> 22) & 1 else "addvl"), "%s, %s, #%d" % (_sv_x(rd, True), _sv_x(rm, True), _sv_sx((w >> 5) & 63, 6)), None
        if (w & 0xFF30FC00) == 0x0420E000:                                      # cntb / cnth / cntw / cntd
            return "cnt" + "bhwd"[sz], _sv_x(rd) + _sv_pat((w >> 5) & 31, ((w >> 16) & 15) + 1), None
        if (w & 0xFF30F800) == 0x0430E000:                                      # incb .. decd (skalar)
            return ("dec" if (w >> 10) & 1 else "inc") + "bhwd"[sz], _sv_x(rd) + _sv_pat((w >> 5) & 31, ((w >> 16) & 15) + 1), None
        if (w & 0xFF20F000) == 0x04209000:                                      # asr / lsr / lsl imm (tak berpredikat)
            op = (w >> 10) & 3
            tsz = (((w >> 22) & 3) << 2) | ((w >> 19) & 3)
            if op == 2 or tsz == 0:
                return None
            sh = tsz.bit_length() - 1
            esize = 8 << sh
            v = (tsz << 3) | ((w >> 16) & 7)
            amt = v - esize if op == 3 else 2 * esize - v
            return ("asr", "lsr", None, "lsl")[op], "%s, %s, #%d" % (_sv_z(rd, S[sh]), _sv_z(rn, S[sh]), amt), None
        return None
    if top == 0x05:
        if (w & 0xFF308000) == 0x05100000:                                      # v99.72: cpy imm (mov z, Pg/m|z, #imm8 [, lsl #8])
            sh = (w >> 13) & 1
            if sz == 0 and sh:
                return None
            return "mov", "%s, %s/%s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 16) & 15), "m" if (w >> 14) & 1 else "z", _sv_immsh((w >> 5) & 255, sh, True)), None
        if (w & 0xFF30E000) == 0x0510C000 and sz:                               # v99.72: fcpy = fmov z, Pg/m, #fpimm
            return "fmov", "%s, %s/m, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 16) & 15), _neon_fpimm((w >> 5) & 255)), None
        if (w & 0xFF3FFC00) == 0x05203800:                                      # dup (reg umum) = mov z, w/x
            return "mov", "%s, %s" % (_sv_z(rd, S[sz]), _sv_x(rn, True, sz != 3)), None
        if (w & 0xFF20FC00) == 0x05202000:                                      # dup (terindeks)
            tsz = (w >> 16) & 31
            if tsz == 0:
                return None
            i = (tsz & -tsz).bit_length() - 1
            idx = ((((w >> 22) & 3) << 5) | tsz) >> (i + 1)
            t = ("b", "h", "s", "d", "q")[i]
            if idx == 0:
                return "mov", "%s, %s%d" % (_sv_z(rd, t), t, rn), None
            return "mov", "%s, %s[%d]" % (_sv_z(rd, t), _sv_z(rn, t), idx), None
        if (w & 0xFF20C000) == 0x0520C000:                                      # sel (vektor); Zm == Zd -> mov merging
            pg = (w >> 10) & 15
            if rm == rd:
                return "mov", "%s, %s/m, %s" % (_sv_z(rd, S[sz]), _sv_p(pg), _sv_z(rn, S[sz])), None
            return "sel", "%s, %s, %s, %s" % (_sv_z(rd, S[sz]), _sv_p(pg), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
        if (w & 0xFF20E000) == 0x05206000:                                      # zip / uzp / trn (vektor)
            nm = ("zip1", "zip2", "uzp1", "uzp2", "trn1", "trn2", None, None)[(w >> 10) & 7]
            if nm:
                return nm, "%s, %s, %s" % (_sv_z(rd, S[sz]), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
        return None
    if top == 0x24:
        if (w & 0xFF200000) == 0x24000000:                                      # cmp<cc> vektor (non-wide)
            pr = {0: ("cmphs", "cmphi"), 4: ("cmpge", "cmpgt"), 5: ("cmpeq", "cmpne")}.get((w >> 13) & 7)
            if pr:
                return pr[(w >> 4) & 1], "%s, %s/z, %s, %s" % (_sv_p(w & 15, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
            pr = {1: ("cmpeq", "cmpne"), 2: ("cmpge", "cmpgt"), 3: ("cmplt", "cmple"), 6: ("cmphs", "cmphi"), 7: ("cmplo", "cmpls")}.get((w >> 13) & 7)
            if pr and sz < 3:                                                   # v99.72: elemen lebar (Zm selalu .d)
                return pr[(w >> 4) & 1], "%s, %s/z, %s, %s" % (_sv_p(w & 15, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_z(rm, "d")), None
            return None
        if (w & 0xFF200000) == 0x24200000:                                      # v99.72: cmphs / cmphi / cmplo / cmpls imm tak bertanda (imm7 = [20:14])
            nm = (("cmphs", "cmphi"), ("cmplo", "cmpls"))[(w >> 13) & 1][(w >> 4) & 1]
            return nm, "%s, %s/z, %s, #%d" % (_sv_p(w & 15, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), (w >> 14) & 127), None
        return None
    if top == 0x25:
        if (w & 0xFF3FE000) == 0x2539C000 and sz:                               # v99.72: fdup = fmov z, #fpimm
            return "fmov", "%s, %s" % (_sv_z(rd, S[sz]), _neon_fpimm((w >> 5) & 255)), None
        if (w & 0xFF3EFC10) == 0x2518E000:                                      # ptrue / ptrues
            return ("ptrues" if (w >> 16) & 1 else "ptrue"), _sv_p(w & 15, S[sz]) + _sv_pat((w >> 5) & 31), None
        if (w & 0xFFFFFFF0) == 0x2518E400:                                      # pfalse
            return "pfalse", _sv_p(w & 15, "b"), None
        if (w & 0xFFFFC21F) == 0x2550C000:                                      # ptest
            return "ptest", "%s, %s" % (_sv_p((w >> 10) & 15), _sv_p((w >> 5) & 15, "b")), None
        if (w & 0xFF20E000) == 0x25200000:                                      # while<cc>
            u, lt, eq = (w >> 11) & 1, (w >> 10) & 1, (w >> 4) & 1
            nm = {(0, 1, 0): "whilelt", (0, 1, 1): "whilele", (1, 1, 0): "whilelo", (1, 1, 1): "whilels",
                  (0, 0, 0): "whilege", (0, 0, 1): "whilegt", (1, 0, 0): "whilehs", (1, 0, 1): "whilehi"}[(u, lt, eq)]
            wide = (w >> 12) & 1
            return nm, "%s, %s, %s" % (_sv_p(w & 15, S[sz]), _sv_x(rn, False, not wide), _sv_x(rm, False, not wide)), None
        if (w & 0xFF3FC200) == 0x25208000:                                      # cntp
            return "cntp", "%s, %s, %s" % (_sv_x(rd), _sv_p((w >> 10) & 15), _sv_p((w >> 5) & 15, S[sz])), None
        if (w & 0xFF3FC000) == 0x2538C000:                                      # dup imm = mov z, #imm
            sh = (w >> 13) & 1
            if sz == 0 and sh:
                return None
            return "mov", "%s, %s" % (_sv_z(rd, S[sz]), _sv_immsh((w >> 5) & 255, sh, True)), None
        if (w & 0xFF38E000) == 0x2528C000 or (w & 0xFF38E000) == 0x2530C000:    # smax / umax / smin / umin / mul (imm)
            opc = (w >> 16) & 7
            if (w >> 19) & 1:                                                   # [21:19] = 101: min / max
                if opc > 3:
                    return None
                nm = ("smax", "umax", "smin", "umin")[opc]; v = (w >> 5) & 255 if opc & 1 else _sv_sx((w >> 5) & 255, 8)
            else:                                                               # [21:19] = 110: mul
                if opc:
                    return None
                nm = "mul"; v = _sv_sx((w >> 5) & 255, 8)
            return nm, "%s, %s, #%d" % (_sv_z(rd, S[sz]), _sv_z(rd, S[sz]), v), None
        if (w & 0xFF38C000) == 0x2520C000:                                      # add / sub / subr / sqadd / uqadd / sqsub / uqsub (imm)
            nm = {0: "add", 1: "sub", 3: "subr", 4: "sqadd", 5: "uqadd", 6: "sqsub", 7: "uqsub"}.get((w >> 16) & 7)
            sh = (w >> 13) & 1
            if not nm or (sz == 0 and sh):
                return None
            return nm, "%s, %s, %s" % (_sv_z(rd, S[sz]), _sv_z(rd, S[sz]), _sv_immsh((w >> 5) & 255, sh, False)), None
        if (w & 0xFF30C000) == 0x25004000:                                      # logika predikat
            op, s_, o2, o3 = (w >> 23) & 1, (w >> 22) & 1, (w >> 9) & 1, (w >> 4) & 1
            nm = _SV_PLOG.get((op, s_, o2, o3))
            if not nm:
                return None
            pd, pg, pn, pm = w & 15, (w >> 10) & 15, (w >> 5) & 15, (w >> 16) & 15
            if nm == "sel":
                if pm == pd:
                    return "mov", "%s, %s/m, %s" % (_sv_p(pd, "b"), _sv_p(pg), _sv_p(pn, "b")), None
                return "sel", "%s, %s, %s, %s" % (_sv_p(pd, "b"), _sv_p(pg), _sv_p(pn, "b"), _sv_p(pm, "b")), None
            if nm in ("and", "ands") and pn == pm:
                return ("movs" if s_ else "mov"), "%s, %s/z, %s" % (_sv_p(pd, "b"), _sv_p(pg), _sv_p(pn, "b")), None
            if nm in ("orr", "orrs") and pg == pn == pm:
                return ("movs" if s_ else "mov"), "%s, %s" % (_sv_p(pd, "b"), _sv_p(pn, "b")), None
            if nm in ("eor", "eors") and pm == pg:
                return ("nots" if s_ else "not"), "%s, %s/z, %s" % (_sv_p(pd, "b"), _sv_p(pg), _sv_p(pn, "b")), None
            return nm, "%s, %s/z, %s, %s" % (_sv_p(pd, "b"), _sv_p(pg), _sv_p(pn, "b"), _sv_p(pm, "b")), None
        if (w & 0xFF200000) == 0x25000000:                                      # cmp<cc> imm bertanda
            pr = {0: ("cmpge", "cmpgt"), 1: ("cmplt", "cmple"), 4: ("cmpeq", "cmpne")}.get((w >> 13) & 7)
            if pr:
                return pr[(w >> 4) & 1], "%s, %s/z, %s, #%d" % (_sv_p(w & 15, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_sx(rm, 5)), None
        return None
    if top == 0x65:
        if (w & 0xFF20E000) == 0x65000000:                                      # FP tak berpredikat
            nm = {0: "fadd", 1: "fsub", 2: "fmul", 3: "ftsmul", 6: "frecps", 7: "frsqrts"}.get((w >> 10) & 7)
            if nm and sz:
                return nm, "%s, %s, %s" % (_sv_z(rd, S[sz]), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
            return None
        if (w & 0xFF30E000) == 0x65008000:                                      # FP biner berpredikat
            nm = _SV_FBIN.get((w >> 16) & 15)
            if nm and sz:
                return nm, "%s, %s/m, %s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rd, S[sz]), _sv_z(rn, S[sz])), None
            return None
        if (w & 0xFF200000) == 0x65000000 and sz and (w >> 13) & 7 in (2, 3, 6, 7):   # fcm<cc> / facge / facgt / fcmuo (vektor)
            op, b4 = (w >> 13) & 7, (w >> 4) & 1
            nm = {2: ("fcmge", "fcmgt"), 3: ("fcmeq", "fcmne"), 6: ("fcmuo", "facge"), 7: (None, "facgt")}[op][b4]      # v99.72: facge = [15:13] 110 + [4] 1 (sebelumnya salah 111 + 0)
            if nm:
                return nm, "%s, %s/z, %s, %s" % (_sv_p(w & 15, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
            return None
        if (w & 0xFF38E000) == 0x65102000 and sz:                               # v99.72: fcm<cc> vektor lawan #0.0
            nm = {(0, 0): "fcmge", (0, 1): "fcmgt", (1, 0): "fcmlt", (1, 1): "fcmle", (2, 0): "fcmeq", (3, 0): "fcmne"}.get(((w >> 16) & 7, (w >> 4) & 1))
            if nm:
                return nm, "%s, %s/z, %s, #0.0" % (_sv_p(w & 15, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz])), None
            return None
        if (w & 0xFF20E000) == 0x6500A000:                                      # v99.72: frint* / frecpx / fsqrt / fcvt / scvtf / ucvtf / fcvtzs / fcvtzu (+ bfcvt / fcvtx / flogb)
            opc = (w >> 16) & 31
            nm = _SV_FUN.get(opc)
            if nm and sz:
                return nm, "%s, %s/m, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz])), None
            cv = _SV_FCVT.get((sz, opc))
            if cv:
                return cv[0], "%s, %s/m, %s" % (_sv_z(rd, cv[1]), _sv_p((w >> 10) & 7), _sv_z(rn, cv[2])), None
            return None
        if (w & 0xFF38E000) == 0x65002000:                                      # faddv / fmaxv ...
            nm = _SV_FRED.get((w >> 16) & 7)
            if nm and sz:
                return nm, "%s%d, %s, %s" % (S[sz], rd, _sv_p((w >> 10) & 7), _sv_z(rn, S[sz])), None
            return None
        if (w & 0xFF200000) == 0x65200000 and sz:                               # fmla / fmls / fnmla / fnmls
            nm = ("fmla", "fmls", "fnmla", "fnmls")[(w >> 13) & 3] if not ((w >> 15) & 1) else None
            if nm:
                return nm, "%s, %s/m, %s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
            nm = ("fmad", "fmsb", "fnmad", "fnmsb")[(w >> 13) & 3]                  # [15] = 1: Zdn, Pg/m, Zm (=Rn), Za (=Rm)
            return nm, "%s, %s/m, %s, %s" % (_sv_z(rd, S[sz]), _sv_p((w >> 10) & 7), _sv_z(rn, S[sz]), _sv_z(rm, S[sz])), None
        return None
    if top in (0x84, 0x85) and (w & 0xFE408000) == 0x84408000:                  # ld1r* (broadcast); dtype = [24:23]:[14:13], imm6 x ukuran memori
        nm, es, sh = _SV_LD1[(((w >> 23) & 3) << 2) | ((w >> 13) & 3)]
        off = ((w >> 16) & 63) << sh
        return "ld1r" + nm[3:], "{%s}, %s/z, %s" % (_sv_z(rd, es), _sv_p((w >> 10) & 7), "[%s]" % _sv_x(rn, True) if off == 0 else "[%s, #%d]" % (_sv_x(rn, True), off)), None
    if top == 0x85:
        if (w & 0xFFC0E000) == 0x85804000:                                      # ldr z
            return "ldr", "%s, %s" % (_sv_z(rd), _sv_mem_imm(rn, _sv_sx((((w >> 16) & 63) << 3) | ((w >> 10) & 7), 9))), None
        if (w & 0xFFC0E010) == 0x85800000:                                      # ldr p
            return "ldr", "%s, %s" % (_sv_p(rd), _sv_mem_imm(rn, _sv_sx((((w >> 16) & 63) << 3) | ((w >> 10) & 7), 9))), None
        return None
    if top in (0xA4, 0xA5):
        dt = (w >> 21) & 15
        nm, es, sh = _SV_LD1[dt]
        pg = (w >> 10) & 7
        nreg = ((w >> 21) & 3) + 1
        if (w & 0xFE10E000) == 0xA410A000:                                      # ldnf1 (scalar + imm)
            return nm.replace("ld1", "ldnf1", 1), "{%s}, %s/z, %s" % (_sv_z(rd, es), _sv_p(pg), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4))), None
        if (w & 0xFE00E000) == 0xA4006000:                                      # ldff1 (scalar + scalar); Rm = 31 -> tanpa offset
            m = "[%s]" % _sv_x(rn, True) if rm == 31 else _sv_mem_reg(rn, rm, sh)
            return nm.replace("ld1", "ldff1", 1), "{%s}, %s/z, %s" % (_sv_z(rd, es), _sv_p(pg), m), None
        if (w & 0xFE10E000) == 0xA400E000 and nreg > 1:                         # ld2 / ld3 / ld4 (scalar + imm, imm = imm4 * nreg)
            sh2 = (w >> 23) & 3
            return "ld%d%s" % (nreg, "bhwd"[sh2]), "%s, %s/z, %s" % (_sv_zlist(rd, nreg, S[sh2]), _sv_p(pg), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4) * nreg)), None
        if (w & 0xFE00E000) == 0xA400C000 and nreg > 1 and rm != 31:           # ld2 / ld3 / ld4 (scalar + scalar)
            sh2 = (w >> 23) & 3
            return "ld%d%s" % (nreg, "bhwd"[sh2]), "%s, %s/z, %s" % (_sv_zlist(rd, nreg, S[sh2]), _sv_p(pg), _sv_mem_reg(rn, rm, sh2)), None
        if (w & 0xFE70E000) == 0xA400E000:                                      # ldnt1 (scalar + imm)
            m2 = (w >> 23) & 3
            return "ldnt1" + "bhwd"[m2], "{%s}, %s/z, %s" % (_sv_z(rd, S[m2]), _sv_p(pg), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4))), None
        if (w & 0xFE60E000) == 0xA400C000 and rm != 31:                         # ldnt1 (scalar + scalar)
            m2 = (w >> 23) & 3
            return "ldnt1" + "bhwd"[m2], "{%s}, %s/z, %s" % (_sv_z(rd, S[m2]), _sv_p(pg), _sv_mem_reg(rn, rm, m2)), None
        if (w & 0xFE10E000) == 0xA400A000:                                      # ld1 scalar + imm
            return nm, "{%s}, %s/z, %s" % (_sv_z(rd, es), _sv_p(pg), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4))), None
        if (w & 0xFE00E000) == 0xA4004000 and rm != 31:                         # ld1 scalar + scalar
            return nm, "{%s}, %s/z, %s" % (_sv_z(rd, es), _sv_p(pg), _sv_mem_reg(rn, rm, sh)), None
        return None
    if top in (0xE4, 0xE5):
        if (w & 0xFFC0E000) == 0xE5804000:                                      # str z
            return "str", "%s, %s" % (_sv_z(rd), _sv_mem_imm(rn, _sv_sx((((w >> 16) & 63) << 3) | ((w >> 10) & 7), 9))), None
        if (w & 0xFFC0E010) == 0xE5800000:                                      # str p
            return "str", "%s, %s" % (_sv_p(rd), _sv_mem_imm(rn, _sv_sx((((w >> 16) & 63) << 3) | ((w >> 10) & 7), 9))), None
        msz, size = (w >> 23) & 3, (w >> 21) & 3
        if (w & 0xFE70E000) == 0xE410E000:                                      # stnt1 (scalar + imm)
            return "stnt1" + "bhwd"[msz], "{%s}, %s, %s" % (_sv_z(rd, S[msz]), _sv_p((w >> 10) & 7), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4))), None
        if (w & 0xFE60E000) == 0xE4006000 and rm != 31:                         # stnt1 (scalar + scalar)
            return "stnt1" + "bhwd"[msz], "{%s}, %s, %s" % (_sv_z(rd, S[msz]), _sv_p((w >> 10) & 7), _sv_mem_reg(rn, rm, msz)), None
        if size and (w & 0xFE10E000) == 0xE410E000:                             # st2 / st3 / st4 (scalar + imm, imm = imm4 * nreg)
            return "st%d%s" % (size + 1, "bhwd"[msz]), "%s, %s, %s" % (_sv_zlist(rd, size + 1, S[msz]), _sv_p((w >> 10) & 7), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4) * (size + 1))), None
        if size and (w & 0xFE00E000) == 0xE4006000 and rm != 31:                # st2 / st3 / st4 (scalar + scalar)
            return "st%d%s" % (size + 1, "bhwd"[msz]), "%s, %s, %s" % (_sv_zlist(rd, size + 1, S[msz]), _sv_p((w >> 10) & 7), _sv_mem_reg(rn, rm, msz)), None
        if size >= msz:
            pg = (w >> 10) & 7
            if (w & 0xFE10E000) == 0xE400E000:                                  # st1 scalar + imm
                return "st1" + "bhwd"[msz], "{%s}, %s, %s" % (_sv_z(rd, S[size]), _sv_p(pg), _sv_mem_imm(rn, _sv_sx((w >> 16) & 15, 4))), None
            if (w & 0xFE00E000) == 0xE4004000 and rm != 31:                     # st1 scalar + scalar
                return "st1" + "bhwd"[msz], "{%s}, %s, %s" % (_sv_z(rd, S[size]), _sv_p(pg), _sv_mem_reg(rn, rm, msz)), None
        return None
    return None
