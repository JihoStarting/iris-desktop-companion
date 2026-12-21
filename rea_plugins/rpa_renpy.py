# Plugin REA: arsip Ren'Py RPA (RPA-2.0 dan RPA-3.0). Eksperimental; diuji dengan arsip sintetis, belum dengan arsip game nyata.
# Kontrak host sama dengan example_plugin.py: detect(d, ext), inspect(d, path), extract(d, path, out, opts), reg(...).
# Format: baris header "RPA-3.0 <offset indeks hex> <kunci hex>\n"; di offset itu ada indeks (zlib -> pickle) berisi
# {nama: [(offset, panjang, awalan)]}. Pada RPA-3.0 offset dan panjang di-XOR dengan kunci; RPA-2.0 tanpa kunci.
# RPA-3.2 dan lainnya dilaporkan "belum didukung", tidak ditebak.
#
# KEAMANAN: indeks adalah pickle dari berkas tak tepercaya. pickle biasa bisa menjalankan kode, jadi di sini dipakai Unpickler yang
# menolak SEMUA objek global kecuali dua yang dipakai Python 3 untuk menulis bytes (builtins.bytes dan _codecs.encode), dan keduanya
# diganti pembungkus yang hanya menerima bentuk sahnya. Indeks RPA yang sah hanya berisi dict, list, tuple, str, bytes, dan int.
# Ukuran indeks setelah dekompresi dibatasi, nama keluaran disaring dari "..", path absolut, huruf drive, dan karakter terlarang.
import io
import pickle
import re
import zlib

MAX_ENTRI = 100_000            # batas jumlah entri; indeks palsu tidak boleh memaksa perulangan raksasa
MAX_INDEKS = 64 * 1024 * 1024  # batas ukuran indeks setelah dekompresi (bom zlib)
MAX_BYTE_ENTRI = 1 << 30       # batas ukuran satu entri
MAX_AWALAN = 4096

# True  : ada entri rusak -> tidak ada berkas yang ditulis (semua-atau-tidak-sama-sekali).
# False : tulis dulu semua entri yang utuh, baru laporkan galat (host mencatatnya sebagai "partial").
STRICT = True

_HDR = re.compile(rb"^RPA-(\d\.\d) ([0-9a-fA-F]{1,16})((?: [0-9a-fA-F]{1,16})*)$")
_TERLARANG = re.compile(r'[\x00-\x1f\x7f<>:"|?*]')
_RESERVED = {"con", "prn", "aux", "nul", *("com%d" % i for i in range(1, 10)), *("lpt%d" % i for i in range(1, 10))}


MAX_NAMA = 65536   # batas panjang teks yang boleh dikodekan lewat pembungkus _codecs.encode


def _bytes_aman(*a):
    """Pengganti builtins.bytes untuk pickle: hanya bytes() kosong. bytes(<int besar>) akan mengalokasikan memori sebanyak itu."""
    if a:
        raise pickle.UnpicklingError("bytes(...) dengan argumen ditolak")
    return b""


def _encode_aman(s, enc="utf-8", *sisa):
    """Pengganti _codecs.encode untuk pickle: hanya str -> bytes lewat latin-1 (cara Python 3 menulis bytes di pickle protokol 0 sampai 2).
    Codec lain (zlib_codec, hex, dst.) ditolak karena bisa membengkak atau menjalankan hal yang tidak perlu."""
    if sisa or not isinstance(s, str) or len(s) > MAX_NAMA or enc not in ("latin1", "latin-1"):
        raise pickle.UnpicklingError("_codecs.encode selain str -> latin-1 ditolak")
    return s.encode("latin-1")


# Satu-satunya objek global yang boleh diminta indeks; keduanya diganti pembungkus aman di atas. Python 3 menulis bytes lewat keduanya
# pada protokol 0 sampai 2, jadi arsip Ren'Py 8 yang sah memerlukannya. Python 2 (Ren'Py 7) memakai str biasa, tanpa global.
_BOLEH = {("__builtin__", "bytes"): _bytes_aman, ("builtins", "bytes"): _bytes_aman, ("_codecs", "encode"): _encode_aman}


class _Aman(pickle.Unpickler):
    def find_class(self, modul, nama):
        f = _BOLEH.get((modul, nama))
        if f is None:
            raise pickle.UnpicklingError("indeks memuat objek %s.%s (ditolak)" % (modul, nama))
        return f


def _nama_aman(nama, cadangan):
    """Nama keluaran dari data paket: tanpa '..', tanpa path absolut / huruf drive, tanpa karakter kontrol dan karakter terlarang Windows."""
    if isinstance(nama, (bytes, bytearray)):
        nama = bytes(nama).decode("utf-8", "replace")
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


def _kepala(d):
    """(versi, offset indeks, kunci) atau ValueError."""
    if len(d) < 16 or bytes(d[:4]) != b"RPA-":
        raise ValueError("bukan RPA")
    awal = bytes(d[:256])
    nl = awal.find(b"\n")
    if nl < 0:
        raise ValueError("baris header RPA tidak berakhir")
    m = _HDR.match(awal[:nl].rstrip(b"\r"))
    if not m:
        raise ValueError("baris header RPA tidak dikenali")
    versi, offset, ekstra = m.group(1).decode(), int(m.group(2), 16), m.group(3).split()
    if versi == "2.0":
        if ekstra:
            raise ValueError("header RPA-2.0 tidak seharusnya punya kunci")
        kunci = 0
    elif versi == "3.0":
        if len(ekstra) != 1:
            raise ValueError("header RPA-3.0 harus punya tepat satu kunci")
        kunci = int(ekstra[0], 16)
    else:
        raise ValueError("RPA-%s belum didukung (hanya 2.0 dan 3.0)" % versi)
    if not (nl < offset < len(d)):
        raise ValueError("offset indeks %d di luar berkas (%d byte)" % (offset, len(d)))
    return versi, offset, kunci


def _indeks(d, offset):
    """Dekompresi indeks per blok 1 MiB (d bisa berupa mmap: tanpa memoryview supaya mmap tetap bisa ditutup host), dengan batas ukuran hasil."""
    do, bagian, total, pos = zlib.decompressobj(), [], 0, offset
    try:
        while not do.eof and pos < len(d):
            blok = bytes(d[pos:pos + (1 << 20)])
            pos += len(blok)
            hasil = do.decompress(blok, MAX_INDEKS + 1 - total)
            total += len(hasil)
            if total > MAX_INDEKS:
                raise ValueError("indeks RPA lebih besar dari batas %d byte" % MAX_INDEKS)
            bagian.append(hasil)
    except zlib.error as e:
        raise ValueError("indeks RPA bukan zlib yang sah: %s" % e) from e
    if not do.eof:
        raise ValueError("indeks RPA terpotong")
    mentah = b"".join(bagian)
    try:
        idx = _Aman(io.BytesIO(mentah), encoding="latin-1").load()
    except Exception as e:   # noqa: BLE001 - semua galat unpickle = indeks rusak / ditolak
        raise ValueError("indeks RPA rusak atau ditolak: %s" % e) from e
    if not isinstance(idx, dict):
        raise ValueError("indeks RPA bukan dict")
    if len(idx) > MAX_ENTRI:
        raise ValueError("jumlah entri %d melebihi batas %d" % (len(idx), MAX_ENTRI))
    return idx


def _int(x):
    return isinstance(x, int) and not isinstance(x, bool)


def _pindai(d):
    """Tanpa menulis apa pun. Mengembalikan (versi, entri, galat): entri = [(nama keluaran, offset, panjang, awalan)] untuk yang utuh,
    galat = daftar pesan per entri rusak (maksimal 20 dicatat; sisanya dihitung)."""
    versi, offset, kunci = _kepala(d)
    idx = _indeks(d, offset)
    entri, galat, dipakai, n_galat = [], [], set(), 0
    for i, (nama, segs) in enumerate(idx.items()):
        pesan = None
        try:
            if not isinstance(segs, (list, tuple)) or len(segs) != 1 or not isinstance(segs[0], (list, tuple)) or len(segs[0]) not in (2, 3):
                pesan = "bentuk entri tidak didukung (harus satu segmen)"
            else:
                seg = segs[0]
                o, ln = seg[0], seg[1]
                awalan = seg[2] if len(seg) == 3 else b""
                if isinstance(awalan, str):
                    awalan = awalan.encode("latin-1", "replace")
                if not (_int(o) and _int(ln)) or not isinstance(awalan, (bytes, bytearray)):
                    pesan = "offset / panjang / awalan bukan tipe yang diharapkan"
                else:
                    o, ln = o ^ kunci, ln ^ kunci
                    if o < 0 or ln < 0 or ln > MAX_BYTE_ENTRI or len(awalan) > MAX_AWALAN:
                        pesan = "offset %d / panjang %d tidak masuk akal" % (o, ln)
                    elif o + ln > len(d):
                        pesan = "data melewati akhir berkas (offset %d + panjang %d > %d)" % (o, ln, len(d))
        except Exception as e:   # noqa: BLE001
            pesan = "entri tak terbaca: %s" % e
        if pesan:
            n_galat += 1
            if len(galat) < 20:
                galat.append("entri %d (%s): %s" % (i, _nama_aman(nama, i)[:60], pesan))
            continue
        aman = _nama_aman(nama, i)
        k, n = aman.lower(), 1
        while k in dipakai:   # dua nama berbeda bisa jadi sama setelah disaring
            n += 1
            aman = _nama_aman(nama, i) + "~%d" % n
            k = aman.lower()
        dipakai.add(k)
        entri.append((aman, o, ln, bytes(awalan)))
    if n_galat > len(galat):
        galat.append("... dan %d entri rusak lain" % (n_galat - len(galat)))
    return versi, entri, galat


def register_formats(reg):
    def detect(d, ext):
        return len(d) >= 16 and bytes(d[:4]) == b"RPA-"

    def inspect(d, p):
        try:
            versi, entri, galat = _pindai(d)
        except ValueError as e:
            return {"lines": ["Ren'Py RPA tidak bisa dibuka: %s" % e], "extract": "tidak bisa"}
        total = sum(len(a) + ln for _, _, ln, a in entri)
        lines = ["Ren'Py RPA-%s: %d entri utuh, total %d byte" % (versi, len(entri), total)]
        lines += ["  " + n for n, *_ in entri[:8]]
        if len(entri) > 8:
            lines.append("  ... %d entri lain" % (len(entri) - 8))
        if galat:
            lines.append("RPA rusak sebagian: " + "; ".join(galat))
            return {"lines": lines, "extract": "tidak bisa (arsip rusak)" if STRICT else "%d entri utuh" % len(entri)}
        return {"lines": lines, "extract": "semua entri"}

    def extract(d, p, out, opts):
        versi, entri, galat = _pindai(d)   # validasi dulu; header / indeks rusak langsung melempar ValueError
        if galat and STRICT:
            raise ValueError("; ".join(galat))
        for nama, o, ln, awalan in entri:
            out.write("rpa/" + nama, awalan + bytes(d[o:o + ln]), "archive-entry")
        if galat:
            raise ValueError("; ".join(galat))   # mode tidak-strict: entri utuh sudah tertulis, galat tetap dilaporkan

    reg("RPA", "archive", detect, inspect, extract, priority=5, about="Ren'Py RPA-2.0 / RPA-3.0")
