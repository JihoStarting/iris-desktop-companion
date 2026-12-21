<p align="center"><img src="img/hdr/panduan.svg" width="100%" alt="IRIS dokumentasi, Panduan"></p>

# Panduan fitur

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <a href="PERINTAH.md">03 Perintah</a> &nbsp;·&nbsp;
  <b>04 Panduan</b> &nbsp;·&nbsp;
  <a href="KONFIGURASI.md">05 Konfigurasi</a> &nbsp;·&nbsp;
  <a href="PELUNCUR.md">06 Peluncur</a> &nbsp;·&nbsp;
  <a href="ARSITEKTUR.md">07 Arsitektur</a> &nbsp;·&nbsp;
  <a href="STRUKTUR.md">08 Struktur</a> &nbsp;·&nbsp;
  <a href="KEAMANAN.md">09 Keamanan</a> &nbsp;·&nbsp;
  <a href="STATUS.md">10 Status</a> &nbsp;·&nbsp;
  <a href="PEMECAHAN-MASALAH.md">11 Pemecahan masalah</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

---

## Bicara lewat mikrofon

Opsional; butuh `pip install faster-whisper`. Klik ikon mik atau tekan `Ctrl+Alt+G`, ucapkan satu kalimat, lalu klik lagi (otomatis berhenti setelah 30 detik). Iris diam saat rekaman mulai supaya suaranya sendiri tidak ikut terekam. Pengenalan pertama lambat karena model diunduh dulu.

| Variabel | Pilihan | Catatan |
|---|---|---|
| `IRIS_STT_MODEL` | `tiny`, `base` (bawaan), `small`, `medium` | Makin besar makin akurat tetapi makin lambat dan berat. `medium` sekitar 1,5 GB; kembalikan ke `small` bila terlalu lambat atau RAM sesak |
| `IRIS_STT_LANG` | `id` (bawaan), `ja`, kosong | Kosong = deteksi otomatis. Bahasa dikunci agar tidak salah deteksi |
| `IRIS_STT_DEVICE` | `cpu` (bawaan) | |
| `IRIS_STT_COMPUTE` | `int8` (bawaan) | |
| `IRIS_STT_PROMPT` | teks bebas | Nama dan istilah yang sering salah dengar (mis. nama aplikasi). Server juga menambahkan kata bantu bawaan seperti "agen", "agent", dan "carikan" |

Tips akurasi: pakai model lebih besar, isi `IRIS_STT_PROMPT`, dan dekatkan mikrofon atau kurangi bising. Server memakai `vad_filter` dan tidak membawa teks sebelumnya ke pengenalan berikutnya untuk mengurangi kata karangan.

Perintah suara:

- Kalimat yang diawali kata kerja aksi (mis. "Cek brand ... itu apa?") dijalankan sebagai tugas walau Whisper menambahkan tanda tanya sendiri. Pertanyaan biasa tetap jadi obrolan.
- Setelah Iris menawarkan `/agen` (mis. "Mau /agen buat cari info?"), ucapan "iya", "boleh", atau "lanjut aja" menjalankan tugas dengan ucapanmu sebelumnya sebagai topik. Tawaran berlaku sekitar 5 menit; "ya" saja tanpa tawaran tidak memicu apa pun.

Batas: Whisper tetap bisa salah dengar total pada suara pelan atau bising, dan perintah yang salah dengar total tidak tertangkap. Cek hasil teksnya di chat (ditandai 🎤).

---

## Terjemah layar (OCR)

Tekan `Ctrl+Alt+T`, klik "Terjemah layar" di menu, atau ketik `/terjemah`. Sejak v90 alurnya seperti Snipping Tool: Iris menyembunyikan diri sebentar, layar tempat kursor berada difoto, lalu kamu menyeret kotak di atas area yang mau diterjemahkan (Esc atau klik kanan = batal). Hanya area itu yang dibaca dengan OCR, diterjemahkan ke Indonesia, digambar di atas teks asli, dan dibuka di penampil besar (zoom dan geser). `/terjemah penuh` memotret seluruh layar seperti cara lama.

- **Bahasa sumber:** pil **Auto / Jepang / Inggris** di bawah item menu "Terjemah layar". Auto mencoba Jepang dulu, lalu Inggris bila tidak ada huruf Jepang. Auto tidak menerjemahkan dua bahasa sekaligus. `/terjemah en`, `/terjemah ja`, atau `/terjemah auto` menimpa pilihan untuk satu kali jalan. Tujuan selalu Indonesia.
- **OCR Inggris di Windows** butuh paket bahasa OCR Inggris (Settings, Language and region, English, Language options, OCR).
- Teks yang sudah berbahasa Indonesia, nama, kode, dan URL dibiarkan. Blok yang terlewat diminta ulang ke model sampai 2 putaran.
- Tombol berhenti (kotak) membatalkan OCR, terjemahan, dan suara.
- **Area kecil diperbesar otomatis (v99).** Potongan kecil (mis. satu baris subtitle) diperbesar sebelum OCR, sampai sisi terpanjangnya sekitar 900 px dan sisi terpendeknya sekitar 120 px, maksimal 4 kali dan tidak lebih dari 6 juta piksel; selisih di bawah 1,25 kali dibiarkan. Hanya gambar yang dikirim ke OCR yang diperbesar; tampilannya di layar tetap seukuran area asli.
- **Terjemahan menempel di atas area (v99).** Hasil dari area yang dipilih ditampilkan di jendela kecil tanpa bingkai tepat di atas area aslinya, tanpa mengambil fokus. Klik (kiri atau kanan) pada gambar itu menutupnya; ia juga menutup sendiri setelah 3 menit, dan `/terjemah tutup` menutupnya dari chat. Jendela ditutup sebelum pemotretan berikutnya, jadi tidak ikut terfoto. `/terjemah tempel mati` mengembalikan perilaku lama (penampil besar saja); `nyala` menghidupkannya lagi (bawaan nyala). Ini satu kali tempel, bukan subtitle langsung: teks yang berubah tidak diterjemahkan ulang sampai kamu menjalankan perintah lagi.
- **Ulangi area terakhir (v99).** `Ctrl+Alt+Y` atau `/terjemah ulang [en|ja|auto]` memakai lagi kotak terakhir (layar yang sama) dan memfotonya baru, jadi dialog yang berganti tinggal diterjemahkan lagi. Ditolak dengan pesan jelas bila belum ada area, layarnya sudah tidak ada, atau resolusinya berubah. Kotak hanya diingat selama Iris berjalan.
- **Suara:** Iris mengucapkan kalimat pembuka selagi OCR berjalan dan kalimat penutup sesudah hasil tampil (semua blok, sebagian, atau gagal). Matikan dengan `IRIS_TL_VOICE=0`.
- **Penyaring sampah OCR:** serpihan ikon dan gambar yang terbaca sebagai `0000` atau huruf acak dibuang dan jumlahnya dilaporkan, supaya model tidak mengarang kalimat dari sampah.
- **Pertanyaan lanjutan:** Iris menyimpan daftar terjemahan (maksimal 1800 karakter) sebagai konteks, jadi pertanyaan seperti "isi terjemahan itu apa" dijawab dari teks yang terbaca, dan teks yang gagal dibaca tidak boleh dikarang. Baru ditulis, belum terbukti dengan model sungguhan.
- **Simpan ke kartu dan `/kartu` (v126, belum dites di overlay).** Hasil terjemah layar (bukan mode pantau) membawa pasangan teks asli dan terjemahan (maksimal 40; `server.py` membuang karakter tak terlihat dan memotong tiap teks 240 huruf). Di chat, di bawah gambar hasil, ada panel "Simpan ke kartu": centang yang mau disimpan (yang berisi kana / kanji dan tidak lebih dari 60 huruf sudah tercentang; yang sudah tersimpan tidak bisa dicentang lagi), lalu "Simpan terpilih". Kartu ada di `localStorage` kunci `iris.cards` (maksimal 500, hanya teks, tidak dikirim ke model). `/kartu [mulai [jumlah]]` memulai latihan dari kartu yang jatuh tempo (10 per ronde, bawaan): Iris menampilkan teks asli, kamu mengetik artinya, dan jawabanmu dibandingkan kira-kira dengan terjemahan lewat kata kunci (minimal separuh kata kunci muncul, awalan yang sama ditoleransi). Penilaian sengaja ketat karena salah-tolak hanya membuat kartu muncul lagi; kalau ternyata benar, `/kartu betul` mengoreksi (dan `/kartu salah` sebaliknya). Jadwal ulang berkotak: benar naik satu kotak (jeda 1, 3, 7, 16, 35 hari), salah kembali ke kotak 0 dan muncul lagi 10 menit kemudian. `/kartu daftar` menampilkan 30 kartu terakhir, `/kartu hapus <nomor>` menghapus satu, `/kartu hapus semua ya` menghapus semua (tanpa kata `ya` hanya diminta konfirmasi), `/kartu stop` mengakhiri latihan. `/kartu` dan `/kana` saling menggantikan, dan latihan `/belajar` tidak berubah (soalnya dibuat model di server). Server lama tanpa `pairs` tetap jalan, hanya panelnya tidak muncul. Perubahan di `app.js`, `index.html`, `server.py`, dan `iris_translate_img.py` (`Result.pairs`); logikanya dites di sandbox dengan DOM tiruan, belum dengan Electron asli.
- Batas: terjemahan yang menempel memakai ukuran area asli, jadi teks Indonesia yang lebih panjang bisa tampil lebih kecil dari aslinya; game fullscreen eksklusif tidak bisa difoto dan jendela tempelan bisa tidak terlihat di atasnya; tombol kecil, teks putih di atas gradasi, dan huruf sangat kecil masih bisa salah baca atau terlewat; halaman sangat padat dibatasi `IRIS_TL_MAX_BLOCKS` blok. Gunakan `IRIS_TL_DEBUG=1` untuk melihat blok mana yang diproses. Uji nyata terakhir pada halaman wiki Jepang menerjemahkan 42 dari 62 blok; paragraf pembuka yang besar masih tertinggal.

---

## Foto jadi teks atau Word (`/ocr`)

`/ocr` membaca teks dari foto atau tangkapan layar tanpa menerjemahkannya. Cocok untuk foto papan tulis, halaman buku, atau PDF hasil scan yang sudah dijadikan gambar. Sumbernya sama dengan `/pdf`: lampiran gambar di kotak chat (seret, tempel, tombol klip atau kamera), path dalam tanda kutip (folder = semua gambarnya, urut angka), atau gambar di clipboard bila tidak ada keduanya.

```
/ocr                                  teks dari lampiran atau clipboard, tampil di chat (tombol Salin)
/ocr word                             simpan sebagai .docx yang bisa diedit di Downloads
/ocr en baris "D:\foto\papan.jpg"      bahasa Inggris, pertahankan pemenggalan baris asli
/ocr word judul "Rapat 9 Des" nama "rapat" "D:\foto\rapat"
```

- **Bahasa:** `id` (bawaan), `en`, atau `ja`. `id` memakai OCR bahasa Indonesia dan jatuh ke OCR Inggris bila paket bahasa Indonesia belum terpasang (huruf Latin sama; catatannya tampil di bawah hasil). Paket bahasa OCR Windows dipasang di Settings, Language and region, bahasa yang dipilih, Language options.
- **Mesin:** sama dengan terjemah layar: winocr dulu, lalu tesseract (`IRIS_TL_OCR`). Gambar kecil diperbesar otomatis dan dua pass cadangan dicoba untuk teks terang di atas latar gelap.
- **Susunan teks:** baris dibaca atas ke bawah. Jarak vertikal yang lebar menjadi paragraf baru; baris dalam satu paragraf disambung jadi kalimat mengalir (kata yang terpotong tanda hubung disatukan lagi). Butir daftar (`-`, `•`, `1.`) dan baris yang punya celah lebar (kolom tabel, diberi tab) tidak disambung. `baris` mematikan penyambungan dan mempertahankan pemenggalan asli, cocok untuk catatan tulisan tangan, kode, dan papan tulis.
- **Word:** satu bagian per gambar (dengan judul nama file bila gambarnya lebih dari satu, halaman baru tiap bagian), font Calibri 11. Murni teks: gambar aslinya tidak ikut dimasukkan. Dibuat tanpa python-docx.
- **Pertanyaan lanjutan:** teks hasil (maksimal 1500 karakter) disimpan sebagai konteks tak tepercaya, jadi "rangkum teksnya" atau "apa tugas dari catatan itu" dijawab dari teks yang terbaca. Isinya diperlakukan sebagai data, bukan perintah.
- Tombol berhenti membatalkan OCR yang sedang berjalan. Path memakai aturan lampiran yang sama dengan `/pdf` dan `/rea` (lokasi rahasia ditolak).
- **Batas:** halaman dua kolom terbaca melintang (kolom kiri dan kanan selang-seling), jadi potong per kolom dulu. Foto miring atau melengkung menurunkan akurasi (belum ada pelurusan otomatis). Tulisan tangan dan huruf sangat kecil mudah salah baca; OCR bisa menyisipkan huruf yang keliru, jadi periksa hasilnya sebelum dipakai.
- Kode di `iris_translate_img.py` (`ocr_text`, `lines_to_text`), `iris_docs.py` (`build_text_docx`), `server.py` (`handle_ocr`), dan `app.js` (`ocrCmd`, `onOcr`). Tes di `tests/test_iris_ocr.py` (19 tes, tanpa mesin OCR sungguhan).

---

## Membedah file dengan `/rea`

`/rea` menyuruh Hermes membedah satu file atau folder (exe, dll, apk, jar, firmware, js) secara **statis** dengan skill `reverse-engineer-anything`. File tidak pernah dijalankan, dan isi file diperlakukan sebagai data, bukan perintah. Contoh:

```
/rea "C:\Users\<user>\Downloads\setup.exe" cari URL yang dihubungi
/rea cepat C:\Users\<user>\Downloads\app.dll
/rea dalam D:\kerja\firmware.bin
```

Path berspasi boleh diketik tanpa kutip; kata setelah path menjadi fokus analisis. Syaratnya `HERMES_SANDBOX=1`: file di luar folder kerja agen **disalin** (bukan dipindah) ke `rea-input` di dalam folder kerja, lalu path di tugas diganti dengan path salinan.

| Mode | Perintah | Cara kerja |
|---|---|---|
| Cepat | `/rea cepat <path>` | Hanya triase lokal Python, **tanpa Hermes**, hasil dalam hitungan detik. File dibaca langsung (hanya-baca) tanpa disalin, jadi path jaringan (UNC) ditolak |
| Standar | `/rea <path> [fokus]` | Hermes dibekali **fakta terukur** dari triase dan diminta tidak menghitung ulang |
| Dalam | `/rea dalam <path> [fokus]` | Seperti standar, ditambah permintaan dekompilasi atau disassembly fungsi penting, alur logika, algoritma, protokol, dan dekode string |

Alias mode: `quick`, `fast`, `standard`, `deep`.

- **Triase lokal** (`rea_triage.py`, fitur di bawah sampai v94; v97 menambah Mach-O penuh, metadata .NET, CTPH, perburuan XOR/ADD/ROL satu byte, detail kemasan, dan pengelompokan keluarga sampel di mode folder; v98 menambah RE Lab untuk PE x86/x64, lihat butir berikutnya; tanpa model dan tanpa menjalankan file): hash (SHA-256, SHA-1, MD5), jenis file (PE, ELF, ZIP/APK/JAR/OOXML, DEX, WASM, Mach-O, PDF, OLE2, RTF, LNK, skrip PowerShell/JS/VBS/BAT), entropi, dan indikasi kemampuan dari nama API persis (injeksi, anti-debug, jaringan, persistensi, kripto, `ptrace`, `dlopen`, `execve`, dan sejenisnya) dengan pemetaan perkiraan ke ATT&CK. **PE:** arsitektur, subsystem, timestamp, ASLR/DEP/CFG, .NET, tanda tangan (CN penandatangan dibaca dari blob; keabsahan tanda tangan tidak diperiksa), bagian beserta entropi dan flag, import, delay-import, export, resource dan info versi, Rich header, checksum header, imphash, dan overlay (blob tanda tangan tidak dihitung sebagai overlay). **ELF:** header, section, segmen, status stripped, impor dinamis, pustaka `NEEDED`, dan ekspor. **Arsip dan dokumen:** isi zip/APK/JAR/OOXML (izin Android, `Main-Class`, berkas tertanam, zip-slip, relasi eksternal, makro), PDF (JavaScript, `OpenAction`, `Launch`, nama berobfuskasi, data setelah EOF), OLE2 (makro, pemicu otomatis, Equation Editor), dan skrip (obfuskasi, unduh-eksekusi). **String dan IOC:** string ASCII dan UTF-16 (URL, kandidat IP, email, kunci registry, path Windows, kandidat kredensial yang disamarkan), IOC dalam bentuk defang, hasil dekode base64, PE tertanam (polos atau XOR satu byte), dan konstanta kripto (AES, SHA, MD5, CRC32, ChaCha/Salsa, Blowfish, tabel Base64). **Keluaran:** skor heuristik beralasan (tiap alasan menyebut buktinya), penanda pembuat atau pengemas dengan saran langkah lanjut, dan draf YARA. Pemindaian dibatasi 32 MB pertama.
- **RE Lab (v98, eksperimental, hanya PE x86 / x64):** analisis tingkat fungsi tanpa menjalankan file dan tanpa model, hanya di `rea_triage.py`. **Penemuan fungsi** lewat entry point, ekspor, target `CALL` relatif, dan prolog khas. **Peta panggilan API** per fungsi (`CALL [IAT]`, thunk `JMP [IAT]`, impor biasa dan delay-import) beserta jumlah caller dan callee. **Xref string** (ASCII atau UTF-16LE) ke fungsi pemakainya, dengan label untuk string menarik (URL, registry, perintah, nama alat analisis / VM, kredensial). **Peringkat fungsi menarik** menurut kelompok kemampuan (injeksi proses, jaringan / C2, eksekusi proses, kripto, persistensi, anti-debug, dan lain-lain). **Anti-analisis tingkat instruksi** (akses PEB / TEB, RDTSC, `INT 2D`, syscall langsung, Heaven's Gate), **API hashing** ror13 untuk 106 API Windows umum (dilaporkan bila minimal 2 konstanta cocok), stack string, dan pengenalan stub entry point. Tiap alasan skor menyebut buktinya. Tersedia lewat `rea_api` (aksi `re`, `xref`, `disasm`), CLI (`--re`, `--xref`, `--disasm`), dan sejak v99 lewat `/rea xref` dan `/rea disasm` di overlay (lihat butir berikutnya); `capstone` hanya perlu untuk `--disasm`. Baris "RE Lab" kini ikut di keluaran `/rea cepat` dan laporan standar untuk PE x86 / x64.
- **`/rea xref` dan `/rea disasm` (v99, hanya PE x86 / x64, tanpa Hermes):** `/rea xref <path> <nama API | potongan string | alamat fungsi>` menampilkan fungsi mana yang memakai API atau string itu; `/rea disasm <path> [entry | 0xAlamat | rva:0x... | off:0x...] [jumlah baris]` menampilkan disassembly (bawaan `entry`, 40 baris, maksimal 400). Tanpa pustaka `capstone` hasilnya tampilan hex. Keduanya lokal, hanya baca, dan hasilnya jadi kartu dengan laporan penuh di `rea-reports`. Argumen divalidasi di `app.js` dan sekali lagi di `server.py`; keluarannya dibersihkan dari karakter kontrol dan pengecoh arah teks, dan catatan riwayat Iris hanya menyebut bahwa alat dijalankan, tanpa string atau alamat dari sampel. Contoh: `/rea xref "Z:\Folder Saya\app.exe" VirtualAllocEx`, `/rea disasm "Z:\app.exe" 0x401000 60`. Di server, tugas bentuk `REA lokal xref|disasm: <path> ||| <argumen>` yang tidak valid ditolak, tidak diteruskan ke Hermes.
- **Pemulihan nama fungsi Go (`pclntab`, sejak 23 November 2026, hanya baca):** biner Go dikenali lewat penanda runtime, lalu tabel `pclntab` (Go 1.2, 1.16, 1.18, 1.20+) dibaca langsung dari berkas untuk mendapat daftar fungsi, tanpa menjalankan apa pun dan tanpa dependensi. Laporan memuat jumlah fungsi dan paket, fungsi `main.*` beserta alamatnya, paket pihak ketiga teratas, dan paket pustaka standar atau nama paket yang layak dicek (informasi saja, tidak memengaruhi skor). Berkas Go sampai 128 MB (`GO_READ_MAX`) dibaca utuh untuk tahap ini walau lebih besar dari `MAX_SCAN`; yang lebih besar ditandai "berkas dipindai sebagian". Diuji pada biner `gh` (42.723 fungsi, 0,2 detik); format Go 1.2 dan 1.16 baru diuji pada tabel sintetis.
- **Pembatas path `rea_api` (`REA_ROOTS`):** di dalam `server.py` akar bawaannya adalah folder sandbox (`SANDBOX_MOUNTS`), jadi `/rea xref` dan `/rea disasm` hanya membaca di sana (file di luar sandbox disalin dulu ke `rea-input`). Akar bawaan hanya berlaku di proses `server.py`; `python rea_triage.py --api ...` yang dijalankan sendiri tetap tanpa batas kecuali `REA_ROOTS` diisi.
- **Seret-lepas file (v99):** file atau folder yang bukan gambar, diseret ke overlay, dijalankan sebagai `/rea cepat "<path>"`; hanya yang pertama bila banyak (sisanya diberi tahu), dan gambar tetap jadi lampiran. Path dibaca lewat `webUtils.getPathForFile` di `preload.js`. Hanya jalan saat jendela menerima mouse (chat terbuka, atau kursor di atas karakter atau menu); jendela yang sedang tembus-klik tidak menerima seretan, dan ini belum diuji di Electron asli.
- **Asset Explorer (v99.0, sejak 22 November 2026 bagian dari `rea_triage.py`, eksperimental):** membuka *isi* berkas non-exe tanpa menjalankannya dan tanpa model, hanya pustaka standar, dan hasil ditulis ke folder keluaran terpisah. Format: model 3D dan animasi (glTF/GLB, OBJ, STL, PLY, FBX, COLLADA, BVH), gambar (PNG, JPEG, GIF, BMP, TGA, DDS, WebP, ICO), audio (WAV, OGG, FLAC, MP3, MIDI), arsip dan paket game (Quake PAK, WAD, Unreal `.pak` v1 sampai v9 tanpa enkripsi, ZIP/APK/JAR, TAR, GZIP), dan SQLite. Aksinya: ringkasan isi, ekstraksi (mesh jadi `.obj`, tekstur jadi `.png`, tabel jadi `.csv`), dan *carving* berkas yang tertanam di berkas apa pun. Dipanggil lewat CLI `rea_triage.py` (`--assets`, `--assets-extract`, `--assets-carve`, `--formats`) atau aksi `rea_api`; di kode yang diunggah belum ada perintah chat khusus untuknya. Yang belum bisa dibuka (dilaporkan jelas, bukan ditebak): paket terenkripsi atau berformat sendiri, aset Unity/Unreal yang terserialisasi, dan tekstur BC4 sampai BC7 / ASTC. Parser tambahan bisa ditulis sebagai plugin (contoh: `example_plugin.py`). Belum dites di PC.
- **Plugin format RPA (Ren'Py) dan XP3 (KiriKiri) untuk Asset Explorer (4 Desember 2026, eksperimental; diuji di sandbox terhadap `rea_triage.py` asli dengan arsip sintetis, belum dengan game nyata dan belum di PC):** `rea_plugins/rpa_renpy.py` dan `rea_plugins/xp3_kirikiri.py`, ditulis mengikuti kontrak `example_plugin.py` (`detect`, `inspect`, `extract`, `reg`). Pemuat plugin sudah ada di `rea_triage.py` (`REA_PLUGINS` atau `--plugins <folder>`), jadi tidak dibuat pemuat baru: arahkan variabel itu ke folder `rea_plugins`. Hanya pustaka standar. **RPA:** versi 2.0 dan 3.0 (3.2 dan lainnya dilaporkan belum didukung, tidak ditebak). Indeks RPA adalah pickle dari berkas tak tepercaya, jadi dibaca dengan Unpickler yang menolak semua objek global kecuali `builtins.bytes` dan `_codecs.encode`, yang diganti pembungkus yang hanya menerima `bytes()` kosong dan str ke latin-1 (Python 3 memakai keduanya untuk menulis bytes, jadi arsip Ren'Py 8 yang sah memerlukannya). Indeks setelah dekompresi dibatasi 64 MB. **XP3:** header v1 dan v2, indeks mentah atau zlib, segmen mentah atau zlib, beberapa segmen per berkas. **Tidak ada dekripsi**: banyak game memakai XP3 terenkripsi dengan kunci khusus game; setiap berkas diperiksa dengan adler32 dari arsipnya, dan yang tidak cocok tidak ditulis dan dilaporkan sebagai kemungkinan terenkripsi atau rusak (berkas lain tetap ditulis, host mencatat `partial`). Bagian header XP3 v2 (offset 0x17) ditulis dari ingatan spesifikasi, bukan dari arsip nyata. Keduanya menyaring nama keluaran dari `..`, path absolut, huruf drive, karakter terlarang Windows, dan nama perangkat (`con`, `nul`, dan sebagainya), serta membatasi jumlah entri, ukuran entri, dan ukuran indeks. `STRICT = True` (bawaan) berarti struktur arsip rusak tidak menulis apa pun. Dua skrip tes, keduanya di luar folder plugin supaya tidak ikut dimuat: `test_rea_plugins.py` (host tiruan yang mengikuti kontrak `example_plugin.py`, 58 pemeriksaan termasuk serangan: pickle jahat, bom zlib, nama berbahaya, header bohong) dan `test_rea_host.py <rea_triage.py>` (memanggil host ASLI lewat CLI: `--plugins`, `REA_PLUGINS`, `--formats`, `--assets`, `--assets-extract`; memeriksa isi hasil ekstraksi byte demi byte, manifest `partial` untuk XP3 yang adler32-nya tidak cocok, pickle jahat tidak menjalankan apa pun, path traversal tidak keluar dari folder keluaran, dan arsip rusak tidak membuat host crash). Pembuat arsip sintetisnya ada di `rea_samples.py`. Semua lulus, tetapi arsipnya buatan sendiri dari pemahaman spesifikasi, jadi **bukan** bukti cocok dengan arsip game nyata. Di host asli, `extract` plugin yang melempar galat menjadi status `partial` bila sebagian berkas sudah tertulis, atau `error` bila tidak ada (CLI mengembalikan kode 1 untuk `error`). Belum ada plugin Godot PCK.
- **Tambahan v99.4 sampai v99.20 (24 November 2026 dicatat; eksperimental, statis, hanya pustaka standar, diuji dengan data sintetis dan belum diverifikasi dengan sampel nyata):** mitigasi ELF dan tanda tangan Mach-O (v99.4); artefak jaringan statis (v99.5); objek COM (v99.6); laporan HTML mandiri `--html` (v99.7); tekstur BC4 / BC5 (v99.8); dekoder berlapis hex / base64 → gzip / zlib → XOR (v99.9); carving WASM, SQLite WAL, sertifikat, kunci PEM, Zstandard (v99.10); bytecode Dalvik `--dex` (v99.11); metadata .NET + IL `--net` (v99.12); CFG dan kompleksitas fungsi `--cfg` (v99.13); `--sigcheck`, `--vt` (hash VirusTotal, opt-in), `--unpack7z` (v99.14); ekspor anotasi `--export ghidra|ida|x64dbg`, diff fungsi `--funcdiff`, sidik jari packer diperluas (v99.15); kurva animasi COLLADA ke CSV (v99.16); UnityFS dan Unreal `.pak` v10 / v11, tanpa enkripsi (v99.17); micro-emulation `--emu` (v99.18); ekstraktor konfigurasi malware `--config` (v99.19); deobfuscation skrip PowerShell / VBScript / JavaScript `--deobf` (v99.20). Semuanya petunjuk, bukan bukti; AES / RSA dan obfuscator tertentu tidak dibongkar. Aksi API baru: `export`, `funcdiff`, `sigcheck`, `reputation`, `unpack7z`, `dex`, `dotnet`, `cfg`, `emu`, `config`, `deobf`
- **Tambahan v99.21 sampai v99.74 (30 November 2026 dicatat dari docstring dan zip yang diunggah; eksperimental, statis, hanya pustaka standar; diuji dengan data sintetis, kecuali bagian disassembler AArch64 yang dibandingkan dengan `capstone` 5.0.7 oleh penulis kode):** **Unity**: parser `SerializedFile` (v13 sampai v22, TypeTree, Texture2D / Mesh / AnimationClip / TextAsset) terhubung ke inti (v99.21). **RE Lab ELF / Mach-O ARM dan AArch64**: peta alamat (v99.22), penemuan fungsi, xref, dan syscall (v99.23), CFG (v99.24), emulasi mikro (v99.25), tersambung ke `triage()` / `rea_api` (v99.26), PAC / arm64e (v99.27), chained fixups Mach-O (v99.27b, rebase v99.45, tipe MULTI v99.47), ARM 32-bit A32 dan Thumb / Thumb-2 (v99.28 sampai v99.30, v99.36, v99.37), API hashing ARM (v99.41), penyelesaian cabang-register `BLR` / `BR` / `BLX` / `BX` (v99.42), relokasi ELF, `DT_RELR`, `GLOB_DAT` / `JUMP_SLOT` (v99.43, v99.44, v99.46), pelacak konstanta Thumb dan A32 (v99.48 sampai v99.50), `IRELATIVE` / ifunc (v99.57), dan penyelesaian vtable `STR` → `LDR` (AArch64 v99.64, A32 v99.73, Thumb / Thumb-2 v99.74; vptr dari argumen belum), peringatan kunci AES tanpa bukti isi di catatan arsip pak (v99.73). **Zstandard dan paket game**: dekoder Zstd murni Python (v99.31), entri Zstd di Unreal `.pak` (v99.32), `.zst` / `.tar.zst` di `--list` / `--extract` (v99.34), dictionary lewat `--dict` (v99.51 sampai v99.53), AES-256 untuk Unreal pak lewat `--aes [GUID:]KUNCI|BERKAS` dengan pemilihan kunci dari GUID pak dan dari isi entri (v99.54 sampai v99.56), pembaca pak yang rusak selalu menjadi `ValueError` (v99.33), dan offset dictionary di luar window ditolak (v99.63). **Disassembler bawaan tanpa `capstone`** (dipakai `--disasm` bila `capstone` tidak terpasang; `capstone` tetap didahulukan): ARM 32-bit A32 dan Thumb (v99.38, v99.39), AArch64 (v99.40), dibandingkan dengan `capstone` 5.0.7 (v99.58, tiga salah decode diperbaiki), Advanced SIMD / NEON, AES / SHA, SM3 / SM4, FCMLA / FCADD, FP16, i8mm, bf16 (v99.59 sampai v99.62, v99.65, v99.66), MTE dan `crc32` (v99.67), PAC data dan nama hint (v99.68), serta **SVE** (v99.69 sampai v99.72: predikat, `ld1` / `st1` kontigu, `ld2` sampai `ld4`, `ldff1` / `ldnf1` / `ldnt1`, aritmetika integer dan FP, konversi FP). Pada v99.72 SVE untuk pertama kali dibandingkan dengan `capstone` 5.0.7: 0 beda teks pada 1,87 juta kata SVE, 0,83 juta kata SVE memori, dan sapuan 3 juta kata seluruh ruang; satu bug `facge` yang salah sejak v99.69 ditemukan dan diperbaiki. Satu-satunya kata yang `capstone` tolak adalah `stgp` (MTE); encoding di sini mengikuti ARM ARM. **Belum**: gather / scatter, `prf*` vektor, `fcmla` / `cdot` SVE, sisa SVE2, dan SME. Hanya petunjuk statis, belum diverifikasi dengan sampel nyata. Tes yang dijalankan ulang di sandbox 30 November 2026: `test_a64_sve.py` (182 cek), `test_a64_pac.py`, `test_a64_mte.py`, `test_a64_fp16.py`, `test_a64_neon.py`, `test_a64_v9958.py`, `test_a64_vtable.py`, `test_zstd_window.py`, dan `test_pak_aes.py` (baru, 49 cek), `test_a32_vtable.py` (baru, 14 cek langsung pada `_a32_scan_word`), dan `test_thumb_vtable.py` (baru, 18 cek langsung pada `_thumb_scan`), dan `test_arm32_elf.py` (baru, ELF ARM 32-bit sintetis utuh untuk A32 dan Thumb lewat `_relab_multi`, 11 cek + fuzz 600 ELF rusak), semuanya 0 beda / 0 galat; tes yang butuh `capstone` tidak dijalankan di sana.
- **Akurasi:** jawaban agen berformat terstruktur (ringkasan, arsitektur, perilaku beserta bukti, IOC, risiko, yang tidak pasti, langkah lanjut), dan klaim penting wajib menyebut bukti dengan label `TERBUKTI` atau `DUGAAN`. Kartu hasil menaruh triase di atas dan tafsiran agen di bawah.
- **Folder:** `/rea <folder>` mengemas folder (tanpa symlink atau junction Windows) jadi satu zip di `rea-input`. Triase folder berperingkat dan menandai duplikat. Folder kosong atau terlalu besar ditolak dengan pesan jelas.
- **Pengerasan (v94):** isi sampel diperlakukan sebagai data tidak tepercaya. Teks triase (URL, nama, hasil dekode, info versi) dibungkus penanda `<<<DATA_SAMPEL_TIDAK_DIPERCAYA_...>>>` di tugas agen, dengan instruksi melaporkan, bukan menuruti; penanda palsu di dalam sampel dinetralkan dan karakter kontrol dibuang. Keluaran laporan disanitasi (karakter kontrol dan pembalik arah teks diganti `?`). Regex triase dibatasi supaya file besar berisi huruf berurutan tidak membuat triase macet (ReDoS pada versi lama). Riwayat Iris untuk `/rea` hanya memuat hash, jenis, dan skor, tanpa string dari sampel. Kartu hasil bisa memuat baris "Peringatan: sampel berisi instruksi yang diabaikan." bila agen menemukan teks mirip perintah di dalam sampel.
- **Ekstraksi payload (opsional):** dengan `REA_CARVE=1`, payload tertanam disalin ke `rea-input\carved`. Bawaan mati karena bisa memicu Windows Defender.
- **Laporan:** bagian skor dan PERHATIAN tidak lagi terpotong di kartu `/rea cepat` (versi muat-anggaran), sedangkan berkas laporan memuat versi penuh. Kartu hasil memuat sampai `REA_MAX_CHARS` karakter; laporan penuh ditulis ke `rea-reports/rea-<tanggal>-<jam>.md` dan path-nya ditempel di akhir kartu. Hasil tampil sebagai kartu mentah tanpa ceritaan ulang oleh Iris.
- **Pembersihan:** setiap `/rea` yang menyalin file menghapus berkas lama di `rea-input`, termasuk subfolder `carved` (lebih dari `REA_KEEP_DAYS`). Triase tetap berjalan walau `HERMES_SANDBOX=0` (file tidak disalin dan tidak ada carve di lokasi sumber).

> **Anggap hasilnya petunjuk, bukan temuan.** Triase murni statis: tanpa dekompilasi, emulasi, atau jaringan, dan "indikasi kemampuan" hanya petunjuk dari nama API (program sah juga memakainya; IP bisa saja nomor versi). Laporan agen pernah memuat klaim yang saling bertentangan pada file yang diuji. Verifikasi dengan sumber atau hash (mis. VirusTotal) sebelum menyimpulkan. Laporan berisi analisis berkas pribadimu, jadi jangan masukkan `rea-reports/` ke repositori.

Batas: tidak ada dekompilasi, emulasi, atau parsing resource DEX; deteksi XOR hanya satu byte pada 4 MB pertama; imphash varian Iris bisa berbeda dari `pefile`; konstanta kripto ikut memicu aturan "string ransomware + API kripto", jadi installer sah yang memakai AES bisa bernilai lebih tinggi; VBA terkompresi di OLE2 bisa menyembunyikan sebagian pola makro; arsip 7z dan RAR hanya dikenali jenisnya; file di atas 32 MB hanya dipindai bagian awalnya; sandbox tanpa jaringan membuat alat yang perlu unduhan gagal; seret-lepas ke overlay baru ada sejak v99 dan belum diuji di PC. RE Lab (v98) hanya untuk PE x86 / x64: penemuan fungsinya heuristik tanpa graf alir kontrol, fungsi yang hanya dipanggil lewat pointer atau vtable bisa terlewat, dan PE berkemasan (mis. UPX) memberi hasil minim karena kode aslinya belum terbuka. Status uji ada di [Status pengujian](STATUS.md#status-pengujian).

---

## Konteks dan widget HUD

Kode: `ctx.js` (renderer) dan `ctx-main.js` (main), sejak v134 *(belum dites penuh di overlay)*. Semua bisa dimatikan lewat `/widget`.

- **Kartu:** jam dan cuaca (Open-Meteo, tanpa kunci API; lokasi diisi dengan nama kota, koordinat desimal `-7.95, 110.35`, atau derajat-menit-detik seperti `8°00'19.9"S 110°32'36.5"E`, arah N/S/E/W atau U/S/T/B; v238, nama tempat dari koordinat v239), agenda berikutnya (manual dan file `.ics`), tugas dengan tenggat, lagu yang diputar dengan tombol media, aplikasi aktif (opsional), dan penyimpanan dan jaringan (v215: ruang bebas drive dan latensi server / internet, `/widget disk`).
- **Interaksi pintar:** pengingat agenda (10 menit sebelum dan saat mulai), tenggat tugas, ringkasan pagi, peringatan hujan, baterai lemah atau penuh, nudge istirahat (opsional), dan konteks perangkat yang bisa ikut ke pertanyaan chat (opsional, bawaan mati).
- **Pembaruan widget (v251 sampai v256):** kartu **Cuaca** menampilkan umur data (`Diperbarui HH:MM`), tanda ⚠ di chip dan baris merah bila refresh gagal atau data lebih tua dari 75 menit, tombol **Perbarui cuaca**, prakiraan 12 jam ke depan (tiap 2 jam, dengan batang peluang hujan), jam hujan berikutnya, matahari terbit dan terbenam, serta UV; peringatan hujan kini hanya berbunyi bila peluang 60 persen atau lebih diperkirakan dalam sekitar 6 jam. Kartu **Sistem** menampilkan baris Server Iris dan waktu respons tiap layanan (`🐢 lambat` mulai 1,5 detik). Chip **Timer** muncul selama `/timer` atau `/pomodoro` berjalan (hitung mundur, bilah kemajuan, +5 menit, batalkan) dan menggantikan kapsul melayang selama chip itu tampil. Chip **Iris** menunjukkan tiga titik status layanan sekilas dan membuka kartu Status Iris. Chip **Lagu** menampilkan bilah posisi, dan chip **Aplikasi** menampilkan bilah menuju pengingat istirahat berikutnya. Kartu Agenda punya tombol **Muat ulang** untuk berkas `.ics`. Chip baru dihidupkan atau dimatikan dengan `/widget timer` dan `/widget iris`. Tidak ada host baru: data per jam, matahari, dan UV datang dari Open-Meteo yang sama, dan waktu respons diukur `server.py` ke layanan lokal.
- **Privasi:** pembaca aplikasi aktif hanya mengambil NAMA PROGRAM (mis. `chrome`), bukan judul jendela atau isinya, dan bawaan mati. Pembaca lagu mengambil judul, artis, dan status dari kontrol media Windows. Cuaca hanya mengirim nama kota atau koordinat ke dua host Open-Meteo. Bila lokasi diisi lewat koordinat, lat dan lon yang sama juga dikirim ke `nominatim.openstreetmap.org` (OpenStreetMap) untuk mencari nama tempatnya (v239); gagal atau lambat (batas 5 detik) = judul kartu tetap berupa angka koordinat dan cuaca tetap tampil. Nama kota yang diketik tidak dikirim ke Nominatim. File `.ics` dibaca di main.js tanpa jaringan, dan path-nya tidak datang dari renderer. Data tugas, agenda, dan catatan waktu hanya di localStorage `iris.ctx`.
- **Tata letak (v175 sampai v198):** kartu menghindari menu, popover, bubble, palet `Ctrl+K`, bar input, dan panel `/chrome` (v238: kartu detail seperti cuaca ikut turun di bawah bubble ucapan, tidak lagi menimpanya); bila tidak muat, kartu dipangkas atau minggir sementara, bukan menimpa.
- Pembaca program dan media hanya untuk Windows; cuaca dan kalender tetap jalan di sistem lain.

## Animasi klip VRMA

Selain gerak prosedural (napas, kedip, tatapan), Iris memutar klip `.vrma` dari folder `assets/animations/`. Daftar klip dan tag-nya dibaca dari `assets/animations/clips.json` saat overlay dimuat; `idle_loop.vrma` tetap menjadi animasi dasar. Klip dicek lewat `/animasi`; gerakan prosedural (bukan klip) dicek lewat `/gerakan`.

**Klip yang ada** (durasi diukur dari berkas)

| Klip | Durasi | Menggerakkan | Tag emosi (`clips.json`) |
|---|---|---|---|
| `angguk` | 1,5 dtk | kepala, leher | `happy`, `neutral`, `idle` |
| `geleng` | 1,7 dtk | kepala, leher | `angry`, `sad` |
| `miring` | 2,2 dtk | kepala, leher | `surprised`, `shy`, `neutral`, `happy`, `idle` |
| `tunduk` | 2,6 dtk | kepala, punggung, dada | `sad`, `shy`, `neutral`, `idle` |
| `hormat` | 3,2 dtk | seluruh badan | `sad` |
| `melambai` | 3,6 dtk | badan atas, lengan | `happy` |
| `tari_ceria` | 9 dtk | seluruh badan | kosong (hanya lewat frasa, timer, sentuhan) |
| `dagu` | 10 dtk | badan atas, lengan | kosong (pose berpikir) |
| `pose_sedih` | 2,6 dtk | kepala | `sad` (v159) |
| `pose_kesal` | 1,7 dtk | kepala, leher | `angry` (v159) |
| `pose_miring_malu` | 2,2 dtk | kepala, leher | `shy` (v159) |
| `lihat_kiri_kanan` | 8 dtk | kepala menoleh | `idle`, `big` (v159) |
| `lompat_gembira`, `pose_kemenangan` | 9 dtk | seluruh badan, kedua lengan naik | kosong, `big`: frasa dan tugas `/agen` panjang (v159) |
| `mengantuk` | 8 dtk | kepala, bahu | kosong, `big`: frasa (v159) |
| `menunjuk_depan` | 3,6 dtk | lengan kanan, tangan | kosong: frasa (v159) |
| `pose_melambaikan_kecil`, `membungkuk_sopan` | 3,6 dtk, 3,2 dtk | varian `melambai`, varian `hormat` | kosong: frasa (v159) |
| `duduk_iris` | 17 dtk | seluruh badan, kaki | kosong, tidak pernah acak; dipakai `/duduk` sejak v156 (ditahan di detik 6, v158); bila berkas ini tidak ada, `duduk_santai` jadi cadangan |

**Kapan klip diputar**

- **Saat kalimat mulai diucapkan.** Frasa dicek dulu (contoh: "halo" → `melambai`, "maaf" → `hormat`, "terima kasih" → `tunduk`, "hore" atau "berhasil" → `tari_ceria`, "jangan" atau "salah" → `geleng`, "iya" atau "oke" → `angguk`, "mungkin" atau "sebentar ya" → `dagu`, beserta padanan Jepangnya). **v159:** "halo" juga bisa memutar `pose_melambaikan_kecil` (acak), "hore" atau "berhasil" bergantian antara `tari_ceria` dan `lompat_gembira`, "menang", "juara", "hebat banget", "おめでとう" → `pose_kemenangan`, "mohon maaf" atau "terima kasih banyak" → `membungkuk_sopan`, "ngantuk" atau "mau tidur" → `mengantuk`, "coba lihat" atau "perhatikan" → `menunjuk_depan`. Tugas `/agen` yang selesai lama memilih acak di antara `tari_ceria`, `lompat_gembira`, dan `pose_kemenangan`. Klip baru hanya terpakai bila `clips.json` belum mencantumkannya (entri `clips.json` menang), dan klip yang berkasnya tidak ada dilewati. Bila tidak ada frasa yang cocok, gerbang emosi memilih klip yang tagnya sama dengan emosi kalimat; peluang bergerak per kalimat 0,8 (netral) sampai 1 (kaget). Kalimat galat tidak memicu klip.
- **Saat diam.** Klip bertag `idle` diputar tiap 4 sampai 10 detik. Butuh saklar **Gerakan acak** di Pengaturan menyala.
- **Interaksi.** Sentuh kepala atau badan (`miring`, `tunduk`), sentuh lengan (`angguk`, `miring`), sentuh tangan (`melambai`, `angguk`), klik acak pada karakter, timer selesai (`tari_ceria`), tugas agen mulai (`dagu`), dan sapaan saat Iris muncul (`melambai`).
- **Jeda.** Minimal 1,5 detik antar klip, dan klip bertanda `big` paling cepat tiap 20 detik. Klip yang sama tidak diulang berturut-turut. Klip yang sedang jalan tidak disela.

**Format `clips.json`**

```json
{
 "angguk": { "file": "angguk.vrma", "emo": ["happy", "neutral", "idle"], "big": false, "speed": 1, "fi": 0.35, "fo": 0.45 }
}
```

| Kunci | Arti |
|---|---|
| `file` | nama berkas di `assets/animations/` |
| `emo` | emosi yang boleh memicunya: `happy`, `sad`, `angry`, `surprised`, `shy`, `neutral`, dan `idle` (gerak saat diam). Emosi tambahan ikut induknya: `tease`, `smug`, `excited` → `happy`; `worried` → `sad`; `confused` → `surprised`; `sleepy` → `neutral`. Kosong = hanya lewat frasa, sentuhan, atau `playClip('nama')` |
| `big` | klip besar, dibatasi jedanya (20 detik) |
| `speed` | kecepatan putar |
| `fi`, `fo` | detik masuk dan keluar (crossfade) |
| `auto` | opsional: `false` mematikan tag otomatis, `true` menggabungkan tag otomatis dengan `emo` |

Aturan tag: entri yang sudah punya `emo` dipakai **apa adanya**. Entri tanpa `emo` (atau dengan `"auto": true`) memakai tag otomatis berdasarkan nama berkas (daftar `CLIP_AUTO` di `app.js`). Berkas bernama `angguk`, `dagu`, `geleng`, `hormat`, `melambai`, `miring`, `tari_ceria`, atau `tunduk` yang belum ada di `clips.json` ikut dimuat otomatis (matikan dengan `CLIP_DISCOVER = false`). `duduk_iris` dan `idle_loop` tidak pernah masuk pilihan acak. Nama yang dipakai kode punya alias: `mikir` → `dagu`, `greet` → `melambai`, `cheer` → `tari_ceria`.

**Menyetel di `renderer/app.js`:** `GATE` (peluang dan jeda), `IDLE_MIN` dan `IDLE_VAR` (jeda idle), `PHRASES` dan `PHRASE_CFG` (frasa pemicu), `TOUCH_CLIP` (klip untuk sentuhan). Uji di konsol (`Ctrl+Alt+D`): `clips()` daftar klip yang termuat, `playClip('tari_ceria')`, `phraseTest('hore')`. Saat dimuat, konsol mencetak "Klip VRMA aksi siap" beserta tag tiap klip, dan menyebut berkas yang gagal dimuat.

**Reaksi ke kejadian sistem (v125, belum dites di overlay).** Iris memakai klip yang sudah ada untuk bereaksi pada: tugas `/agen` selesai (`angguk`; `tari_ceria` bila tugas berjalan 45 detik atau lebih) atau gagal (`geleng` / `tunduk`), hanya untuk tugas yang berjalan sedikitnya 8 detik; layanan (VOICEVOX, 9Router, Hermes) mati (`tunduk` / `miring`) dan hidup lagi (`angguk`), dan VOICEVOX yang sengaja tidur tidak dihitung; serta RAM mencapai 90% (`miring` / `dagu`). Ada efek emoji kecil, dan klip yang tidak ada dilewati. Reaksi tidak jalan saat tidur, mode fokus, mengintip, tab tersembunyi, atau ada klip lain yang sedang main, dengan jeda 6 detik antar reaksi dan jeda tersendiri per kejadian (15 detik untuk tugas, 60 detik untuk layanan, 5 menit untuk RAM). Matikan di Pengaturan, "Reaksi ke kejadian sistem" (`SET.sysReact`). Uji dari konsol DevTools: `sysReact('taskDone', true)`, dengan kejadian `taskDone`, `taskDoneLong`, `taskFail`, `svcDown`, `svcUp`, `ramHigh`.

> **Catatan.** Entri di `clips.json` yang berkasnya tidak ada tetap dicoba dimuat dan mencatat galat 404 di konsol; hapus entrinya. Perubahan 11 November 2026 lolos `node --check` dan belum diuji di overlay.

---

## Mini-browser `/chrome`

Panel browser kecil di samping karakter dengan **sepuluh slot akun** yang masing-masing punya sesi login terpisah. Panel berjalan di proses terpisah dan tanpa akses ke fungsi Electron.

| Perintah | Fungsi |
|---|---|
| `/chrome 1` sampai `/chrome 10` | Ganti ke akun nomor itu dan buka link awalnya |
| `/chrome` | Buka akun terakhir |
| `/chrome <nama>` | Sama, memakai nama akun |
| `/chrome 3 https://situs.com` | Akun 3 dengan alamat lain |
| `/chrome sembunyi` | Sembunyikan panel, tab tiap akun tetap hidup (juga `Ctrl+Alt+W`). Tombol – di bilah panel tidak lagi menyembunyikan, lihat baris berikutnya |
| `/chrome tutup` | Tutup panel dan buang **semua** tab, termasuk yang tersembunyi dan yang sedang memutar musik; tugas web yang berjalan dibatalkan (hemat RAM). Sama dengan tombol – dan ✕ di bilah panel dan di pil akun (sejak v123, 30 November 2026) |
| `/chrome reset` | Buang semua tab; semua pil kembali ke link awal (login tetap tersimpan) |
| `/chrome besar`, `kecil`, `ukuran` | Ukuran panel (besar = 640x720; `ukuran` bolak-balik). Ukuran bebas: tahan tombol ⤡ di pojok panel lalu geser |
| `/chrome ke <alamat\|kata>` | Buka alamat di panel yang terbuka (kata biasa = cari di Google) |
| `/chrome <alamat>` | Buka alamat itu di akun terakhir |
| `/chrome daftar` atau `/akun` | Tampilkan semua slot |
| `/chrome mundur`, `maju`, `muat`, `beranda` | Navigasi (juga `Alt+←`, `Alt+→`, `F5`) |
| `/chrome ram` | RAM dan CPU renderer panel, GPU, dan total proses |
| `/chrome elemen` | Daftar elemen yang terlihat (uji jembatan baca-saja) |
| `/chrome jembatan` | Status jembatan baca-saja |
| `/akun nama <nomor\|nama> <nama baru>` | Ganti nama akun (login tetap tersimpan) |
| `/akun tambah <nama> [link]` | Buat akun di slot kosong pertama |
| `/akun link <nomor\|semua> <url\|baru>` | Ganti link awal |
| `/akun hapus <nama>` | Hapus akun beserta sesi loginnya |

Fitur panel:

- Tab diparkir untuk hemat RAM (maksimal 3 hidup), dan panel otomatis ditutup bila kualitas gambar turun ke `hemat`
- Pil akun di dock untuk berganti akun dengan satu klik
- Bilah alat melayang (mundur, maju, muat ulang, beranda, host, – dan ✕ yang sama-sama menutup semua tab), sudut membulat, dan animasi meluncur masuk dan keluar
- Panel pindah ke sisi seberang otomatis bila ruang di satu sisi tidak cukup
- Menu dan popover bergeser supaya tidak tertutup panel

Nama akun: huruf kecil, angka, `-` atau `_`, maksimal 20 karakter, dan tidak boleh sama dengan kata perintah.

---

## Jembatan baca-saja untuk Hermes

Memungkinkan Hermes membaca isi panel mini-browser (tanpa mengklik atau mengisi apa pun). **Mati secara bawaan.**

- Nyala hanya kalau `IRIS_WEB_BRIDGE=1` **dan** `COMPANION_TOKEN` terisi
- Mendengar hanya di `127.0.0.1` (port bawaan 8767), hanya metode `GET`, permintaan berheader `Origin` ditolak, token dibandingkan timing-safe, batas laju 30 permintaan per 10 detik
- Isian formulir tidak pernah dikirim (hanya nama isian dan penanda apakah itu password), URL dikirim tanpa query dan hash
- Semua hasil bertanda `untrusted: true`: isi halaman adalah data, bukan perintah

| Rute | Isi |
|---|---|
| `/web/state` | Akun aktif, URL tanpa query, judul, status memuat |
| `/web/text?max=N` | Teks halaman (bawaan 8000, maksimal 20000 karakter) |
| `/web/elements` | Sampai 120 elemen terlihat (tag, teks, `href`, posisi) |
| `/web/shot` | Screenshot panel (JPEG, lebar maksimal 1000 px) |

Klien: `python3 backend/iris_web.py state | text [maks] | elements | shot [berkas.jpg]`.

> Risiko injeksi prompt tetap ada begitu Hermes membaca halaman akun yang sudah login. Pakai akun uji dulu dan jangan nyalakan jembatan ini permanen sebelum kamu mengujinya.

---

## Kemampuan Hermes Agent

Hermes Agent berjalan di WSL2 dan menjadi "tangan" Iris lewat `/agen`.

| Area | Kemampuan |
|---|---|
| Terminal dan sistem | Perintah bash di WSL dan PowerShell di Windows, proses latar, cron |
| File dan disk | Baca, tulis, cari isi file, analisis penggunaan disk |
| Kode | Menulis dan menyunting kode, menjalankan build dan tes, operasi git |
| Browser | Mengendalikan Chrome lewat Chrome DevTools Protocol |
| Web dan riset | Pencarian web (backend Exa), ekstraksi halaman, pencarian paper di ArXiv, riset multi-sudut |
| Dokumen dan media | PDF, Word, Excel, PowerPoint, transkrip YouTube, analisis gambar |
| Data | SQLite, JSON, CSV, Airtable |
| Integrasi | Telegram, Notion, Google Workspace |
| Skill kustom (40+) | Mis. `deep-research`, `academic-writer`, `excalidraw`, `oss-forensics`, `laptop-storage-analyzer`, dan `isi-form-otomatis`; dimuat per tugas |

Laporan Hermes ditampilkan apa adanya di kartu "Hasil tugas". Iris menyampaikannya secara netral dan bersumber, dan hanya menyatakan berhasil bila laporan Hermes jelas menyatakannya.

> **Catatan Hermes di Docker.** Setelah `systemctl --user restart hermes-gateway`, tunggu `http://127.0.0.1:8642/health` menjawab (bisa puluhan detik) sebelum mengirim `/agen`; tugas yang terlalu cepat gagal dengan "Hermes tidak aktif" atau `runtime_draining`. Kontainer dibuat saat tugas pertama dan bisa berhenti sendiri setelah jeda (bawaan 300 detik; satu pengamatan 10 November 2026 menunjukkan kontainer masih hidup setelah 31 menit, jadi jangan mengandalkan angka ini). **Setelah mengubah `docker_volumes`, restart gateway lalu hapus kontainer lama** (`docker ps`, lalu `docker rm -f <nama>`): mount baru tidak berlaku untuk kontainer yang sudah ada.

> **Tombol Stop.** Dengan `HERMES_STREAM=1`, Iris memanggil `POST /v1/runs/{id}/stop` di Hermes sebelum menutup koneksi. Diuji 7 November 2026: Hermes menjawab HTTP 200 `stopping`, status tugas `cancelled`, dan file baru berhenti terbentuk. Berhentinya tidak seketika (satu langkah yang sedang berjalan bisa selesai dulu), dan kegagalan memanggil stop hanya dicatat di terminal tanpa mengganggu pembatalan di sisi Iris. Dengan `HERMES_STREAM=0` (bawaan), Stop hanya memutus koneksi dan agen di Hermes tetap berjalan (terukur 7 November 2026). Periksa dengan [`scripts/cek-stop-hermes.py`](../scripts/cek-stop-hermes.py), atau ukur perilaku tanpa stop dengan [`scripts/cek-cancel-hermes.py`](../scripts/cek-cancel-hermes.py) (jalankan dari folder proyek, mis. `.\.venv\Scripts\python.exe scripts\cek-stop-hermes.py`; `cek-cancel-hermes.py` punya opsi `--skip-health`).

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="PERINTAH.md">← Perintah</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="KONFIGURASI.md">Konfigurasi →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
