"""Pembuat arsip sintetis untuk menguji plugin REA (Ren'Py RPA dan KiriKiri XP3). Dibuat dari pemahaman spesifikasi, BUKAN dari game nyata."""
import pickle, struct, zlib

SIG_XP3 = b"XP3\r\n \n\x1a\x8b\x67\x01"

def buat_rpa(berkas, versi="3.0", kunci=0xDEADBEEF, awalan=b"", pickle_proto=2, ubah_indeks=None):
    header_len = 34 if versi == "3.0" else 25
    idx, data = {}, b""
    for nama, isi in berkas.items():
        k = kunci if versi == "3.0" else 0
        idx[nama] = [((header_len + len(data)) ^ k, len(isi) ^ k, awalan)]
        data += isi
    if ubah_indeks: idx = ubah_indeks(idx)
    off = header_len + len(data)
    head = ("RPA-3.0 %016x %08x\n" % (off, kunci) if versi == "3.0" else "RPA-2.0 %016x\n" % off).encode()
    assert len(head) == header_len
    return head + data + zlib.compress(pickle.dumps(idx, pickle_proto))

def potongan(tag, isi): return tag + struct.pack("<Q", len(isi)) + isi

def buat_xp3(berkas, v2=False, indeks_zlib=True, kompres_segmen=True, pecah=1, rusak_adler=None, flag_info=0):
    data, file_chunks = b"", b""
    awal = 0x28 if v2 else 19
    for nama, isi in berkas.items():
        potong = [isi[i * (len(isi) // pecah + 1):(i + 1) * (len(isi) // pecah + 1)] for i in range(pecah)] if pecah > 1 else [isi]
        segm = b""
        for p in potong:
            kemas = zlib.compress(p) if kompres_segmen else p
            segm += struct.pack("<IQQQ", 1 if kompres_segmen else 0, awal + len(data), len(p), len(kemas)); data += kemas
        adler = zlib.adler32(isi) & 0xFFFFFFFF
        if rusak_adler and nama in rusak_adler: adler ^= 0xFFFF
        nm = nama.encode("utf-16-le")
        info = struct.pack("<IQQH", flag_info, len(isi), len(isi), len(nm) // 2) + nm
        file_chunks += potongan(b"File", potongan(b"info", info) + potongan(b"segm", segm) + potongan(b"adlr", struct.pack("<I", adler)))
    off = awal + len(data)
    if indeks_zlib:
        z = zlib.compress(file_chunks); indeks = b"\x01" + struct.pack("<QQ", len(z), len(file_chunks)) + z
    else:
        indeks = b"\x00" + struct.pack("<Q", len(file_chunks)) + file_chunks
    if v2:
        kepala = SIG_XP3 + struct.pack("<Q", 0x17) + struct.pack("<I", 1) + b"\x80" + struct.pack("<QQ", len(indeks), off)
        assert len(kepala) == 0x28
    else:
        kepala = SIG_XP3 + struct.pack("<Q", off); assert len(kepala) == 19
    return kepala + data + indeks


def buat_demo(entri, jumlah=None, potong=0, sisa=b"", ubah_panjang=None):
    """Arsip DEMO sintetis untuk example_plugin.py. entri = [bytes]; jumlah = nilai header palsu (None = len(entri));
    potong = buang sekian byte dari akhir (paket terpotong); sisa = byte tambahan setelah entri terakhir;
    ubah_panjang = {indeks: panjang_palsu} untuk entri yang panjangnya berbohong."""
    d = b"DEMO" + struct.pack("<I", len(entri) if jumlah is None else jumlah)
    for i, e in enumerate(entri):
        d += struct.pack("<I", (ubah_panjang or {}).get(i, len(e))) + e
    d += sisa
    return d[:len(d) - potong] if potong else d
