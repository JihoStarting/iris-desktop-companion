# Plugin REA: arsip KiriKiri XP3 (visual novel). Eksperimental; diuji dengan arsip sintetis yang dibuat dari pemahaman spesifikasi,
# belum dengan arsip game nyata. Bagian header v2 (offset 0x17) ditulis dari ingatan spesifikasi, bukan dari contoh nyata.
# Kontrak host sama dengan example_plugin.py: detect(d, ext), inspect(d, path), extract(d, path, out, opts), reg(...).
# Format: tanda tangan 11 byte, lalu offset indeks (u64; bila bernilai 0x17 = header v2 dengan offset di 0x20). Indeks (mentah atau zlib) berisi
# potongan "File" -> "info" (flag, ukuran asli, ukuran terkemas, nama UTF-16LE), "segm" (n x 28 byte: flag, offset, ukuran asli, ukuran terkemas),
# dan "adlr" (adler32 isi asli).
#
# KEAMANAN DAN KEJUJURAN: banyak game memakai XP3 terenkripsi (kunci khusus game). Plugin ini TIDAK mendekripsi apa pun. Setiap berkas diverifikasi
# dengan adler32 dari arsip; yang tidak cocok (terenkripsi atau rusak) tidak ditulis, dihitung, dan dilaporkan. Ukuran indeks dan segmen dibatasi
# (bom zlib), dan nama keluaran disaring dari "..", path absolut, huruf drive, dan karakter terlarang.
import re
import struct
import zlib

SIG = b"XP3\r\n \n\x1a\x8b\x67\x01"
MAX_ENTRI = 100_000
MAX_INDEKS = 128 * 1024 * 1024   # batas ukuran indeks setelah dekompresi
MAX_BYTE_ENTRI = 1 << 30         # batas ukuran satu berkas keluaran
MAX_SEGMEN = 4096                # batas segmen per berkas

# True  : struktur arsip rusak -> tidak ada berkas yang ditulis. False : tulis dulu yang utuh, lalu laporkan galat.
# Catatan: kegagalan adler32 (terenkripsi / rusak isinya) baru ketahuan saat dekompresi, jadi berkas lain tetap ditulis dan galat dilaporkan
# di akhir (host mencatat "partial") pada kedua mode.
STRICT = True

_TERLARANG = re.compile(r'[\x00-\x1f\x7f<>:"|?*]')
_RESERVED = {"con", "prn", "aux", "nul", *("com%d" % i for i in range(1, 10)), *("lpt%d" % i for i in range(1, 10))}


def _nama_aman(nama, cadangan):
    bagian = []
    for b in str(nama).replace("\\", "/").split("/"):
        b = _TERLARANG.sub("_", b).strip().rstrip(". ")[:120]
        if not b or set(b) <= {"."}:
            continue
        if b.split(".")[0].lower() in _RESERVED:
            b = "_" + b
        bagian.append(b)
    hasil = "/".join(bagian)
    if not hasil or len(hasil) > 240:
        ext = hasil.rsplit(".", 1)[-1] if "." in hasil[-8:] else "bin"
        hasil = "entri_%d.%s" % (cadangan, re.sub(r"[^A-Za-z0-9]", "", ext)[:6] or "bin")
    return hasil


def _u(fmt, buf, pos):
    n = struct.calcsize(fmt)
    if pos + n > len(buf):
        raise ValueError("data terpotong di posisi %d" % pos)
    return struct.unpack_from(fmt, buf, pos)[0]


def _offset_indeks(d):
    if len(d) < 19 or bytes(d[:11]) != SIG:
        raise ValueError("bukan XP3")
    off = _u("<Q", d, 11)
    if off == 0x17:   # header v2: minor (u32 @0x13), lalu flag 0x80 (u8 @0x17), ukuran indeks (u64), offset indeks (u64 @0x20)
        if _u("<B", d, 0x17) != 0x80:
            raise ValueError("header XP3 v2 tidak dikenali")
        off = _u("<Q", d, 0x20)
    if not (19 <= off < len(d)):
        raise ValueError("offset indeks %d di luar berkas (%d byte)" % (off, len(d)))
    return off


def _baca_indeks(d, off):
    flag = _u("<B", d, off)
    if flag == 0:
        ukuran = _u("<Q", d, off + 1)
        if ukuran > MAX_INDEKS or off + 9 + ukuran > len(d):
            raise ValueError("indeks mentah terpotong atau melebihi batas")
        return bytes(d[off + 9: off + 9 + ukuran])
    if flag == 1:
        kemas, asli = _u("<Q", d, off + 1), _u("<Q", d, off + 9)
        if asli > MAX_INDEKS or off + 17 + kemas > len(d):
            raise ValueError("indeks zlib terpotong atau melebihi batas")
        do = zlib.decompressobj()
        try:
            hasil = do.decompress(bytes(d[off + 17: off + 17 + kemas]), asli)
        except zlib.error as e:
            raise ValueError("indeks XP3 bukan zlib yang sah: %s" % e) from e
        if not do.eof or len(hasil) != asli:
            raise ValueError("ukuran indeks setelah dekompresi tidak cocok")
        return hasil
    raise ValueError("jenis indeks XP3 0x%02x belum didukung" % flag)


def _potongan(buf):
    """Iterator (tag, isi) untuk rangkaian potongan [tag 4 byte][ukuran u64][isi]."""
    pos = 0
    while pos < len(buf):
        if pos + 12 > len(buf):
            raise ValueError("potongan terpotong")
        tag, ukuran = bytes(buf[pos:pos + 4]), struct.unpack_from("<Q", buf, pos + 4)[0]
        if ukuran > len(buf) - pos - 12:
            raise ValueError("potongan %r melewati akhir indeks" % tag)
        yield tag, buf[pos + 12: pos + 12 + ukuran]
        pos += 12 + ukuran


def _pindai(d):
    """Struktur saja, tanpa menulis dan tanpa dekompresi isi. Mengembalikan (entri, galat, n_terproteksi):
    entri = [{nama, segm:[(flag, offset, asli, kemas)], asli, adler|None}] untuk yang strukturnya utuh."""
    ix = _baca_indeks(d, _offset_indeks(d))
    entri, galat, dipakai, n_galat, terproteksi = [], [], set(), 0, 0
    for i, (tag, isi) in enumerate(t for t in _potongan(ix) if t[0] == b"File"):
        if i >= MAX_ENTRI:
            raise ValueError("jumlah entri melebihi batas %d" % MAX_ENTRI)
        pesan, info, segm, adler = None, None, None, None
        try:
            for t, p in _potongan(isi):
                if t == b"info":
                    flag, asli, kemas, nl = struct.unpack_from("<IQQH", p, 0)
                    if len(p) < 22 + nl * 2:
                        raise ValueError("nama terpotong")
                    info = (flag, asli, bytes(p[22:22 + nl * 2]).decode("utf-16-le", "replace"))
                elif t == b"segm":
                    if len(p) % 28 or not len(p) or len(p) // 28 > MAX_SEGMEN:
                        raise ValueError("ukuran blok segmen tidak masuk akal")
                    segm = [struct.unpack_from("<IQQQ", p, k) for k in range(0, len(p), 28)]
                elif t == b"adlr":
                    adler = struct.unpack_from("<I", p, 0)[0]
            if info is None or segm is None:
                pesan = "tidak punya blok info / segm"
            elif info[1] > MAX_BYTE_ENTRI:
                pesan = "ukuran asli %d melebihi batas" % info[1]
            elif sum(s[2] for s in segm) != info[1]:
                pesan = "jumlah ukuran segmen tidak sama dengan ukuran asli"
            else:
                for flag, o, asli, kemas in segm:
                    if flag & 7 not in (0, 1):
                        pesan = "jenis segmen 0x%x belum didukung" % flag
                    elif flag & 7 == 0 and asli != kemas:
                        pesan = "segmen mentah dengan ukuran berbeda"
                    elif o + kemas > len(d) or o < 19 or kemas > MAX_BYTE_ENTRI:
                        pesan = "segmen melewati akhir berkas (offset %d + %d)" % (o, kemas)
                    if pesan:
                        break
        except (ValueError, struct.error) as e:
            pesan = "entri tak terbaca: %s" % e
        if pesan:
            n_galat += 1
            if len(galat) < 20:
                galat.append("entri %d: %s" % (i, pesan))
            continue
        if info[0] & 0x80000000:
            terproteksi += 1
        aman = _nama_aman(info[2], i)
        k, n = aman.lower(), 1
        while k in dipakai:
            n += 1
            aman = _nama_aman(info[2], i) + "~%d" % n
            k = aman.lower()
        dipakai.add(k)
        entri.append({"nama": aman, "segm": segm, "asli": info[1], "adler": adler})
    if n_galat > len(galat):
        galat.append("... dan %d entri rusak lain" % (n_galat - len(galat)))
    return entri, galat, terproteksi


def _isi(d, e):
    """Gabungkan segmen satu berkas lalu cocokkan dengan adler32. ValueError bila segmen rusak atau adler tidak cocok."""
    bagian = []
    for flag, o, asli, kemas in e["segm"]:
        mentah = bytes(d[o:o + kemas])
        if flag & 7 == 1:
            do = zlib.decompressobj()
            try:
                mentah = do.decompress(mentah, asli)
            except zlib.error as ex:
                raise ValueError("segmen zlib rusak: %s" % ex) from ex
            if not do.eof or len(mentah) != asli:
                raise ValueError("ukuran segmen setelah dekompresi tidak cocok")
        bagian.append(mentah)
    data = b"".join(bagian)
    if e["adler"] is not None and (zlib.adler32(data) & 0xFFFFFFFF) != e["adler"]:
        raise ValueError("adler32 tidak cocok (kemungkinan terenkripsi, plugin ini tidak mendekripsi)")
    return data


def register_formats(reg):
    def detect(d, ext):
        return len(d) >= 19 and bytes(d[:11]) == SIG

    def inspect(d, p):
        try:
            entri, galat, terproteksi = _pindai(d)
        except ValueError as e:
            return {"lines": ["XP3 tidak bisa dibuka: %s" % e], "extract": "tidak bisa"}
        lines = ["KiriKiri XP3: %d entri utuh, total %d byte" % (len(entri), sum(e["asli"] for e in entri))]
        lines += ["  " + e["nama"] for e in entri[:8]]
        if len(entri) > 8:
            lines.append("  ... %d entri lain" % (len(entri) - 8))
        if terproteksi:
            lines.append("peringatan: %d entri bertanda terproteksi; bila terenkripsi, ekstraksi menolaknya (adler32 diperiksa saat ekstraksi)" % terproteksi)
        if galat:
            lines.append("XP3 rusak sebagian: " + "; ".join(galat))
            return {"lines": lines, "extract": "tidak bisa (arsip rusak)" if STRICT else "%d entri utuh" % len(entri)}
        return {"lines": lines, "extract": "semua entri yang lolos adler32"}

    def extract(d, p, out, opts):
        entri, galat, _ = _pindai(d)   # struktur dulu; header / indeks rusak langsung melempar ValueError
        if galat and STRICT:
            raise ValueError("; ".join(galat))
        gagal = []
        for e in entri:
            try:
                data = _isi(d, e)
            except ValueError as ex:
                gagal.append("%s: %s" % (e["nama"][:60], ex))
                continue
            out.write("xp3/" + e["nama"], data, "archive-entry")
        pesan = list(galat)
        if gagal:
            pesan.append("%d berkas tidak ditulis (%s%s)" % (len(gagal), "; ".join(gagal[:5]), "; ..." if len(gagal) > 5 else ""))
        if pesan:
            raise ValueError("; ".join(pesan))   # yang utuh sudah tertulis; galat tetap dilaporkan (host: "partial")

    reg("XP3", "archive", detect, inspect, extract, priority=5, about="KiriKiri XP3 (tanpa dekripsi)")
