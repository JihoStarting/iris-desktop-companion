# by: KangJiho
# Contoh plugin REA: format "DEMO" (header "DEMO" + jumlah entri uint32 LE, lalu per entri: panjang uint32 LE + data).
# Kontrak host (p37_assets_dasar.py): detect(d, ext), inspect(d, path), extract(d, path, out, opts), reg(...).
import struct

MAX_ENTRI = 100_000   # batas wajar; header palsu tidak boleh memaksa perulangan raksasa

# True  : paket rusak -> tidak ada berkas yang ditulis (semua-atau-tidak-sama-sekali).
# False : tulis dulu semua entri yang utuh, baru laporkan galat (host mencatatnya sebagai status "partial").
STRICT = True


def _jumlah_entri(d):
    """Baca jumlah entri dari header, atau lempar ValueError bila header rusak / tidak masuk akal."""
    if len(d) < 8:
        raise ValueError("header DEMO terpotong")
    n = struct.unpack_from("<I", d, 4)[0]
    if n > MAX_ENTRI:
        raise ValueError("jumlah entri %d melebihi batas %d" % (n, MAX_ENTRI))
    # Tiap entri butuh minimal 4 byte untuk panjangnya, jadi header yang menjanjikan lebih dari itu pasti palsu.
    if n * 4 > len(d) - 8:
        raise ValueError("header menyebut %d entri, data hanya cukup untuk maksimal %d" % (n, (len(d) - 8) // 4))
    return n


def _pindai(d):
    """Satu putaran tanpa menulis apa pun. Mengembalikan (n, entri, galat, sisa):
    entri = [(posisi, panjang)] untuk entri yang utuh, galat = pesan atau None, sisa = byte tambahan setelah entri terakhir."""
    n = _jumlah_entri(d)
    entri, pos, galat = [], 8, None
    for i in range(n):
        if pos + 4 > len(d):
            galat = "entri %d: data terpotong sebelum panjangnya" % i
            break
        ln = struct.unpack_from("<I", d, pos)[0]; pos += 4
        if ln > len(d) - pos:   # tanpa ini, entri terpotong diam-diam menghasilkan berkas pendek
            galat = "entri %d: panjang %d melewati akhir data" % (i, ln)
            break
        entri.append((pos, ln)); pos += ln
    sisa = len(d) - pos if galat is None else 0
    return n, entri, galat, sisa


def register_formats(reg):
    def detect(d, ext): return len(d) >= 8 and d[:4] == b"DEMO"

    def inspect(d, p):
        try:
            n, entri, galat, sisa = _pindai(d)
        except ValueError as e:
            return {"lines": ["DEMO paket rusak: %s" % e], "extract": "tidak bisa"}
        lines = ["DEMO paket: %d entri" % n]
        if galat:
            lines.append("DEMO paket rusak: %s (hanya %d dari %d entri utuh)" % (galat, len(entri), n))
            return {"lines": lines, "extract": "tidak bisa (paket rusak)" if STRICT else "%d entri utuh" % len(entri)}
        if sisa:
            lines.append("peringatan: %d byte sisa setelah entri terakhir (diabaikan)" % sisa)
        return {"lines": lines, "extract": "semua entri"}

    def extract(d, p, out, opts):
        n, entri, galat, sisa = _pindai(d)   # validasi dulu; header rusak langsung melempar ValueError
        if galat and STRICT:
            raise ValueError(galat)
        for i, (pos, ln) in enumerate(entri):
            # Nama keluaran dibuat dari indeks, bukan dari data paket, jadi aman dari "../" dan path absolut.
            # Plugin yang memakai nama dari data paket WAJIB menyaring ".." dan path absolut dulu.
            out.write("demo/%d.bin" % i, bytes(d[pos:pos + ln]), "archive-entry")
        if galat:
            raise ValueError(galat)   # mode tidak-strict: entri utuh sudah tertulis, galat tetap dilaporkan

    reg("DEMO", "archive", detect, inspect, extract, priority=5, about="contoh plugin")
