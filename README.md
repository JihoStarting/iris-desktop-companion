<p align="center">
  <img src="docs/img/banner.svg" alt="IRIS, teman AI di desktop Windows" width="100%">
</p>

<p align="center">
  <img alt="Versi" src="https://img.shields.io/badge/versi-v1.4.0-8B7CFF?style=flat-square&labelColor=0E1022">
  <img alt="Platform" src="https://img.shields.io/badge/Windows%20%2B%20WSL2-3DD6C6?style=flat-square&labelColor=0E1022">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-overlay-8B7CFF?style=flat-square&logo=electron&logoColor=white&labelColor=0E1022">
  <img alt="Python" src="https://img.shields.io/badge/Python-FastAPI-3DD6C6?style=flat-square&logo=python&logoColor=white&labelColor=0E1022">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-all%20rights%20reserved-555B7A?style=flat-square&labelColor=0E1022">
</p>

<p align="center">
  <a href="#tentang"><b>Tentang</b></a> &nbsp;·&nbsp;
  <a href="#fitur"><b>Fitur</b></a> &nbsp;·&nbsp;
  <a href="#demo"><b>Demo</b></a> &nbsp;·&nbsp;
  <a href="#perintah"><b>Perintah</b></a> &nbsp;·&nbsp;
  <a href="#arsitektur"><b>Arsitektur</b></a> &nbsp;·&nbsp;
  <a href="#keamanan"><b>Keamanan</b></a> &nbsp;·&nbsp;
  <a href="#mulai-cepat"><b>Mulai cepat</b></a> &nbsp;·&nbsp;
  <a href="#dokumentasi"><b>Dokumentasi</b></a>
</p>

<p align="center">
  <img src="docs/img/stats.svg" alt="v1.4.0, sekitar 20 klip gerak, 10 akun mini-browser, 0 jaringan di sandbox agen" width="100%">
</p>

<!--
  Cuplikan layar atau GIF pendek (Iris menyapa, terjemah layar, kartu izin agen)
  sebaiknya dipasang di sini. Simpan di docs/img/, lalu:
  <p align="center"><img src="docs/img/demo.gif" alt="Demo IRIS" width="720"></p>
-->

<a id="tentang"></a>
<h2><img src="docs/img/sec/tentang.svg" width="100%" alt="Tentang"></h2>

IRIS adalah asisten AI yang punya wujud, bukan sekadar kotak chat. Avatar 3D (VRM) melayang di atas aplikasi lain, bisa dicolek, diseret, dan diajak ngobrol. Suaranya dari VOICEVOX, dengan nada yang mengikuti emosi. Untuk tugas yang butuh akses ke komputer, IRIS meneruskannya ke Hermes Agent, dengan beberapa lapis pengaman.

| Bagian | Peran |
|---|---|
| **Wajah dan suara** | Overlay Electron: avatar VRM, bubble, dan kotak input |
| **Otak** | `server.py` (FastAPI + WebSocket), penghubung antar layanan |
| **Tangan** | Hermes Agent di WSL2, terminalnya di sandbox Docker tanpa jaringan |

> [!NOTE]
> Proyek ini dibuat pribadi dan masih terus dikembangkan. Sebagian fitur sudah diuji di PC pengembang, sebagian lain baru ditulis dan ditandai *(eksperimental)*. Daftarnya ada di [Status pengujian](docs/STATUS.md).

<a id="fitur"></a>
<h2><img src="docs/img/sec/fitur.svg" width="100%" alt="Fitur"></h2>

<p align="center"><a href="docs/FITUR.md"><img src="docs/img/fitur.svg" width="100%" alt="Kartu dua belas fitur IRIS"></a></p>

<details>
<summary><b>Versi teks daftar fitur</b></summary>
<br>
<ul>
<li><b>Karakter</b>: Ekspresi, mood yang bertahan antarhari, ganti baju, tema musiman, Iris Aura, dan sekitar 20 klip gerak.</li>
<li><b>Suara</b>: VOICEVOX dengan nada mengikuti emosi, lip-sync, GPU (DirectML), dan bicara lewat mikrofon.</li>
<li><b>Agen</b>: <code>/agen</code> bekerja di sandbox Docker tanpa jaringan. Tindakan berisiko menunggu kartu izin.</li>
<li><b>Bedah file</b>: <code>/rea</code> membedah exe, dll, apk, jar, dan firmware tanpa menjalankannya. Arsip game Ren'Py (RPA) dan KiriKiri (XP3) bisa dijelajahi lewat plugin <i>(eksperimental)</i>.</li>
<li><b>Terjemah layar</b>: OCR Jepang atau Inggris, hasil digambar di atas teks asli. Ada mode pantau dan subtitle live.</li>
<li><b>Dokumen</b>: Foto jadi PDF atau Word, ubah format Word, PDF, Excel, CSV, dan TXT, alat PDF, notulen rapat, surat resmi, dan cari file lokal.</li>
<li><b>Widget HUD</b>: Jam, cuaca (nama kota atau koordinat, termasuk derajat-menit-detik), agenda, tugas, lagu, penyimpanan, dan jaringan di sisi karakter.</li>
<li><b>Mini-browser</b>: Panel browser dengan sepuluh akun terpisah dan jembatan baca-saja untuk Hermes.</li>
<li><b>Catatan dan fokus</b>: <code>/catat</code>, <code>/todo</code> bertenggat, Pomodoro, statistik, dan cadangan data lokal.</li>
<li><b>Belajar Jepang</b>: Mode belajar, kuis kana tanpa model, kartu dari hasil terjemah, dan game teka-teki.</li>
<li><b>Palet perintah</b>: <code>Ctrl+K</code> mencari semua perintah dan aksi dalam satu kotak.</li>
<li><b>Satu klik</b>: <code>IrisLauncher.exe</code> menyalakan semua layanan berurutan dan aman dijalankan berulang.</li>
</ul>
</details>

Daftar lengkapnya ada di [docs/FITUR.md](docs/FITUR.md).

<a id="demo"></a>
<h2><img src="docs/img/sec/demo.svg" width="100%" alt="Cara kerja agen"></h2>

<p align="center"><img src="docs/img/demo.svg" width="100%" alt="Ilustrasi alur /agen: kartu izin muncul, pengguna menolak, file tetap utuh"></p>

<a id="perintah-chat"></a>

<a id="perintah"></a>
<h2><img src="docs/img/sec/perintah.svg" width="100%" alt="Perintah"></h2>

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari perintah.

<p align="center"><img src="docs/img/palette.svg" width="100%" alt="Palet perintah Ctrl+K"></p>

<details>
<summary><b>Ubah format Dokumen dan Spreadsheet (<code>/konversi</code>)</b></summary>
<br>

<p align="center"><img src="docs/img/konversi.svg" width="100%" alt="Peta konversi: DOCX, DOC, PDF, TXT, XLSX, XLS, dan CSV ke format tujuan"></p>

Lampirkan file (seret ke Iris) lalu ketik tujuannya, atau beri path dalam tanda kutip:

```
/konversi pdf
/konversi csv "D:\data\penjualan.xlsx"
```

Banyak berkas sekaligus jadi satu `.zip`, dan berkas yang gagal dilewati lalu dilaporkan. Rumus Excel dipindahkan sebagai nilai terakhir yang tersimpan, dan PDF ke Word hanya memindahkan teksnya. Rinciannya ada di [docs/PERINTAH.md](docs/PERINTAH.md#ubah-format-dokumen-konversi).

</details>

<details>
<summary><b>Tabel perintah (bisa disalin)</b></summary>
<br>

| Perintah | Fungsi |
|---|---|
| `/agen sebutkan isi folder Download` | Hermes bekerja, Iris melapor dan memverifikasi hasilnya |
| `/terjemah` | Seret area layar, teks Jepang berubah jadi Indonesia di tempat |
| `/ocr word` | Foto kertas jadi dokumen Word |
| `/konversi pdf` | Ubah format file yang dilampirkan: Word, PDF, Excel, CSV, TXT |
| `/rea cepat C:\unduhan\sampel.exe` | Triase file mencurigakan tanpa menjalankannya |
| `/notulen` | Rekaman rapat jadi notulen Word |
| `/jadwal harian 07:00 cek tugas baru di e-learning` | Jadwalkan tugas agen, sekali atau berulang |
| `/catat beli kabel charger` | Catatan singkat, tersimpan lokal |
| `/todo kirim laporan jumat 09:00` | Daftar tugas dengan tenggat |
| `/kana` | Kuis kana |
| `/aura nyala` | Cincin partikel di sekeliling karakter |

</details>

<details>
<summary><b>Pintasan keyboard</b></summary>
<br>

| Pintasan | Fungsi |
|---|---|
| `Ctrl+K` | Palet perintah |
| `Ctrl+Alt+C` | Buka chat |
| `Ctrl+Alt+T` | Terjemahkan layar (seret untuk memilih area) |
| `Ctrl+Alt+Y` | Ulangi terjemah di area terakhir |
| `Ctrl+Alt+G` | Bicara lewat mikrofon (tekan lagi untuk berhenti) |
| `Ctrl+Alt+S` | Screenshot layar |
| `Ctrl+Alt+V` | Tanya isi clipboard |
| `Ctrl+Alt+W` | Buka atau sembunyikan mini-browser |
| `Ctrl+Alt+H` | Tampilkan atau sembunyikan Iris |
| `Ctrl+Alt+B` | Bisukan suara overlay |
| `Ctrl+Alt+Q` | Keluar darurat |

Daftar lengkapnya ada di [docs/PERINTAH.md](docs/PERINTAH.md).

</details>

<a id="arsitektur"></a>
<h2><img src="docs/img/sec/arsitektur.svg" width="100%" alt="Arsitektur"></h2>

<p align="center">
  <img src="docs/img/architecture.svg" alt="Diagram arsitektur: overlay Electron terhubung lewat WebSocket ke server.py, yang menghubungi 9Router, VOICEVOX, dan Hermes Agent lewat HTTP" width="100%">
</p>

Overlay adalah wajah dan suara, `server.py` adalah otak, dan Hermes adalah tangan. Penjelasan per komponen ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

<a id="teknis"></a>
<h2><img src="docs/img/sec/teknis.svg" width="100%" alt="Di balik layar"></h2>

Satu pesan melewati beberapa lapisan sebelum Iris menjawab. Jalur atas adalah obrolan biasa; awalan `/agen` membelokkannya ke cabang bawah, tempat kartu izin menunggu jawabanmu.

<p align="center"><img src="docs/img/flow.svg" width="100%" alt="Alur satu pesan: kamu, overlay, server.py, 9Router, VOICEVOX, avatar; cabang /agen lewat konfirmasi, Hermes, kartu izin, sandbox Docker, dan verifikasi"></p>

Kodenya terbagi tiga lapisan dengan batas yang jelas:

<p align="center"><img src="docs/img/codemap.svg" width="100%" alt="Peta kode: ukuran dua belas modul utama dalam baris, dikelompokkan menurut Electron, renderer, dan Python"></p>

| Antarmuka | Pihak | Rincian |
|---|---|---|
| **HTTP** | `server.py` | `/ping`, `/health`, serta `/internal/identity` yang membuktikan identitas server dengan HMAC sebelum token dikirim |
| **WebSocket** `/ws` | Overlay ke `server.py` | Dijaga `Origin` dan header `X-Iris-Token`; 18 jenis pesan masuk |
| **IPC Electron** | `app.js` ke `main.js` | 28 `invoke`, 15 `send`, dan 15 pendengar lewat `contextBridge`; tidak ada Node di halaman |

Semuanya dirinci di [docs/API.md](docs/API.md).

<a id="keamanan"></a>
<h2><img src="docs/img/sec/keamanan.svg" width="100%" alt="Keamanan"></h2>

Memberi agen akses ke komputer itu serius, jadi IRIS tidak mengandalkan satu pagar saja:

<p align="center"><img src="docs/img/security.svg" width="100%" alt="Lima lapis pengaman IRIS"></p>

<details>
<summary><b>Rincian tiap lapis</b></summary>
<br>

| Lapis | Pengaman | Cara kerjanya |
|:-:|---|---|
| **01** | Jaringan | Server hanya mendengar di `127.0.0.1`, dan `COMPANION_TOKEN` wajib diisi |
| **02** | Isolasi | Terminal agen berjalan di sandbox Docker tanpa jaringan, hanya bisa menulis di folder kerja |
| **03** | Persetujuan | Tindakan berisiko ditahan dulu dengan kartu Izinkan sekali / Tolak (dua klik); tanpa jawaban berarti ditolak |
| **04** | Isi tidak tepercaya | Isi web, file, dan dokumen diperlakukan sebagai data, bukan perintah (perlindungan terhadap injeksi prompt) |
| **05** | Privasi | Fitur yang menyentuh privasi mati secara bawaan |

</details>

Tiap pengaman punya batas, dan itu dijelaskan terus terang di [docs/KEAMANAN.md](docs/KEAMANAN.md). Untuk melaporkan celah keamanan, mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

<a id="mulai-cepat"></a>
<h2><img src="docs/img/sec/mulai-cepat.svg" width="100%" alt="Mulai cepat"></h2>

Panduan langkah demi langkah dari nol ada di [docs/QUICKSTART.md](docs/QUICKSTART.md). Ringkasnya:

### Prasyarat

| Kebutuhan | Keterangan |
|---|---|
| Windows 10/11 | Overlay berjalan di Windows |
| Node.js 18+ | Untuk Electron |
| Python 3.11+ | Untuk `server.py` |
| 9Router atau endpoint LLM kompatibel OpenAI | Berjalan di `localhost:20128` secara bawaan |
| VOICEVOX Engine | Opsional. Port `50021`; tanpa ini Iris menjawab lewat teks saja |
| WSL2 + Hermes Agent | Opsional. Hanya untuk `/agen` |
| faster-whisper | Opsional. Hanya untuk bicara lewat mikrofon |

<details>
<summary>Catatan soal VOICEVOX dan memori</summary>
<br>

Peluncur menjalankan `vv-engine\run.exe` (build DirectML, mis. versi 0.25.2) dengan GPU yang mendukung DirectX 12; tanpa folder itu ia memakai unit `voicevox` di WSL (CPU). Folder `vv-engine` tidak ada di repositori, letakkan sendiri di folder proyek.

RAM 16 GB disarankan jika Hermes dan model lokal dijalankan bersamaan. Batas memori WSL di proyek ini diset 4 GB lewat `.wslconfig`.

</details>

<a id="instalasi"></a>

### Instalasi

```powershell
git clone https://github.com/JihoStarting/iris-desktop-companion.git
cd iris-desktop-companion

# Dependency Node
npm install

# Virtual environment Python
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Konfigurasi
copy .env.example .env
```

Kalau PowerShell menolak menjalankan `Activate.ps1` karena kebijakan eksekusi, jalankan dulu `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` di jendela yang sama. Alternatifnya, pakai `.\.venv\Scripts\python.exe` langsung tanpa aktivasi.

<a id="konfigurasi"></a>

Buka `.env` dan isi dengan nilai milikmu sendiri. `COMPANION_TOKEN` wajib diisi (minimal 16 karakter); server langsung berhenti dengan pesan `[FATAL]` kalau kosong. Buat tokennya dengan:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

> [!WARNING]
> Jangan meng-commit file `.env`.

### Menjalankan

Cara paling mudah adalah lewat peluncur. `IrisLauncher.exe` menyalakan WSL, layanan pendukung, server, dan overlay sekaligus. Bangun sendiri dengan `IrisLauncher-src\build.bat` (memakai `csc.exe` bawaan Windows, tanpa memasang apa pun), atau unduh dari tab Releases bila tersedia.

<details>
<summary>Menjalankan manual (dua terminal di folder proyek)</summary>
<br>

Terminal 1, server:

```powershell
.\.venv\Scripts\python.exe server.py
```

Terminal 2, overlay:

```powershell
npm start
```

Cek kesehatan layanan di `http://127.0.0.1:8765/health`. Untuk sekadar memastikan server hidup, buka `http://127.0.0.1:8765/ping`; jawabannya `{"ok":true}`.

Karena `COMPANION_TOKEN` wajib, halaman `http://127.0.0.1:8765` di browser tidak bisa dipakai untuk chat (browser tidak dapat mengirim header token). Gunakan overlay Electron. Halaman tes `dev/test_client.html` hanya tersedia bila server sengaja dijalankan dengan `COMPANION_ALLOW_NO_TOKEN=1` dan token kosong.

</details>

### Pertanyaan umum

<details>
<summary><b>Apakah saya wajib punya VOICEVOX, WSL2, dan Hermes?</b></summary>
<br>

Tidak. Yang wajib hanya Node.js, Python, dan sebuah endpoint LLM kompatibel OpenAI (bawaannya 9Router di `localhost:20128`). Tanpa VOICEVOX, Iris menjawab lewat teks. WSL2 dan Hermes hanya dibutuhkan untuk `/agen`; perintah lain seperti `/terjemah`, `/ocr`, `/konversi`, `/catat`, dan `/todo` berjalan tanpa itu.

</details>

<details>
<summary><b>Server langsung berhenti dengan pesan <code>[FATAL]</code></b></summary>
<br>

`COMPANION_TOKEN` di `.env` kosong atau kurang dari 16 karakter. Buat satu dengan perintah di bagian [Konfigurasi](#konfigurasi), lalu restart server dan overlay. Pengecualian hanya untuk pengembangan: `COMPANION_ALLOW_NO_TOKEN=1`.

</details>

<details>
<summary><b>Kenapa <code>http://127.0.0.1:8765</code> di browser tidak bisa dipakai chat?</b></summary>
<br>

Karena chat lewat WebSocket yang meminta header `X-Iris-Token`, dan browser tidak bisa mengirim header itu dari halaman biasa. Pakai overlay Electron. Untuk sekadar mengecek server hidup, buka `/ping`.

</details>

<details>
<summary><b>Apakah Iris membaca layar saya terus-menerus?</b></summary>
<br>

Tidak. Fitur yang menyentuh privasi mati secara bawaan. Screenshot hanya diambil atas perintahmu (tombol kamera, `Ctrl+Alt+S`, atau menu tray), dan `/pantau` harus kamu nyalakan sendiri. Isi clipboard hanya dibaca atas perintahmu (`Ctrl+Alt+V`) atau bila kamu mengaktifkan tawaran aksi atau riwayat clipboard. Rinciannya ada di [Keamanan](docs/KEAMANAN.md).

</details>

<details>
<summary><b>Ke mana teks dan gambar yang saya kirim pergi?</b></summary>
<br>

Ke endpoint yang kamu atur di `NINEROUTER_URL`. Bila itu model lokal, datanya tetap di PC-mu; bila itu layanan cloud, teks dan gambar ikut dikirim ke sana. Server sendiri secara bawaan hanya mendengar di `127.0.0.1`.

</details>

<details>
<summary><b>Ada yang tidak berjalan. Mulai dari mana?</b></summary>
<br>

Buka `http://127.0.0.1:8765/health` untuk melihat layanan mana yang mati, lalu cek [Pemecahan masalah](docs/PEMECAHAN-MASALAH.md). Ingat bahwa sebagian fitur masih bertanda eksperimental; daftarnya ada di [Status pengujian](docs/STATUS.md).

</details>

<a id="pemecahan-masalah"></a>

<a id="dokumentasi"></a>
<h2><img src="docs/img/sec/dokumentasi.svg" width="100%" alt="Dokumentasi"></h2>

README ini sengaja ringkas. Detailnya ada di folder [`docs/`](docs/):

| | Dokumen | Isi |
|:-:|---|---|
| **01** | [QUICKSTART](docs/QUICKSTART.md) | Dari nol sampai Iris menjawab |
| **02** | [Fitur](docs/FITUR.md) | Daftar fitur lengkap |
| **03** | [Perintah dan pintasan](docs/PERINTAH.md) | Semua perintah `/` dan pintasan keyboard |
| **04** | [Panduan fitur](docs/PANDUAN.md) | Mikrofon, terjemah layar, `/ocr`, `/rea`, HUD, klip VRMA, mini-browser, Hermes |
| **05** | [Konfigurasi](docs/KONFIGURASI.md) | Variabel `.env`, Hermes, dan opsi `IRIS_*` |
| **06** | [Peluncur](docs/PELUNCUR.md) | `IrisLauncher.exe`, cek kesehatan, dan layanan |
| **07** | [Arsitektur](docs/ARSITEKTUR.md) | Komponen dan cara mereka terhubung |
| **08** | [Struktur proyek](docs/STRUKTUR.md) | Pohon berkas dan aset pihak ketiga |
| **09** | [Keamanan](docs/KEAMANAN.md) | Pengaman berlapis dan batasnya |
| **10** | [Status pengujian](docs/STATUS.md) | Apa yang sudah terbukti, apa yang belum, dan rencana berikutnya |
| **11** | [Pemecahan masalah](docs/PEMECAHAN-MASALAH.md) | Gejala umum dan cara mengatasinya |
| **12** | [Riwayat pembaruan](docs/CHANGELOG.md) | Catatan perubahan per tanggal |
| **13** | [Referensi API](docs/API.md) | Rute HTTP, pesan WebSocket `/ws`, dan saluran IPC Electron |

<a id="status"></a>
<h2><img src="docs/img/sec/status.svg" width="100%" alt="Status proyek"></h2>

<p align="center"><img src="docs/img/timeline.svg" width="100%" alt="Linimasa proyek IRIS"></p>

<details>
<summary><b>Rincian status</b></summary>
<br>

| | |
|---|---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | v1.4.0 (peluncur `IrisLauncher.exe`; sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 14 Desember 2026 |

</details>

<a id="lisensi"></a>
<h2><img src="docs/img/sec/lisensi.svg" width="100%" alt="Lisensi"></h2>

Repositori ini dapat dilihat publik, tetapi hak cipta dilindungi (All rights reserved): kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi masing-masing pembuatnya.

<p align="center">
  <sub><code>IRIS // v1.4.0</code> &nbsp;·&nbsp; by: KangJiho</sub>
</p>
