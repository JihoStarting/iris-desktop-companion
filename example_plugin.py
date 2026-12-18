# by: KangJiho
# Contoh plugin REA: format "DEMO" (header "DEMO" + jumlah entri uint32 LE, lalu per entri: panjang uint32 LE + data).
# Kontrak host (p37_assets_dasar.py): detect(d, ext), inspect(d, path), extract(d, path, out, opts), reg(...).
import re
import struct

MAX_ENTRI = 100_000   # batas wajar; header palsu tidak boleh memaksa perulangan raksasa

# True  : paket rusak -> tidak ada berkas yang ditulis (semua-atau-tidak-sama-sekali).
# False : tulis dulu semua entri yang utuh, baru laporkan galat (host mencatatnya sebagai status "partial").
STRICT = True

MAX_BARIS_INSPEKSI = 20   # inspect() hanya menampilkan sekian entri pertama supaya kartu hasil tidak membengkak

_NAMA_PERANGKAT = {"con", "prn", "aux", "nul", "clock$"} | {"com%d" % i for i in range(1, 10)} | {"lpt%d" % i for i in range(1, 10)}
_NAMA_PERANGKAT |= {"com\u00b9", "com\u00b2", "com\u00b3", "lpt\u00b9", "lpt\u00b2", "lpt\u00b3"}   # COM¹ COM² COM³ LPT¹ LPT² LPT³ juga nama terlarang di Windows
_KARAKTER_TERLARANG = re.compile(r'[<>:"|?*\x00-\x1f]')


def _aman(nama, cadangan="berkas"):
    """Ubah nama dari DATA PAKET (tidak tepercaya) jadi path relatif yang aman untuk out.write().
    Membuang "..", "." dan bagian kosong, path absolut / huruf drive / UNC, karakter terlarang Windows,
    titik atau spasi di ujung bagian, dan nama perangkat (con, nul, com1, ...). Selalu mengembalikan path relatif tidak kosong.
    Contoh: _aman("../../x/CON.txt") -> "x/_CON.txt"; _aman("C:/Windows/a.dll") -> "Windows/a.dll"."""
    if isinstance(nama, (bytes, bytearray)):
        nama = bytes(nama).decode("utf-8", "replace")
    bagian = []
    for b in re.split(r"[\\/]+", str(nama)):
        if re.fullmatch(r"[A-Za-z]:", b.strip()):   # huruf drive ("C:") dibuang, tetapi folder "c" biasa tetap
            continue
        b = _KARAKTER_TERLARANG.sub("_", b).strip(" .")[:100].strip(" .")   # potong dulu, strip lagi: potongan bisa berakhir titik / spasi
        if not b:
            continue
        if b.split(".")[0].strip().lower() in _NAMA_PERANGKAT:   # "con .txt" juga nama perangkat di Windows
            b = "_" + b
        bagian.append(b)
    return "/".join(bagian[-8:]) or cadangan


def _unik(nama, terpakai):
    """Cegah dua entri berbeda jatuh ke path yang sama (mis. setelah _aman() memotong nama) sehingga satu menimpa yang lain.
    `terpakai` = set kosong milik satu proses extract(); dibandingkan tanpa peduli huruf besar-kecil karena Windows begitu.
    Nama bentrok diberi akhiran sebelum ekstensi: "a/b.txt" -> "a/b_2.txt", "a/b_3.txt", ...
    Pakai bersama _aman(): out.write("demo/" + _unik(_aman(nama), terpakai), ...)."""
    if nama.lower() not in terpakai:
        terpakai.add(nama.lower())
        return nama
    folder, _pisah, berkas = nama.rpartition("/")
    akar, titik, ekstensi = berkas.rpartition(".")
    if not akar:   # tanpa titik (atau hanya diawali titik): seluruhnya dianggap nama
        akar, titik, ekstensi = berkas, "", ""
    awalan = folder + "/" if folder else ""
    i = 2
    while True:
        kandidat = "%s%s_%d%s%s" % (awalan, akar, i, titik, ekstensi)
        if kandidat.lower() not in terpakai:
            terpakai.add(kandidat.lower())
            return kandidat
        i += 1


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
    def detect(d, ext):
        # Magic saja mudah salah kenal; header juga harus masuk akal (jumlah entri dalam batas dan muat di data).
        if len(d) < 8 or d[:4] != b"DEMO":
            return False
        n = struct.unpack_from("<I", d, 4)[0]
        return n <= MAX_ENTRI and n * 4 <= len(d) - 8

    def inspect(d, p):
        try:
            n, entri, galat, sisa = _pindai(d)
        except ValueError as e:
            return {"lines": ["DEMO paket rusak: %s" % e], "extract": "tidak bisa"}
        lines = ["DEMO paket: %d entri" % n]
        if galat:
            lines.append("DEMO paket rusak: %s (hanya %d dari %d entri utuh)" % (galat, len(entri), n))
            return {"lines": lines, "extract": "tidak bisa (paket rusak)" if STRICT else "%d entri utuh" % len(entri)}
        for i, (_, ln) in enumerate(entri[:MAX_BARIS_INSPEKSI]):
            lines.append("  demo/%d.bin  %d byte" % (i, ln))
        if len(entri) > MAX_BARIS_INSPEKSI:
            lines.append("  ... dan %d entri lagi" % (len(entri) - MAX_BARIS_INSPEKSI))
        if sisa:
            lines.append("peringatan: %d byte sisa setelah entri terakhir (diabaikan)" % sisa)
        return {"lines": lines, "extract": "semua entri"}

    def extract(d, p, out, opts):
        _n, entri, galat, _sisa = _pindai(d)   # validasi dulu; header rusak langsung melempar ValueError
        if galat and STRICT:
            raise ValueError(galat)
        for i, (pos, ln) in enumerate(entri):
            # Nama keluaran dibuat dari indeks, bukan dari data paket, jadi aman dari "../" dan path absolut.
            # Plugin yang memakai nama dari data paket WAJIB lewat _aman() (atau penyaring setara) lalu _unik():
            #   terpakai = set(); out.write("demo/" + _unik(_aman(nama), terpakai), ...).
            out.write("demo/%d.bin" % i, bytes(d[pos:pos + ln]), "archive-entry")
        if galat:
            raise ValueError(galat)   # mode tidak-strict: entri utuh sudah tertulis, galat tetap dilaporkan

    reg("DEMO", "archive", detect, inspect, extract, priority=5, about="contoh plugin")
