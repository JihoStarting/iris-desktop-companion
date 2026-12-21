<p align="center"><img src="img/hdr/konfigurasi.svg" width="100%" alt="IRIS dokumentasi, Konfigurasi"></p>

# Konfigurasi

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <a href="PERINTAH.md">03 Perintah</a> &nbsp;·&nbsp;
  <a href="PANDUAN.md">04 Panduan</a> &nbsp;·&nbsp;
  <b>05 Konfigurasi</b> &nbsp;·&nbsp;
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

## Konfigurasi

Semua pengaturan dibaca dari file `.env` (di folder proyek atau di folder user Windows; `~/.env` dibaca lebih dulu). Contoh lengkap ada di [`.env.example`](../.env.example). Server dan overlay hanya membaca `.env` saat start, jadi restart keduanya setelah mengubahnya.

### Inti

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `NINEROUTER_URL` | Alamat endpoint LLM | `http://localhost:20128/v1` |
| `NINEROUTER_API_KEY` | Kunci API 9Router (wajib bila "Require API key" aktif) | kosong |
| `NINEROUTER_MODEL` | Nama model atau combo | `Iris` |
| `NINEROUTER_VISION_MODEL` | Model untuk analisis gambar (kosong = model biasa) | kosong |
| `NINEROUTER_FALLBACK_MODEL` | Model cadangan obrolan: dipakai hanya bila model utama gagal sementara (timeout, 429, 5xx) dan belum ada satu baris balasan pun yang keluar (v240). Tidak dipakai untuk komentar layar otomatis | kosong (mati) |
| `NINEROUTER_VISION_FALLBACK_MODEL` | Padanan model cadangan untuk pesan bergambar (v240) | kosong (mati) |
| `NINEROUTER_VISION_READ_TIMEOUT` | Batas waktu model gambar (detik) | bawaan server |
| `VOICEVOX_URL` | Alamat VOICEVOX | `http://127.0.0.1:50021` |
| `VOICEVOX_SPEAKER` | ID suara VOICEVOX | `2` |
| `VOICEVOX_SPEAKER_<EMOSI>` | ID suara khusus untuk satu emosi (opsional) | kosong |
| `COMPANION_HOST` | Alamat server overlay. Selain `127.0.0.1` / `localhost`, server mencetak peringatan karena terbuka ke jaringan (v101) | `127.0.0.1` |
| `COMPANION_ALLOWED_HOSTS` | Nama host tambahan yang diterima di header `Host` (pisahkan dengan koma). Penjaga ini melawan DNS rebinding (v102); `COMPANION_HOST` yang bukan loopback otomatis diizinkan | kosong |
| `COMPANION_PORT` | Port server overlay | `8765` |
| `COMPANION_USER_NAME` | Nama panggilan pengguna | `Rover` |
| `COMPANION_TOKEN` | Token autentikasi `/ws`. **Wajib**, minimal 16 karakter; server tidak mau jalan tanpanya (lihat [Keamanan](KEAMANAN.md#keamanan)) | kosong (wajib diisi) |

### Hermes

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `HERMES_URL` | Alamat API server Hermes | `http://127.0.0.1:8642/v1` |
| `HERMES_API_KEY` | Kunci API Hermes (harus sama dengan `API_SERVER_KEY` di Hermes) | kosong |
| `HERMES_TIMEOUT` | Batas waktu tugas agen (detik) | `900` |
| `HERMES_STREAM` | `1` memakai respons stream. **Disarankan `1`**: dengan ini tombol Stop memanggil `POST /v1/runs/{id}/stop` di Hermes sebelum koneksi ditutup | `0` (isi `1` di `.env`) |
| `HERMES_WIN_HOME` | Folder user Windows dilihat dari WSL (wajib diisi per PC) | `/mnt/c/Users/<user>` |
| `HERMES_SANDBOX` | `1` bila terminal Hermes memakai sandbox Docker: path di luar folder kerja ditolak di Iris, path dipetakan dua arah, dan hasil diverifikasi ke disk | kosong (isi `1` bila sandbox dipakai) |
| `REA_STAGE` | `0` mematikan penyalinan otomatis file ke folder kerja agen untuk `/rea` (aktif hanya bila `HERMES_SANDBOX=1`) | `1` |
| `REA_STAGE_MAX_MB` | Batas ukuran file (atau total folder) yang disalin untuk `/rea` | `300` |
| `REA_DIR_MAX_FILES` | Batas jumlah berkas saat folder dikemas jadi zip untuk `/rea` | `3000` |
| `REA_KEEP_DAYS` | Berkas di `rea-input` yang lebih tua dari ini dihapus otomatis (`0` = jangan hapus) | `7` |
| `REA_MAX_CHARS` | Batas karakter kartu hasil `/rea` (tugas `/agen` biasa tetap lebih pendek, 3000) | `9000` |
| `REA_REPORT_DIR` | Folder laporan penuh `/rea` | `rea-reports` di folder proyek |
| `REA_CARVE` | `1` mengekstrak payload yang tertanam (PE polos, base64, XOR) ke `rea-input\carved`. **Bawaan mati** karena hasil ekstraksi bisa memicu Windows Defender | `0` |
| `REA_RAW_ONLY` | `0` mengembalikan ceritaan ulang oleh Iris; bawaan hasil `/rea` hanya tampil sebagai kartu mentah | `1` |
| `REA_PLUGINS` | Folder plugin parser untuk Asset Explorer. Plugin adalah kode yang dijalankan, jadi hanya dimuat lewat variabel ini atau `--plugins`, tidak pernah lewat permintaan API agen | kosong |

### Opsional (`IRIS_*`)

| Variabel | Fungsi |
|---|---|
| `COMPANION_ALLOW_NO_TOKEN=1` | **Khusus pengembangan**: izinkan server jalan tanpa token (mis. untuk `dev/test_client.html`). Jangan dipakai untuk pemakaian sehari-hari |
| `AGENT_CONFIRM_ALWAYS=1` | Tetap tampilkan kartu konfirmasi Iris walau gerbang persetujuan Hermes aktif (jaring cadangan) |
| `AGENT_APPROVAL=0` | Matikan kartu izin Hermes (semua izin ditolak otomatis) |
| `AGENT_APPROVAL_TTL` | Batas menunggu klik kartu izin (detik, bawaan 120, maksimal 280) |
| `AGENT_APPROVAL_CMD_MAX` | Panjang maksimal perintah yang ditampilkan di kartu izin (bawaan 2000). Perintah lebih panjang ditolak otomatis, tidak dipotong (v102) |
| `AGENT_APPROVAL_AUTO=readonly` | **Opt-in, bawaan mati.** Izinkan otomatis perintah yang terbukti hanya membaca; selebihnya tetap tampil sebagai kartu. Pemeriksanya ada di `server.py` (lihat [Keamanan](KEAMANAN.md#keamanan)) |
| `AGENT_APPROVAL_AUTO_ROOT` / `AGENT_APPROVAL_AUTO_SCRATCH` | Akar sandbox (bawaan `/workspace`) dan folder sementara tempat perintah boleh menulis (bawaan `/tmp`) untuk pemeriksaan di atas |
| `IRIS_MAX_AUX_TASKS` | Batas tugas pendamping per koneksi `/ws` (bawaan 64, v102) |
| `IRIS_MAX_WS` | Batas koneksi `/ws` bersamaan (bawaan 8, v103) |
| `AGENT_APPROVAL_MAX_PENDING` | Kartu izin Hermes yang boleh menunggu bersamaan (bawaan 3); sisanya ditolak otomatis (v103) |
| `AGENT_CONFIRM_TTL` | Batas menunggu klik **Jalankan** atau **Batal** pada kartu konfirmasi `/agen` (detik, bawaan 120) |
| `AGENT_CONFIRM_TASK_MAX` | Panjang maksimal tugas `/agen` yang bisa dikonfirmasi (bawaan 2000). Tugas lebih panjang ditolak, tidak dipotong (v103) |
| `HERMES_STREAM_MAX_CHARS` | Batas teks balasan stream Hermes yang ditampung (bawaan 2 juta karakter, v103) |
| `REA_NOTE_SUMMARY_MAX` | Batas karakter ringkasan analisis Hermes yang ikut ke catatan riwayat Iris (bawaan 1500) |
| `IRIS_VOICE_STYLE=0` | Matikan gaya suara per emosi |
| `IRIS_THOUGHTS=0` | Matikan pikiran batin dari sisi server |
| `IRIS_THOUGHT_FALLBACK` | Peluang 0 sampai 1 (bawaan 0,5) server menempelkan pikiran batin cadangan saat model tidak menulisnya; `0` mematikan. Hanya obrolan biasa dengan emosi ringan (bukan sedih, marah, khawatir), tidak untuk hasil agen atau `/belajar` |
| `IRIS_USAGE=0` | Matikan pencatatan pemakaian LLM untuk `/statistik llm` (bawaan nyala; v240) |
| `IRIS_INTENT_MODEL` | Model atau combo 9Router untuk AI perintah `/niat` (v246); pilih yang cepat. Kosong = `NINEROUTER_MODEL` |
| `IRIS_INTENT_TIMEOUT` | Batas tunggu AI perintah dalam detik (bawaan 8, antara 3 dan 30); lewat batas = pesan jadi obrolan biasa |
| `IRIS_INTENT_ALLOW_REMOTE=1` | Izinkan AI perintah memakai `NINEROUTER_URL` yang bukan localhost (bawaan ditolak: kalimat yang kamu ketik tidak dikirim ke luar komputer) |
| `IRIS_USAGE_FILE` | Lokasi berkas pemakaian (bawaan `storage/data/iris-usage.json`; hanya angka per hari dan per fitur, disimpan 35 hari; v240) |
| `IRIS_DOC_MAX_CHARS` | Total teks lampiran file per pesan (bawaan 40000, dibagi rata antar file; v105) |
| `IRIS_DOC_DESKEW` | `0` = mode scan (`/pdf scan`, `/docx scan`) tidak meluruskan foto kertas, sama dengan menulis `tanpa-lurus` di perintah (v148; butuh `pip install opencv-python-headless`, tanpa itu langkah ini dilewati dan Iris memberi tahu) |
| `IRIS_DOC_MAX_PAGES` | Jumlah gambar maksimum per dokumen `/pdf` atau `/docx` (bawaan 60) |
| `IRIS_DOC_MAX_SIDE` | Sisi terpanjang gambar (piksel) sebelum dikodekan ulang (bawaan 2600) |
| `IRIS_DOC_QUALITY` | Kualitas JPEG 1 sampai 95 (bawaan 85) |
| `IRIS_DOC_MAX_MB` | Batas ukuran berkas hasil (MB, bawaan 40) |
| `IRIS_DOC_ORIENT` | `0` = jangan putar halaman otomatis (v151) |
| `IRIS_DOC_OCR_MAX_PAGES` | Batas halaman yang diberi lapisan teks di `/pdf dicari` (bawaan 40) |
| `IRIS_DOC_VOICE` | `0` = Iris diam saat membuat dokumen (bawaan bicara) |
| `IRIS_CONV_MAX_ROWS` | Baris maksimum per lembar yang dibaca `/konversi` (bawaan 100000) |
| `IRIS_CONV_MAX_CELLS` | Sel maksimum per berkas untuk `/konversi` (bawaan 2000000) |
| `IRIS_CONV_PDF_ROWS` | Baris maksimum per lembar yang digambar ke PDF saat `/konversi ... pdf` (bawaan 3000; sisanya dipotong dan dilaporkan) |
| `IRIS_CONV_LO_TIMEOUT` | Batas waktu LibreOffice per berkas (detik, bawaan 120) |
| `IRIS_SOFFICE` | Path `soffice` untuk `/konversi` (kosong = dicari otomatis di PATH atau Program Files; hanya dipakai bila server berjalan di sistem yang sama dengan LibreOffice) |
| `IRIS_CONV_FONT` | Path file `.ttf` untuk PDF hasil `/konversi` supaya huruf non-Latin ikut tercetak (kosong = mencoba Arial, Calibri, DejaVu, Noto) |
| `IRIS_NOTULEN_MAX_MIN` | Rekaman `/notulen` lebih panjang dari ini (menit, bawaan 120) dipotong |
| `IRIS_NOTULEN_MODEL` | Model untuk merapikan notulen (kosong = model utama) |
| `IRIS_FIND_ROOTS` | Folder tambahan untuk `/berkas`, dipisah `;` (atau `:`) di samping Documents, Downloads, Desktop, Pictures, Videos, Music |
| `IRIS_DOC_KEEP_MIN` | Berapa menit isi file terakhir diingat untuk pertanyaan lanjutan (bawaan 30; 0 = tidak diingat) |
| `IRIS_MEDIA_MAX_MIN` | Transkrip audio / video hanya N menit pertama (bawaan 15) |
| `IRIS_MEDIA_LANG` | Kode bahasa transkrip audio / video; kosong = deteksi otomatis |
| `IRIS_OCR_VOICE=0` | Iris tidak bicara saat `/ocr` (bawaan bicara; v147) |
| `IRIS_OCR_MAX_IMAGES` | Jumlah gambar maksimal per perintah `/ocr` (bawaan 20); sisanya dilewati dan dicatat |
| `IRIS_OCR_TIMEOUT` | Batas waktu OCR per gambar untuk `/ocr`, dalam detik (bawaan 120) |
| `IRIS_OCR_MAX_CHARS` | Batas karakter teks hasil OCR per gambar (bawaan 200000) |
| `IRIS_HISTORY=0` | Matikan riwayat obrolan persisten |
| `IRIS_HISTORY_DAYS` | Lama riwayat disimpan (bawaan 3 hari) |
| `IRIS_HISTORY_FILE`, `IRIS_MEMORY_FILE` | Ganti lokasi berkas riwayat dan memori |
| `IRIS_SAVE_SCREEN=0` | Jangan sertakan screenshot terakhir ke Hermes |
| `IRIS_MUTE_KEY` | Paksa kombinasi pintasan bisu sendiri |
| `IRIS_STT_MODEL`, `IRIS_STT_LANG`, `IRIS_STT_DEVICE`, `IRIS_STT_COMPUTE` | Pengaturan faster-whisper (lihat [Bicara lewat mikrofon](PANDUAN.md#bicara-lewat-mikrofon)) |
| `IRIS_STT_PROMPT` | Kosakata bantu untuk Whisper (nama dan istilah khusus, dipisah koma) supaya tidak salah dengar |
| `IRIS_NEWTAB_URL` | Halaman awal mini-browser untuk akun tanpa link |
| `IRIS_WEB_BRIDGE=1` | Nyalakan jembatan baca-saja (butuh `COMPANION_TOKEN`) |
| `IRIS_BRIDGE_HOST`, `IRIS_BRIDGE_PORT` | Alamat jembatan baca-saja (port bawaan 8767). Sejak v104 `iris_web.py` menolak `HOST` yang bukan alamat atau nama host murni dan `PORT` yang bukan angka 1 sampai 65535 |
| `IRIS_BRIDGE_ALLOW_REMOTE=1` | Izinkan `iris_web.py` mengirim token lewat HTTP polos ke host bukan loopback (v104). Bawaan ditolak; lebih baik pakai terowongan (`ssh -L` atau VPN) ke `127.0.0.1` |
| `IRIS_PEEK_CUT` | Seberapa banyak karakter terlihat saat mengintip |
| `IRIS_TL_MULTIPASS=0` | Matikan OCR pass cadangan pada terjemah layar |
| `IRIS_TL_MAX_BLOCKS` | Batas blok teks per terjemah layar (bawaan 120) |
| `IRIS_TL_MAX_PIXELS` | Batas piksel gambar yang diterima terjemah layar (bawaan 40 juta; v101). Gambar lebih besar ditolak sebelum dimuat ke memori |
| `IRIS_TL_FONT_JP` | Font Jepang untuk menggambar hasil (bawaan Meiryo, Yu Gothic, atau Noto CJK) |
| `IRIS_TL_OCR_TIMEOUT` | Batas waktu satu proses OCR Tesseract (detik, bawaan 60; v104, tanpa ini Tesseract yang menggantung menahan thread selamanya) |
| `IRIS_TL_DEBUG=1` | Simpan `iris_tl_debug.png` dan `iris_tl_debug.json` (kotak hijau diterjemahkan, merah tidak) di folder `IRIS_TL_DEBUG_DIR` (bawaan folder tempat server dijalankan). JSON memuat isi layar, jadi matikan setelah selesai |
| `IRIS_TL_VOICE=0` | Iris tidak bicara saat terjemah layar |
| `FUNFACT_VERIFY` | `0` mematikan verifikasi kedua fun fact buatan model (bawaan `1`; verifikasi yang timeout atau galat tetap memakai fakta) |
| `FUNFACT_TIMEOUT` | Batas total waktu pembuatan fun fact (detik, maksimal 48) |
| `FUNFACT_MODEL` | Model atau combo 9Router khusus fun fact, untuk memakai yang lebih cepat (kosong = `NINEROUTER_MODEL`) |
| `IRIS_FFMPEG` | Path lengkap ke `ffmpeg.exe` untuk jendela CCTV. Path di pengaturan CCTV didahulukan; bila keduanya kosong, dicari di folder overlay lalu di `PATH` |
| `GAME_MODEL` | Model untuk teka-teki buatan model (kosong = `NINEROUTER_MODEL`) |
| `GAME_AUTOGEN=0` | Matikan pembuatan teka-teki otomatis oleh model |
| `IRIS_WEB_KEEP` | Jumlah tab `/chrome` yang tetap hidup (1 sampai 10, bawaan 3; yang paling lama tidak dipakai dibuang dulu; 1 = satu akun hidup) |
| `IRIS_LAUNCHER_EXE` | Diisi otomatis oleh peluncur. Bila ada, menu **Keluar** menawarkan "matikan semua" lewat `IrisLauncher.exe --stop-all`; tanpanya Keluar hanya menutup overlay |
| `IRIS_SIT_FALL` | Jarak jatuh maksimum dari udara ke tepi atas jendela di bawahnya untuk `/duduk` (bawaan 700) |
| `IRIS_SIT_BAR` | Ruang kosong di bawah karakter dalam jendela, dipakai menebak posisi dasar karakter saat dilepas (bawaan 74) |
| `IRIS_HIT_SPEED` | Ambang kecepatan seret untuk reaksi saat menabrak pojok layar (bawaan 650) |
| `IRIS_EDGE_SPEED` | Ambang kecepatan seret untuk reaksi saat menabrak sisi layar (bawaan 900) |
| `IRIS_HEALTH_CONNECT` | Batas sambung (detik, bawaan 1,5) per layanan saat `/health` memeriksa VOICEVOX, 9Router, dan Hermes |

### Pemakaian LLM dan model cadangan

**Pemakaian (v240).** `/statistik llm [hari|minggu|bulan]` membaca catatan di `storage/data/iris-usage.json`. Per hari dan per fitur tersimpan: jumlah panggilan, galat, karakter kirim, karakter terima, jumlah gambar, dan detik; per hari juga jumlah panggilan per model. Isi pesan dan balasan tidak pernah ditulis. Satuannya karakter karena stream 9Router tidak mengirim jumlah token asli. Tidak termasuk: agen Hermes dan pembuat atau pemeriksa teka-teki (`iris_games.py` memakai klien sendiri). Tag fitur: `obrolan`, `terjemah-gambar`, `notulen`, `transkrip`, `kartu`, `funfact`, `usul`, `latihan`, `perbaiki`.

**Model cadangan (v240).** Combo 9Router sudah punya cadangan antarpenyedia; `NINEROUTER_FALLBACK_MODEL` hanya jaring terakhir bila seluruh combo gagal, misalnya model lokal. Cadangan dipakai bila galat bersifat sementara (timeout, 429, 5xx) dan belum ada satu baris balasan pun yang keluar, sehingga balasan tidak terduplikasi. Urutannya (`llm_next_step`): timeout dengan cadangan terisi langsung pindah ke cadangan (mengulang model yang baru diam selama `NINEROUTER_READ_TIMEOUT`, bawaan 180 detik, hampir pasti diam lagi); galat sementara lain mengulang model utama sekali, lalu pindah ke cadangan bila terisi; cadangan tidak diulang lagi. Bila nilainya sama dengan model utama, cadangan diabaikan. Log server mencatat `pindah ke model cadangan`.

### Lanjutan (dicatat 14 Desember 2026)

Variabel di bawah sudah dibaca kode tetapi sebelumnya belum tertulis di sini. Nilai bawaan diambil dari kode; semuanya opsional.

**Agen dan persetujuan**

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `AGENT_CONFIRM` | `0` mematikan kartu konfirmasi Iris untuk tugas `/agen` yang memuat kata berbahaya | `1` |
| `AGENT_CONFIRM_DESTRUCTIVE` | `0` mengembalikan perilaku lama: untuk kata penghapus / penimpa hanya satu kartu (gerbang Hermes), bukan dua | `1` |
| `AGENT_DANGER_WORDS` | Daftar kata pemicu konfirmasi, dipisah koma. **Mengganti seluruh** daftar bawaan | kosong |
| `AGENT_DANGER_EXTRA` | Kata tambahan pemicu konfirmasi, dipisah koma. **Menambah** ke daftar bawaan | kosong |
| `AGENT_APPROVAL_AUTO_PYISOLATE` | Hanya relevan bila `AGENT_APPROVAL_AUTO=readonly`. Bawaan, `python` wajib dijalankan dengan `-I` supaya berkas `.py` di folder kerja tidak ikut diimpor; `0` mengembalikan perilaku lama | `1` |
| `HERMES_SANDBOX_WIN` | Folder kerja sandbox sisi Windows (path dipetakan dua arah saat `HERMES_SANDBOX=1`) | `D:\praktek\_hermes` |
| `HERMES_SANDBOX_RO_WIN` | Folder hanya-baca tambahan untuk sandbox; kosong = tidak ada mount hanya-baca | kosong |
| `NINEROUTER_READ_TIMEOUT` | Batas baca balasan LLM (detik) | `180` |
| `REA_NOTE_SUMMARY` | `0` = ringkasan analisis Hermes tidak ikut dicatat di riwayat Iris | `1` |

**Terjemah layar dan OCR**

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `IRIS_TL_MODEL` | Model khusus terjemah gambar | kosong (pakai `NINEROUTER_MODEL`) |
| `IRIS_TL_PAR` | Permintaan model yang boleh jalan bersamaan. Turunkan ke `1` bila 9Router sering menolak (429) | `2` |
| `IRIS_TL_TIMEOUT` | Batas satu permintaan model sebelum dianggap gagal dan diulang (detik) | `45` |
| `IRIS_TL_BUDGET` | Waktu maksimum putaran ulang terjemah (detik) | `100` |
| `IRIS_TL_CACHE` | Jumlah blok terjemahan yang diingat di memori server supaya blok sama tidak dikirim ulang ke model; `0` mematikan | `1000` |
| `IRIS_TL_CACHE_FILE` | Path berkas `.json` agar cache bertahan sesudah server restart. Cache berisi teks dari layarmu, jadi pertimbangkan privasi sebelum mengisinya | kosong (hanya memori) |
| `IRIS_TL_GLOSSARY` | Path berkas glosarium (satu pasangan `istilah asal = terjemahan` per baris, baris berawalan `#` diabaikan); `0` / `off` mematikan | `data/glosarium.txt` di samping modul |
| `IRIS_TL_ALIGN` | `center` = teks satu baris diratakan tengah di kotaknya (cocok untuk judul dan tombol) | `left` |
| `IRIS_TL_FONT` | Path `.ttf` yang dicoba lebih dulu untuk teks hasil (lalu Segoe UI dan Arial). Font Jepang tetap lewat `IRIS_TL_FONT_JP` | kosong |
| `IRIS_TL_MAX_BYTES` | Batas ukuran data URL gambar (karakter base64) | `40000000` |
| `IRIS_TL_MAX_FRAGMENTS` | Batas potongan teks yang digabung; sisanya diteruskan apa adanya (minimal 2) | `3000` |
| `IRIS_WATCH_PROTECT` | `0` = mode pantau memakai cara lama (overlay disembunyikan sebentar tiap putaran) alih-alih mengecualikannya dari tangkapan layar. Cara baru butuh Windows 10 build 19041 ke atas | aktif |
| `IRIS_OCR_COLUMNS` | `off` = jangan pernah mendeteksi halaman berkolom pada `/ocr` | `auto` |

**Suara dan mikrofon**

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `IRIS_STT_BEAM` | Lebar beam pencarian Whisper, 1 sampai 10 (makin besar makin teliti dan lambat) | `5` |
| `IRIS_STT_UNLOAD_MIN` | Menit tanpa dipakai sebelum model Whisper dilepas dari RAM (dimuat ulang otomatis, beberapa detik); `0` = tidak pernah dilepas | `10` |
| `IRIS_VOICE_SLEEP_MIN` | Menit tanpa input mouse / keyboard sebelum VOICEVOX ditidurkan untuk menghemat RAM, dan dibangunkan lagi saat ada input. Hanya memakai waktu diam sistem. Butuh peluncur pernah dijalankan; `0` mematikan, nilai efektif minimal 3 | `20` |
| `IRIS_VOICE_GPU` | `0` = bangunkan VOICEVOX tanpa GPU | aktif |
| `IRIS_DISTRO` | Nama distro WSL untuk skrip layanan VOICEVOX (hanya huruf, angka, `.`, `_`, `-`) | `Ubuntu` |
| `VOICEVOX_SPEAKER_<EMOSI>` | ID gaya suara per emosi, mis. `VOICEVOX_SPEAKER_SHY` dan `VOICEVOX_SPEAKER_TEASE` (daftar ID di `http://127.0.0.1:50021/speakers`) | kosong |

**Memori dan layanan**

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `IRIS_SUGGEST_AUTO` | `0` mematikan pemicu otomatis usulan memori (`/usul`) setelah sesi berakhir. Tidak ada yang tersimpan sebelum kamu menyetujui | `1` |
| `IRIS_SUGGEST_NOTIFY` | `0` = usulan tidak disapakan oleh Iris | `1` |
| `IRIS_SUGGEST_MIN_MSGS` | Pesan baru minimal sejak usulan terakhir sebelum diusulkan lagi (minimal 2) | `8` |
| `IRIS_HEALTH_SEC` | Jeda server mendorong status layanan ke overlay (detik, minimal 15) | `45` |
| `IRIS_LOG_FILE` | Berkas log berotasi; `off` mematikan berkas (konsol tetap) | `storage/logs/iris-server-app.log` |
| `IRIS_LOG_LEVEL` | `DEBUG`, `INFO`, `WARNING`, atau `ERROR` | `INFO` |
| `IRIS_LOG_MAX_MB`, `IRIS_LOG_BACKUPS` | Ukuran satu berkas log sebelum dirotasi; jumlah berkas lama | `5`, `3` |
| `IRIS_HTTP_RETRIES` | Jumlah ulangan untuk permintaan HTTP yang aman diulang | `2` |
| `IRIS_HTTP_BACKOFF`, `IRIS_HTTP_MAX_BACKOFF` | Jeda awal dan batas jeda antar ulangan (detik) | `0.4`, `4` |
| `IRIS_SVC_OFF_TTL` | Berapa detik status "sengaja dimatikan" dari peluncur dipercaya sebelum kedaluwarsa | `600` |
| `IRIS_BRIDGE_TOKEN` | Token untuk jembatan baca-saja `iris_web.py` | `COMPANION_TOKEN` |
| `IRIS_SHOT_DIR` | Satu-satunya folder tujuan simpan screenshot `iris_web.py` (tujuan di luarnya ditolak) | folder kerja |

Cara membuat token ada di bagian [Instalasi](../README.md#instalasi).

**Berkas, transkrip, dan lirik (dicatat 20 Desember 2026)**

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `IRIS_ALLOW_UNC` | `1` mengizinkan lampiran dari path jaringan UNC (`\\server\share`, `//server/share`). Bawaannya ditolak karena Windows akan menghubungi server itu dan mengirim hash NTLM akun penggunanya hanya untuk memeriksa apakah berkasnya ada (v249c). Nyalakan hanya bila berkasmu memang di NAS tepercaya | tidak diatur (ditolak) |
| `IRIS_TRANSKRIP_MAX_MIN` | Panjang maksimum audio / video untuk `/transkrip` (menit); yang lebih panjang dipotong | `180` |
| `IRIS_TRANSKRIP_AKURAT` | Model faster-whisper untuk mode `akurat` (`small`, `medium`, `large-v3`); dimuat sementara lalu dilepas | `small` |
| `IRIS_LYRIC_MODEL` | Model untuk romaji / terjemah lirik (`/lagu lirik romaji\|indo`). Cadangan: `IRIS_INTENT_MODEL`, lalu `NINEROUTER_MODEL`; tanpa model satupun fiturnya menampilkan galat yang jelas | kosong |


---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="PANDUAN.md">← Panduan</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="PELUNCUR.md">Peluncur →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
