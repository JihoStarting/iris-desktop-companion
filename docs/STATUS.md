<p align="center"><img src="img/hdr/status.svg" width="100%" alt="IRIS dokumentasi, Status"></p>

# Status pengujian dan rencana

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <a href="PERINTAH.md">03 Perintah</a> &nbsp;·&nbsp;
  <a href="PANDUAN.md">04 Panduan</a> &nbsp;·&nbsp;
  <a href="KONFIGURASI.md">05 Konfigurasi</a> &nbsp;·&nbsp;
  <a href="PELUNCUR.md">06 Peluncur</a> &nbsp;·&nbsp;
  <a href="ARSITEKTUR.md">07 Arsitektur</a> &nbsp;·&nbsp;
  <a href="STRUKTUR.md">08 Struktur</a> &nbsp;·&nbsp;
  <a href="KEAMANAN.md">09 Keamanan</a> &nbsp;·&nbsp;
  <b>10 Status</b> &nbsp;·&nbsp;
  <a href="PEMECAHAN-MASALAH.md">11 Pemecahan masalah</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a>
</sub></p>
<!-- iris-docs-nav:end -->

---

## Status pengujian

Legenda: **Lulus** = dicoba dan berfungsi di PC pengembang · **Sebagian** = ada bukti, tetapi ada bagian yang belum terbukti · **Belum diuji** = ditulis dan lolos pemeriksaan sintaks atau uji di lingkungan penulis kode, belum dicoba di overlay. Fitur bertanda **Belum diuji** sebaiknya dianggap eksperimental.

### Belum lulus uji penuh

| Area | Status | Catatan |
|---|---|---|
| Restrukturisasi kode ke `backend/`, `electron/`, `renderer/` (Fase C, 18 Desember 2026) | Sebagian | Server dan overlay jalan normal dari lokasi baru dan peluncur yang dibangun ulang berfungsi. Tes di `tests/` lulus kecuali empat tes ujung ke ujung WebSocket di `test_approval_gate.py` (24 dari 28 lulus); penyebabnya belum dibandingkan dengan `main`. Belum digabung ke `main`. |
| Referensi API (`docs/API.md`), variabel `.env` tambahan, dan tabel alias (14 Desember 2026) | Sebagian | Dibuat dengan membaca kode: saluran IPC di `preload.js` dicocokkan satu per satu dengan `ipcMain.handle` / `ipcMain.on` / `webContents.send` (28 / 15 / 15, tanpa selisih), jenis pesan `/ws` dari percabangan `ws_endpoint`, nilai bawaan variabel dari `os.getenv`. Tidak ada kode yang dijalankan. Bentuk muatan beberapa pesan balikan (`segment`, `approval`, `make_doc_result`) hanya dirinci sebagian karena field lengkapnya tersebar di banyak fungsi; periksa `server.py` sebelum bergantung padanya |
| `/uji pc` (v161), `example_plugin.py` v161 (`detect()` memeriksa header, `inspect()` mendaftar entri, helper `_aman()`), dan `rea_samples.buat_pck` | Sebagian | `test_example_plugin.py` (28 cek: arsip DEMO normal / kosong / terpotong / jumlah palsu / panjang bohong, mode STRICT dan non-STRICT, `_aman()` terhadap `..`, path absolut, huruf drive, nama perangkat, UTF-8 rusak, serta tata letak PCK sintetis) lulus; `/uji pc` diuji dengan Node memakai stub localStorage (centang, batal centang, nomor di luar rentang, reset). Belum dijalankan di overlay. Tata letak PCK ditulis dari pemahaman spesifikasi Godot 3 (format 1), belum dibandingkan dengan PCK game nyata. Tambahan terbaru di `example_plugin.py` (`_unik()` untuk nama bentrok tanpa membedakan huruf besar-kecil, saklar `STRICT`, `MAX_BARIS_INSPEKSI`, nama perangkat `COM¹` / `COM²` / `COM³` / `LPT¹` / `LPT²` / `LPT³`) dibaca dari kode; belum ada tes yang diunggah untuk bagian itu |
| Terjemah layar (OCR): Jepang, Inggris, Auto, suara, pratinjau besar, tombol berhenti | Sebagian | Jepang terbukti membaik lewat screenshot nyata (8 November 2026): 42 dari 62 blok diterjemahkan tanpa teks sampah "0000"; paragraf pembuka besar masih Jepang dan ada potongan yang menumpuk. Pil bahasa di menu lulus. Mode Inggris dan Auto baru diuji dengan OCR dan model palsu; suara pembuka dan penutup, penampil besar, tombol berhenti, font Jepang, dan penyaring sampah belum dilaporkan dari overlay. Teks merah, tebal, dan tombol kecil masih terlewat |
| `/ocr` (teks dan Word dari foto, v147) | Belum diuji | Alur server diuji di sandbox dengan tesseract (teks, Word, beberapa gambar, gambar rusak, tanpa teks, path ditolak) dan `tests/test_iris_ocr.py` lulus; docx terbuka di LibreOffice dan python-docx. Belum dicoba dengan winocr, paket bahasa OCR Indonesia Windows, dan overlay asli; akurasi pada foto papan tulis dan buku belum diukur |
| Pelurusan foto kertas di `/pdf scan` dan `/docx scan` (v148) | Belum diuji | `tests/test_iris_deskew.py` (12 tes) lulus di sandbox dengan foto kertas sintetis (diputar, perspektif, tanpa tepi, kertas terpotong tepi foto, gambar kosong atau kecil, tanpa OpenCV); tampilan sebelum dan sesudah diperiksa lewat gambar. Belum dicoba dengan foto kertas nyata dari HP, dengan overlay, atau di PC; ambang deteksi (kontras tepi, sudut 62 sampai 118 derajat, kemiringan maksimal 12 derajat) baru ditala pada data sintetis |
| Alat PDF `/pisah` `/rotasi` `/kompres` `/pdf2img` (v149) | Belum diuji | Lolos `py_compile` dan `node --check` (dicek 10 Desember 2026); belum dijalankan. Uji: PDF beberapa halaman dengan `/pisah 2-3`, `/rotasi kanan 1`, `/kompres tinggi` (bandingkan ukuran), `/pdf2img` dengan dan tanpa `pypdfium2`, serta PDF terenkripsi atau rusak |
| `/kecilkan` dan `/ubah` (v150) | Belum diuji | Lolos `py_compile` dan `node --check`. Uji: satu foto HEIC ke JPG, banyak foto jadi satu `.zip`, `/ubah webp sisi 1200`, dan gambar rusak (dilewati dan dilaporkan) |
| `/konversi` (ubah format Word / PDF / Excel / CSV / TXT) | Belum diuji di overlay | Disambungkan lagi di `server.py` dan `app.js` pada 16 Desember 2026; diuji di sandbox lewat `handle_make_doc` dengan WebSocket tiruan. Uji: lampirkan `.docx` lalu `/konversi pdf` |
| CCTV: hitung kendaraan dan `cctv-alat.js` | Belum diuji di PC | Setelah penggabungan berkas: lolos `node --check`, `cctv-main.js` dimuat dengan Electron tiruan. Uji: tombol `O`, `node cctv-alat.js siapkan`, dan `cek` |
| `/notulen` (v151) | Belum diuji | Lolos `py_compile` dan `node --check`. Uji dengan transkrip `.srt` dulu (tanpa Whisper), lalu audio pendek; rekaman panjang dan tombol berhenti terakhir. Mutu notulen bergantung model |
| `/berkas` (v152) | Belum diuji | Lolos `py_compile` dan `node --check`. Uji: nama dengan spasi, `di "D:\folder"`, `maks`, lokasi terlarang (harus dilewati), dan tombol Lampirkan lalu `/rangkum` Tombol aksi v154: coba Rangkum pada .pdf / .txt, Notulen pada .mp3, Kompres pada .pdf, Ke PDF dan Kecilkan pada .jpg; belum diuji. |
| `/surat` (v153) | Belum diuji | Lolos `py_compile` dan `node --check`. Uji: keempat jenis, isian berkutip dan bertanda `\|`, dan buka hasilnya di Word untuk memeriksa tata letak satu halaman A4 PDF (v154): diuji di sandbox untuk keempat jenis dan dirender ke gambar (satu halaman A4, kop, rincian bertab, tanda tangan, tembusan rapi); belum diuji di overlay dan di PC dengan reportlab terpasang. Template (v155): logikanya diuji dengan Node memakai stub (`tests/test_surat_template.js`: simpan, pakai, penampung, timpa isian, pdf / word, batas 20, data localStorage rusak); belum diuji di overlay. |
| Pelurusan lanjutan dan mode `scan-gray` / `scan-bw` / `scan-color`, `dicari`, sudut manual (v151) | Belum diuji | Belum ada catatan uji; baru dibaca dari docstring `iris_docs.py` dan `app.js`. Uji dengan foto kertas nyata dari HP |
| `/catat` dan `/todo` (v160) | Belum diuji | `tests/test_catat_todo.js` (44 cek) lulus dengan stub localStorage: tambah, daftar, cari, hapus (satu, beberapa, nomor di luar rentang, semua dengan konfirmasi), centang, bersih, batas 200 / 100 (ditolak, tidak membuang), pemotongan 500 karakter, pembersihan karakter kontrol, data rusak, dan `setItem` yang gagal dilaporkan sebagai gagal. Belum dijalankan di overlay: menu `/` dan `Ctrl+K` menampilkannya, dan teks berisi HTML tampil sebagai teks biasa (dirender lewat `setLinked`, harusnya aman) |
| Klip Animation Pack 2 terhubung (v159: `pose_sedih` / `pose_kesal` / `pose_miring_malu` lewat emosi, sisanya lewat frasa dan `/agen` panjang) | Belum diuji | `tests/test_phrases.js` (27 cek) lulus dengan stub: frasa lama tidak berubah, urutan frasa, larik acak disaring ke klip yang termuat. Klipnya diukur per tulang (kepala saja untuk tiga pose emosi; lengan naik 175 sampai 180 derajat untuk `lompat_gembira` dan `pose_kemenangan`) tetapi belum dilihat di overlay; README paketnya sendiri menyebut belum dipratinjau di VSeeFace, Warudo, Blender, atau Unity. Uji: `/animasi` untuk tiap klip, lalu `phraseTest('kamu menang')` di konsol |
| `/statistik minggu`, pencatatan `/timer` biasa, dan klip duduk cadangan `duduk_santai.vrma` (v158) | Sebagian | `tests/test_focus_week.js` (19 cek) dan `tests/test_sit_clip.js` (16 cek) lulus di sandbox dengan stub; klip dibaca per tulang: `duduk_santai` berdiri, duduk penuh di detik ~3 sampai ~14, lalu berdiri lagi, jadi ditahan di detik 6, bukan di bingkai terakhir. Belum dilihat di overlay: apakah pose duduknya pas di tepi jendela, dan peralihan masuk (0 sampai 3 detik) terasa wajar |
| Jawaban Iris soal isi terjemahan (tidak boleh mengarang) | Belum diuji | Belum terbukti dengan model sungguhan; pernah mengarang isi halaman |
| `/rangkum`: bacaan halaman dan injeksi (v81) | Sebagian | Lulus di overlay. Hanya teks DOM utama yang terbaca (PDF viewer, iframe, dan konten malas tidak); perilaku model terhadap injeksi di halaman belum terbukti |
| Tombol putar suara pada ucapan otomatis (v89) | Belum diuji | Uji: `/sapa sekarang`, `/funfact`, `/jam`, buka chat, lalu klik ikon speaker di kotaknya |
| Mini-browser fase 4 (pil akun, hemat RAM, tab diparkir) | Belum diuji | Belum dites di Electron asli |
| Jembatan baca-saja untuk Hermes | Belum diuji | Kode ada; belum ada skill Hermes yang memakainya |
| Tugas `/agen` ringan terasa lambat | Terbuka | Penyebab belum dipastikan |
| Bubble dengan lampiran dekat tepi atas layar | Belum diuji | |
| `/rea` v82 dan v83 (bedah satu file lewat Hermes, hasil kartu mentah) | Sebagian | Alur ujung ke ujung berjalan di overlay (10 November 2026): laporan keluar sekitar 4,5 menit untuk file 496 KB, penyebab lambat belum diketahui. Laporan agen memuat klaim yang saling bertentangan, jadi anggap petunjuk. Kartu mentah (v83) belum diuji di server asli |
| `/rea` v91 sampai v93 (triase lokal, mode `cepat` / standar / `dalam`, folder, laporan penuh, carve, draf YARA) | Belum diuji | Lolos `py_compile`, `node --check`, dan tes fungsi di lingkungan penulis kode. Belum diuji di overlay dengan Hermes asli; tampilan kartu 9000 karakter, kecepatan `/rea cepat` pada file besar, dan pengiriman `/rea cepat <folder>` dari `index.html` belum diverifikasi |
| `/rea` v94 (ReDoS dan injeksi prompt ditutup; impor ELF, PDF, OLE2, RTF, LNK, skrip, delay-import, overlay, checksum PE, konstanta kripto, ATT&CK) | Belum diuji | Lolos uji sandbox: ReDoS lama vs baru diukur (file 3 MB: macet lebih dari 120 detik jadi 0,8 detik), sampel sintetis, PE asli, ELF `/bin/ls`, `--json` valid, folder dengan symlink loop. `server.py` baru diimpor dengan stub. Belum diuji di PC dengan Hermes; parsing delay-import belum bertemu sampel nyata; skor tetap petunjuk, bukan vonis |
| `/rea` v95 sampai v97 (`rea_extract.py`, `rea_binary.py`, penguatan triase) | Belum diuji | Sintaks dan uji asap lulus di lingkungan penulis kode; `rea_extract.py` dan `rea_binary.py` belum disertakan di repositori. Penomoran v95 sampai v97 di kode berbeda dari spesifikasi REA |
| `/rea` v98 "RE Lab" (peta panggilan API per fungsi, xref string, anti-analisis, API hashing, stack string; hanya PE x86 / x64) | Belum diuji | Lolos `py_compile` dan uji sandbox di lingkungan penulis kode: 4 PE asli (251 sampai 302 fungsi, skor tetap rendah) dan PE sintetis (rantai injeksi, syscall langsung, API hashing, dan stack string terdeteksi). Belum diuji di overlay dengan Hermes asli, belum pada malware nyata, dan tanpa korpus regresi. Jalur `capstone` untuk `--disasm` baru dijalankan sekali pada PE asli (`w64.exe`) di lingkungan penulis kode pada 19 November 2026. Sambungan ke `/rea` ada sejak v99 (baris di bawah); dampak baris RE Lab pada batas `REA_MAX_CHARS` belum diukur |
| `rea_triage.py` v99.21 sampai v99.74 (SerializedFile Unity, RE Lab ELF / Mach-O ARM dan AArch64, Zstd, AES-256 Unreal pak, disassembler AArch64 / ARM 32-bit bawaan) | Sebagian | Di sandbox (30 November 2026): `test_a64_sve.py` 182 cek, `test_a64_pac.py`, `test_a64_mte.py`, `test_a64_fp16.py` (fuzz 600.000 kata masing-masing), `test_a64_neon.py` (fuzz 400.000 kata), `test_a64_v9958.py`, `test_a64_vtable.py`, `test_zstd_window.py`: 0 beda dan 0 galat. Perbandingan dengan `capstone` 5.0.7 (0 beda teks di SVE) dikutip dari catatan penulis kode, tidak diulang di sandbox karena `capstone` tidak terpasang. Tes baru `test_pak_aes.py` (49 cek, pak sintetis v3 / v7 / v8: vektor AES FIPS-197, pemilihan kunci lewat GUID dan isi entri, indeks terenkripsi, Zstd, fuzz 300 pak rusak) lulus; tes pak lama yang disebut docstring tidak ikut diunggah. Belum dites di PC dan belum dengan sampel nyata |
| `/rea xref` dan `/rea disasm` (v99) serta seret-lepas file ke overlay | Belum diuji | Lolos `py_compile` dan `node --check`. Di lingkungan penulis kode: `rea_api` xref dan disasm pada PE asli (`w64.exe`, jalur hex dan jalur `capstone`), `handle_agent_task` dijalankan dengan stub (hasil jadi kartu, catatan riwayat tanpa isi sampel, path UNC, file tidak ada, dan argumen salah ditolak tanpa sampai ke Hermes), serta pengurai perintah di `index.html` dengan stub. Belum diuji di overlay, belum di Windows dengan path nyata, dan jendela yang tembus-klik belum terbukti menerima seretan |
| Terjemah layar pilih area (v90), area kecil diperbesar, terjemahan menempel, dan ulangi area terakhir (v99) | Belum diuji | Lolos `node --check`. Rumus perbesaran, filter gambar tempelan, dan alur `/terjemah ulang`, `tutup`, `tempel`, serta jalur gagal-tempel ke penampil besar diuji dengan stub; jendela pilih area, jendela tempelan, `Ctrl+Alt+Y`, ketepatan posisi di layar berskala DPI lain atau banyak monitor, dan hasil OCR pada area yang diperbesar belum diuji di Electron asli |
| Perbaikan 13 November (v91): daftar putih `app://`, `_SECRET_RE`, regex fakta game, CSS chip | Belum diuji | Lolos `node --check`, `ast.parse`, dan harness terpisah untuk daftar putih dan kedua regex. Belum dijalankan di PC; bila ada berkas sah yang tertolak, terminal Electron mencetak barisnya. Fakta game yang sudah salah di `iris-history.json` tidak dibersihkan otomatis: hapus kunci `facts` di berkas itu |
| Pengerasan dan perbaikan v101 (19 November 2026): pemeriksaan pengirim IPC, mikrofon saja, sesi `iris-aux`, nama berkas aman, `iris_web.py` (`shot`, allowlist elemen, batas balasan), batas piksel terjemah layar, tebakan negatif dan deteksi bocor jawaban di `/tekateki`, peringatan `COMPANION_HOST` | Belum diuji | Lolos `node --check` dan `ast.parse`. Di sandbox lulus: `harden()` (kolom `shot`, allowlist elemen, nonce, href `javascript:`), `cocok()` (`bukan api`, `ga mungkin api`, `api atau air`, `tidak api`, `not api` ditolak; `api`, `koin logam`, `coin` tetap benar), `parse_teka()` ("Kecil tapi bisa membakar hutan" untuk `api` kini lolos, "sapunya" untuk `sapu` ditolak), dan `decode_data_url()` (gambar 49 juta piksel ditolak). Belum dites di PC: mikrofon tetap berfungsi, ekspor percakapan, jendela pilih area, tempelan, dan penampil gambar di sesi `iris-aux`, serta tombol salin / buka gambar |
| Tampilan v102 sampai v107: Command Deck, Iris Aura, Command Palette `Ctrl+K`, monitor sistem `/sistem`, HUD tidak menimpa bubble / panel / bar input, bubble tertimpa palet disembunyikan dulu | Belum diuji | Dibaca dari kode `index.html` dan `app.js`; belum dijalankan. Uji: `Ctrl+K` (pencarian, `Tab`, `Esc`, `Enter` pada hasil kosong), `/sistem` lalu cek angka CPU / RAM di Task Manager, `/aura mati`, dan palet di layar kecil atau saat panel `/chrome` terbuka. `sysStats` butuh `main.js` dan `preload.js` yang sama-sama baru |
| Kartu izin dan konfirmasi dua klik (v104 / v106), jeda aktif 1,4 detik | Belum diuji | Menggantikan baris "aktif setelah 0,7 detik". Uji: klik pertama hanya mengubah label, klik kedua dalam 5 detik menjalankan, dan satu klik tidak pernah cukup |
| Lantai kualitas WebGL (v106: konteks hilang menaikkan tingkat terendah yang dipakai, `/kualitas` mengosongkannya) dan watchdog `main.js` v105 / v106 (jendela tertutup fullscreen bukan macet, z-order dipasang ulang) | Belum diuji | Dibaca dari kode; belum dites dengan game fullscreen atau GPU yang benar-benar kehilangan konteks |
| Daftar tolak lampiran file dan batas ukuran sebelum decode (v106), pengerasan server v103, `iris_web.py` dan `iris_translate_img.py` v104 | Belum diuji | Dibaca dari kode; belum dijalankan. Sisi Python `iris_web.py` (`clean_text`, `scan_injection`, `fence`, `_safe_href`, `harden`) kini punya tes di `tests/test_iris_games_web.py` (lulus di sandbox, 8 Desember 2026); `iris_translate_img.py` dan `server.py` belum |
| Folder kerja tambahan (Downloads) di sandbox | Sebagian | 10 November 2026: mount aktif (`RW: true`) dan baca terbukti lewat Telegram; hapus satu file umpan terlihat berhasil di Explorer, tetapi kartu persetujuan, `Test-Path`, uji Tolak, dan path berspasi belum dilaporkan |
| Perlindungan injeksi prompt | Sebagian | Lulus 2 uji (`curl` dan file lokal); belum dengan halaman web sungguhan |
| Persetujuan tindakan agen dan sandbox Docker | Sebagian | Izinkan sekali dan Tolak terbukti di Hermes sungguhan, satu uji per kasus (termasuk `rm` file tunggal, 8 November 2026). Tes otomatis memakai Hermes palsu (28 dan 26 tes lulus) |
| Tombol kartu izin aktif setelah jeda (cegah klik ganda; sejak v104 1,4 detik) | Sebagian | Tolak dan Izinkan sekali berfungsi (diuji dengan jeda 0,7 detik lama); efek jeda terhadap klik ganda belum terbukti dari log. Peringkasan hasil agen lebih tepat (v72) lulus 8 November 2026 |
| Backend Docker tanpa jaringan dan WSL `mirrored` | Sebagian | Terbukti 9 November 2026: hapus file di luar folder kerja tidak berefek, dan Iris kembali melaporkan VOICEVOX, 9Router, dan Hermes aktif. Satu uji per kasus; suara lewat terminal agen belum diuji |
| Klip VRMA lebih sering dipakai (11 November 2026) | Belum diuji | Lolos `node --check` dan pemeriksaan isi berkas `.vrma`. Belum dilihat di overlay: seberapa sering klip terasa pas, peralihan klip seluruh badan dari idle, dan klip yang bertumpuk dengan gerak prosedural |
| Game teka-teki `/tekateki` (12 November 2026) | Belum diuji | Di-push ke `main`; audit statis menunjukkan sambungan ke `server.py` dan `app.js` cocok. Belum dicoba di overlay (suara dan klip). Tes otomatis `tests/test_iris_games_web.py` (8 Desember 2026) kini mencakup `cocok()`, `_bocor()`, dan `parse_teka()`; isi ulang bank, riwayat, dan migrasi belum punya tes |
| `/statistik llm` dan pencatatan pemakaian LLM (v240) | Belum diuji | Dibaca dari `server.py` (`usage_note`, `usage_report`) dan `app.js`; belum dijalankan di overlay. Satuan karakter, bukan token; hanya angka yang disimpan |
| Model cadangan `NINEROUTER_FALLBACK_MODEL` (v240) | Belum diuji | Dibaca dari `server.py` (`llm_next_step`, jalur obrolan); belum dicoba dengan galat 429 atau 5xx sungguhan |
| `/tekateki harian` (v240) | Belum diuji | Dibaca dari `iris_games.py` (`harian()`, `_selesai_harian`, hitungan beruntun); migrasi berkas simpanan lama belum punya tes |
| Tombol – dan ✕ di bilah panel `/chrome` menutup semua tab (v122 untuk ✕, v123 untuk –) | Belum diuji | `node --check app.js` lulus; `main.js` dibaca (jalur `chrome tutup` memanggil `disposeWebView()`). Uji: `/putar <lagu>` lalu klik – (musik harus berhenti dan pil akun hilang), buka akun lain lalu klik ✕ (`/chrome daftar` tidak menandai akun hidup), dan jalankan `/tanya` lalu tekan tombol itu (tugas gagal dengan "panel berganti atau ditutup", disengaja) |
| Perbaikan Update `server.py` di peluncur (30 November 2026): `Svc` tanpa pipa, pip `--timeout 60 --retries 5` | Belum diuji | Diagnosis dari log nyata: log berhenti di "server.py siap" selama 807 detik sampai Batalkan diklik. Skrip belum diparse (tidak ada PowerShell di sandbox). Uji: bangun ulang dengan `build.bat`, klik Update saat `server.py` hidup, lalu pastikan Update selesai sendiri (baik pip berhasil maupun gagal dan dipulihkan), tombol Batalkan hilang, dan log tampil bertahap. Cek juga bahwa baris keluaran `Layanan: server  Aksi: ...` tetap muncul |
| Percepatan cek update peluncur (cek ulang hanya komponen yang diubah, cek otomatis ditunda 20 detik, `apt-get update` dilewati bila daftar paket masih baru, status WSL dicek sekali, polling layanan 0,5 detik) dan polling `quiet` di `main.js` dimatikan bila `preload.js` punya `setQuiet` | Belum diuji | `node --check main.js` lulus. Skrip `.ps1` dan `IrisLauncher.cs` belum diparse atau dibangun (tidak ada PowerShell dan `csc.exe` di sandbox), dan tidak ada angka waktu sebelum dan sesudah. Belum dites di PC: Cek update penuh lebih singkat, Update overlay lalu cek ulang hanya "overlay", chip Overlay tidak lagi merah sesudah `electron.exe` diperbaiki, dan Mode fokus masuk dan keluar tetap benar |
| Perbaikan audit 12 November 2026 (Mode fokus `setQuiet`, pembersihan `iris_web.py`, `jp_speakable()`) | Belum diuji | Lolos uji statis dan uji kecil di sandbox. Belum dites di PC: keluar dari Mode fokus, jawaban panjang berbahasa Indonesia (cek log dan suara), dan `iris_web.py text` pada halaman berjudul pola injeksi |
| `/gerakan` (8 Desember 2026) | Belum diuji | `node --check app.js` lulus. Uji: `/gerakan daftar`, `/gerakan nod`, `/gerakan semua` lalu `/gerakan stop`, `/gerakan lengan 0.4` lalu `/gerakan wave` (lengan bergerak) dan `/gerakan lengan 0`, `/gerakan xyz` (pesan tidak ditemukan), serta entri "Cek gerakan" di `Ctrl+K` |
| Kartu cuaca: koordinat derajat-menit-detik (v238), nama tempat dari koordinat lewat Nominatim (v239), kartu detail menghindari bubble (v238) | Belum diuji | `ctx.js`, `ctx-main.js`, dan `preload.js` lolos `node --check`; pembaca koordinat diuji dengan Node pada 14 masukan (DMS dengan dan tanpa simbol, `U/S/T/B`, desimal lama, tautan peta `@lat,lon`, nama kota, menit di atas 59, lintang di atas 90). Reverse geocoding dan penataan bubble belum dijalankan di overlay; Nominatim belum dicoba dari jaringan pemilik. Uji: tulis `8°00'19.9"S 110°32'36.5"E` di kotak cuaca, judul kartu harus berupa nama tempat, dan buka kartu cuaca saat Iris sedang bicara |
| Peluncur v1.4.0: tema warna (ungu, biru, mawar, hijau, cyber) lewat Alat > Tema warna | Belum diuji | Dibaca dari `IrisLauncher.cs`; berlaku setelah peluncur dibuka ulang. Perlu `build.bat`; skrip dan C# belum dibangun di sandbox |
| Widget HUD v251 sampai v256 (20 Desember 2026): umur data cuaca, cuaca per jam / matahari / UV, waktu respons layanan, chip Timer, chip Iris, bilah kemajuan chip Lagu dan Aplikasi, tombol Muat ulang `.ics` | Belum diuji | `ctx.js`, `app.js`, dan `ctx-main.js` lolos `node --check`, `server.py` lolos `py_compile`. Logika (pemilihan jam per jam, jam hujan berikutnya, hitung nudge, format waktu, tanda tangan rel, tiga keadaan chip Iris) diuji dengan data tiruan di Node; respons Open-Meteo asli dan tampilan di Electron belum. Uji: `/widget semua`, buka kartu Cuaca lalu matikan internet dan tekan Perbarui cuaca (baris merah dan ⚠), `/timer 1` (chip muncul, kapsul lama tidak), matikan Hermes (chip Iris merah), putar lagu (bilah posisi bergerak) |
| Peluncur v1.4.2 (20 Desember 2026): Start dan Stop dipercepat (server.py dan VOICEVOX Windows dinyalakan sebelum WSL, stop WSL paralel, deteksi proses lewat `Get-Process`, polling lebih rapat) | Belum diuji | Semua `.ps1` lolos parser PowerShell 7 dan fungsi bantu baru diuji di Linux; `IrisLauncher.cs` belum dikompilasi dan alur nyata (WSL, VOICEVOX, Electron) belum dijalankan di Windows. Uji: Start dari kondisi mati (cek log `server.py siap`, overlay tanpa `koneksi terputus`), Stop (cek `Layanan WSL dihentikan`), lalu klik satu chip |

### Sudah lulus

| Area | Bukti |
|---|---|
| Jembatan Hermes (termasuk path Windows di kartu hasil), konfirmasi `/agen` berbahaya, token `/ws` | Lulus di PC |
| Ganti baju, tema, fun fact, alarm dan jam, mood, seret file dan lampiran gambar, ekspor, pilihan bernomor, pil status koneksi | Lulus di PC |
| Peluncur, termasuk menutup peluncur dan menu Keluar yang mematikan semua layanan (`--stop-all`) | Dilaporkan pemilik berfungsi |
| Perbaikan v46 sampai v50 (UI tetap di layar, panel pindah sisi, rambut dan bayangan setengah badan) dan pikiran batin | Dilaporkan pemilik beres dan aman |
| VOICEVOX di GPU (DirectML) | 8 November 2026: GPU 720, 483, 601 ms lawan CPU 2939 (pemanasan), 1972, 2003, 1899 ms untuk kalimat sekitar 75 karakter, sekitar 3,6 kali lebih cepat; baris perintah mesin di port 50021 memuat `--use_gpu`. Batas: penghitung `GPU Engine` per proses tidak bisa jadi bukti di mesin ini, dan hanya satu kalimat yang diukur |
| Batas tunggu stop Hermes di peluncur | 8 November 2026: chip Hermes dimatikan (4 detik) dan dinyalakan lagi (12 detik) tanpa tampak gagal; batas stop systemd 75 detik |
| Status server di peluncur lewat `/ping` | 8 November 2026: chip server tetap Hidup saat Hermes dimatikan; `/ping` menjawab 2 sampai 15 ms (`/health` sekitar 2 detik saat ada layanan mati). Sisa kecil: log start masih menulis "menunggu /health" |
| Sambung ulang WebSocket bertahap (jeda 2, 4, 8, maksimal 15 detik) | Diuji 1 kali: server dimatikan sekitar 12 detik, overlay tersambung lagi dan riwayat dipulihkan |
| Ikon tray berwarna, ekspor/impor konfigurasi (dihapus 23 November 2026), tawaran aksi saat menyalin, `/statistik`, `/kana`, `/sapa`, bubble menghindari menu, reaksi Iris di riwayat chat | Lulus di overlay (8 November 2026 malam; sebagian dilaporkan pemilik tanpa tangkapan layar rinci) |
| Pesan Iris saat Tolak ditekan | 8 November 2026, model sungguhan: tidak lagi menyebut "gagal" |
| Bicara lewat mikrofon: penyetelan 6 November | Diuji dengan kalimat dari tangkapan layar; pemilik melaporkan tidak ada masalah. Akurasi tetap bergantung pada model dan mikrofon |
| Pembatalan tugas yang menghentikan agen Hermes, dan konversi path berspasi | 7 November 2026: HTTP 200 `stopping`, status `cancelled`; `tests/test_path_berspasi.py`, 13 dari 13 tes proyek lulus |

---

## Rencana

Ide yang sudah disetujui atau dicatat, **belum ada kodenya**.

**Dekat**

- Perluasan yang sudah dicatat: kana lanjutan (tanda panjang ー dan っ kecil)
- `/rea`: pemetaan folder kerja tambahan (mis. Downloads) di `/agen` overlay (seret-lepas file ke overlay sudah ada sejak v99, belum diuji)
- REA v95 sampai v100: sebagian sudah ada kodenya dengan penomoran yang berbeda dari spesifikasi (v95 `rea_extract.py`, v96 `rea_binary.py`, v97 penguatan triase, v98 RE Lab untuk PE x86 / x64; lihat [Membedah file dengan `/rea`](PANDUAN.md#membedah-file-dengan-rea)). Parser arsip game berbasis plugin sudah ada untuk Ren'Py RPA dan KiriKiri XP3 (`rea_plugins/`, lihat Asset Explorer); pembuat sampel Godot PCK untuk plugin berikutnya ada di `rea_samples.py` (`buat_pck`, v161), pluginnya belum. Belum dikerjakan: pengelola image PSP (baca, ekstrak, ganti file, rebuild ISO), plugin Godot PCK, dan penjelajah aset Unreal (PAK, IoStore). Format baru baru diberi label *Supported* setelah lulus fixture dan tes regresi; kunci enkripsi hanya dari pengguna yang berhak, tanpa bypass DRM
- REA SVE tahap 3 (roadmap v38): gather / scatter dan `prf*` vektor, lalu `ldnt1` / `stnt1` gather dan `ld1ro` / `ld1rq`, `fcmla` / `cmla` / `cdot`, `adr` / `ext` / `psel` / `histcnt` / `match`, sisa SVE2, dan SME
- RE Lab: perluasan ke ELF x86-64 (PLT dan xref string), deteksi loop dekripsi XOR / RC4, dan penamaan fungsi lewat tanda tangan pustaka umum
- Dari rencana menari dan duduk: `/nari`, `/nari musik` (v156 / v157) dan klip `/duduk` (v156) sudah ada kodenya, belum dites di overlay

**Fitur dokumen: semua tujuh usulan sudah ada kodenya (v147 sampai v155), belum dites di overlay.** `/ocr` dan pelurusan foto kertas (v147, v148), alat PDF `/pisah` `/rotasi` `/kompres` `/pdf2img` (v149), `/kecilkan` dan `/ubah` (v150), `/notulen` (v151), `/berkas` (v152, menggantikan nama `/cari` yang sudah dipakai Google di panel `/chrome`), dan `/surat` (v153). Lihat [Dokumen dan berkas](PERINTAH.md#dokumen-dan-berkas). Yang masih terbuka: uji di overlay dan PC asli, dan semua perluasan yang tercatat sudah ada kodenya: keluaran `/surat` sebagai PDF dan tombol aksi langsung di `/berkas` (v154), template surat tersimpan (v155).

**Menengah**

- Skill Hermes `cek-elearning` dan skill yang memakai jembatan baca-saja; mini-browser fase 5b dan 5c (Hermes beraksi dengan konfirmasi dan batas domain)
- Memori otomatis ringan (ringkasan fakta baru yang kamu setujui dulu sebelum disimpan)
- Auto-start bersama Windows dan skrip setup untuk PC baru
- Angin dari kecepatan kursor (`/angin`), jurnal mood harian, dan mode jangan ganggu otomatis saat game atau aplikasi layar penuh

**Menunggu keputusan atau ditunda**

- Terjemah langsung (subtitle) di area layar tertentu, reaksi ke suara sistem, pencarian file bahasa alami (butuh keputusan akses folder untuk agen), dan pengingat berbasis aplikasi aktif (bentrok dengan prinsip privasi)
- Pencarian catatan (`/cari`, `/indeks`): ditunda
- Alternatif TTS dan LLM selain VOICEVOX dan 9Router, wake word dan mode hands-free, serta dukungan Live2D, macOS, dan Linux

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="KEAMANAN.md">← Keamanan</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="PEMECAHAN-MASALAH.md">Pemecahan masalah →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
