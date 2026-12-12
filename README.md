<p align="center">
  <img src="docs/img/iris-launcher-logo.png" alt="Logo IRIS" width="260">
</p>

<h1 align="center">IRIS</h1>

<p align="center">
  <strong>Teman AI yang tinggal di desktopmu.</strong><br>
  Avatar 3D yang melayang di atas aplikasi lain, bersuara Jepang, dan punya "tangan" untuk benar-benar mengerjakan tugas di komputer.
</p>

<p align="center">
  <em>A desktop AI companion overlay for Windows + WSL2: VRM avatar, VOICEVOX voice, and a Hermes Agent bridge that can do real tasks on your computer. Documentation is in Indonesian.</em>
</p>

<p align="center">
  <img alt="Versi" src="https://img.shields.io/badge/versi-v1.4.0-blue">
  <img alt="Status" src="https://img.shields.io/badge/status-aktif%20dikembangkan-brightgreen">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-overlay-47848F?logo=electron&logoColor=white">
  <img alt="Python" src="https://img.shields.io/badge/Python-FastAPI-3776AB?logo=python&logoColor=white">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%2B%20WSL2-0078D6?logo=windows&logoColor=white">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-All%20rights%20reserved-red">
</p>

<p align="center">
  <a href="#-mulai-cepat">Mulai cepat</a> ·
  <a href="#-yang-bisa-iris-lakukan">Fitur</a> ·
  <a href="#-sehari-bersama-iris">Contoh</a> ·
  <a href="#-cara-kerjanya">Arsitektur</a> ·
  <a href="#-aman-secara-default">Keamanan</a> ·
  <a href="#-dokumentasi-lengkap">Dokumentasi</a>
</p>

<!--
  TIPS: bagian ini akan jauh lebih hidup dengan cuplikan nyata.
  Rekam GIF pendek (Iris menyapa, terjemah layar, kartu izin agen), simpan di docs/img/,
  lalu pasang di sini, contoh:
  <p align="center"><img src="docs/img/demo.gif" alt="Demo IRIS" width="720"></p>
-->

---

## ✨ Apa itu IRIS?

Kebanyakan asisten AI hanya sebuah kotak chat. **IRIS berbeda: ia punya wujud.**

Wajahnya avatar 3D (VRM) yang duduk di desktopmu, bisa dicolek, diseret, diajak ngobrol, dan bereaksi sesuai suasana hatinya. Suaranya hidup lewat **VOICEVOX** dengan nada yang mengikuti emosi. Tangannya adalah **Hermes Agent**: ia bisa membuka folder, mencari file, menjalankan perintah, dan mencari di web, semua dengan pengaman berlapis supaya kamu tetap memegang kendali.

> Proyek pribadi yang masih terus tumbuh. Dibuat dengan rasa sayang, diuji di PC pengembang, dan jujur soal mana yang sudah terbukti dan mana yang masih eksperimen.

## 🌟 Yang bisa IRIS lakukan

| | |
|---|---|
| 🎭 **Avatar yang hidup**<br>Ekspresi, mood yang bertahan antarhari, bernapas, berkedip, ganti baju, tema musiman, Iris Aura, dan sekitar 20 klip gerak. | 🗣️ **Suara per emosi**<br>VOICEVOX dengan nada dan kecepatan mengikuti emosi, lip-sync, dan dukungan GPU (DirectML). |
| 🤖 **Agen yang benar-benar bekerja**<br>`/agen` menjalankan tugas di sandbox Docker tanpa jaringan, dengan kartu **Izinkan sekali / Tolak**. | 🌐 **Terjemah layar**<br>OCR Jepang atau Inggris, diterjemahkan ke Indonesia dan digambar tepat di atas teks aslinya. Ada mode pantau otomatis dan subtitle live. |
| 🔬 **Bedah file statis**<br>`/rea` membedah exe, dll, apk, jar, dan firmware tanpa menjalankannya. | 📄 **Dokumen & berkas**<br>Foto jadi PDF atau Word, `/ocr`, alat PDF, kecilkan gambar, notulen rapat jadi Word, surat resmi dari isian (PDF atau Word), cari file lokal. |
| 🧭 **Mini-browser**<br>Panel browser dengan sepuluh akun terpisah, plus jembatan baca-saja untuk Hermes. | 📊 **Widget HUD**<br>Jam, cuaca, agenda (`.ics`), tugas, lagu yang diputar, penyimpanan, dan jaringan di sisi karakter. |
| 🇯🇵 **Belajar bahasa Jepang**<br>Mode belajar, kuis kana, kartu dari hasil terjemah, dan game teka-teki. | ⌨️ **Palet perintah**<br>`Ctrl+K`: cari semua perintah dan aksi dalam satu kotak, lengkap dengan Iris Aura. |
| 📝 **Catatan dan tugas**<br>`/catat` dan `/todo` (bisa bertenggat, Iris mengingatkan), disimpan lokal tanpa server dan tanpa model. | ⏱️ **Fokus dan jadwal**<br>Pomodoro, timer, `/statistik` mingguan, tugas agen terjadwal (`/jadwal`), dan `/cadangan` untuk menyimpan semua data lokal. |

Dan semuanya bisa dinyalakan dengan **satu klik** lewat `IrisLauncher.exe`, yang menyalakan layanan berurutan dan aman dijalankan berulang kali.

## 💬 Sehari bersama IRIS

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari perintah.

```text
/agen sebutkan isi folder Download      → Hermes bekerja, Iris melapor dan memverifikasi hasilnya
/terjemah                               → seret area layar, teks Jepang berubah jadi Indonesia di tempat
/ocr word                               → foto kertas jadi dokumen Word
/rea cepat C:\unduhan\sampel.exe        → triase file mencurigakan tanpa menjalankannya
/notulen                                → rekaman rapat jadi notulen Word
/jadwal harian 07:00 cek tugas baru di e-learning
/kana                                   → kuis kana, diperiksa lokal tanpa model
/tekateki                               → game teka-teki bersama Iris
/catat beli kabel charger               → catatan singkat, tersimpan lokal
/todo kirim laporan jumat 09:00         → daftar tugas dengan tenggat, Iris mengingatkan
/aura nyala                             → cincin partikel bercahaya mengitari karakter
```

Pintasan favorit: `Ctrl+Alt+C` buka chat · `Ctrl+Alt+T` terjemah layar · `Ctrl+Alt+G` bicara lewat mikrofon · `Ctrl+Alt+H` tampilkan atau sembunyikan Iris. Daftar lengkap ada di [Perintah dan pintasan](docs/PERINTAH.md).

## 🧩 Cara kerjanya

```mermaid
flowchart LR
    A["🖥️ Overlay Electron<br/>avatar VRM, bubble, input"] <-->|"WebSocket + token"| B["🧠 server.py<br/>FastAPI, otak dan penghubung"]
    B -->|"API kompatibel OpenAI"| C["💬 9Router<br/>LLM"]
    B -->|"HTTP"| D["🔊 VOICEVOX<br/>suara"]
    B -->|"HTTP"| E["🤲 Hermes Agent<br/>WSL2, sandbox Docker"]
```

Overlay adalah **wajah dan suara**, `server.py` adalah **otak**, dan Hermes adalah **tangan**. Penjelasan per komponen ada di [Arsitektur dan teknologi](docs/ARSITEKTUR.md).

## 🛡️ Aman secara default

Memberi agen akses ke komputer itu serius, jadi IRIS memakai prinsip **jangan mengandalkan satu pagar saja**:

- 🔒 Server hanya mendengar di `127.0.0.1`, dan `COMPANION_TOKEN` **wajib** diisi
- 🧱 Terminal agen berjalan di **sandbox Docker tanpa jaringan**, hanya bisa menulis di folder kerja
- ✋ Tindakan berisiko ditahan dulu: kartu **Izinkan sekali / Tolak** dengan dua klik, dan tanpa jawaban berarti ditolak
- 🕵️ Isi web, file, dan dokumen diperlakukan sebagai **data, bukan perintah** (perlindungan terhadap injeksi prompt)
- 🙈 Fitur yang menyentuh privasi **mati secara bawaan**

Rinciannya, termasuk batas yang jujur dari tiap pengaman, ada di [Keamanan](docs/KEAMANAN.md).

> **Tentang status uji.** Sebagian fitur sudah lulus uji di PC pengembang, sebagian lain baru ditulis dan belum diuji penuh. Fitur yang belum terbukti ditandai *(eksperimental)*, dan daftar lengkapnya ada di [Status pengujian](docs/STATUS.md).

---

## 🚀 Mulai cepat

Ringkasnya: pasang dependensi, isi `.env` (terutama `COMPANION_TOKEN`), jalankan server dan overlay, atau cukup pakai peluncur. Rinciannya ada di tiga bagian berikut; panduan langkah demi langkah ada di [`docs/QUICKSTART.md`](docs/QUICKSTART.md).

### Prasyarat

| Kebutuhan | Keterangan |
|---|---|
| Windows 10/11 | Overlay berjalan di Windows |
| Node.js 18+ | Untuk Electron |
| Python 3.11+ | Untuk `server.py` |
| VOICEVOX Engine | Berjalan di port `50021` (opsional, tanpa ini Iris menjawab lewat teks saja). Peluncur menjalankan `vv-engine\run.exe` (build DirectML, mis. versi 0.25.2) dengan GPU yang mendukung DirectX 12; tanpa folder itu ia memakai unit `voicevox` di WSL (CPU). Folder `vv-engine` tidak ada di repositori, letakkan sendiri di folder proyek |
| 9Router atau endpoint LLM kompatibel OpenAI | Berjalan di `localhost:20128` secara bawaan |
| WSL2 + Hermes Agent | Opsional, hanya untuk fitur `/agen` |
| faster-whisper | Opsional, hanya untuk bicara lewat mikrofon |

Disarankan RAM 16 GB jika Hermes dan model lokal dijalankan bersamaan. Batas memori WSL di proyek ini diset 4 GB lewat `.wslconfig`.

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

Lalu buka `.env` dan isi dengan nilai milikmu sendiri. **`COMPANION_TOKEN` wajib diisi** (minimal 16 karakter); server langsung berhenti dengan pesan `[FATAL]` kalau kosong. Buat tokennya dengan:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

**Jangan pernah meng-commit file `.env`.**

Panduan langkah demi langkah: [docs/QUICKSTART.md](docs/QUICKSTART.md)

### Menjalankan

#### Cara manual

Buka dua terminal di folder proyek.

**Terminal 1: server**

```powershell
.\.venv\Scripts\python.exe server.py
```

**Terminal 2: overlay**

```powershell
npm start
```

Cek kesehatan layanan di `http://127.0.0.1:8765/health`. Untuk sekadar memastikan server hidup (tanpa memeriksa layanan lain), buka `http://127.0.0.1:8765/ping`; jawabannya `{"ok":true}`.

> Karena `COMPANION_TOKEN` wajib, halaman `http://127.0.0.1:8765` di browser tidak bisa dipakai untuk chat (browser tidak dapat mengirim header token). Gunakan overlay Electron. Halaman tes `dev/test_client.html` hanya tersedia bila kamu sengaja menjalankan server dengan `COMPANION_ALLOW_NO_TOKEN=1` dan token kosong.

#### Lewat peluncur

`IrisLauncher.exe` menjalankan WSL, layanan pendukung, server, dan overlay sekaligus. Bangun sendiri dengan `IrisLauncher-src\build.bat` (memakai `csc.exe` bawaan Windows, tanpa memasang apa pun), atau unduh dari tab Releases bila tersedia.

---

---

## 📚 Dokumentasi lengkap

README ini sengaja dibuat ringkas. Detailnya ada di folder [`docs/`](docs/):

| Dokumen | Isi |
|---|---|
| [QUICKSTART](docs/QUICKSTART.md) | Panduan langkah demi langkah dari nol sampai Iris menjawab |
| [Fitur](docs/FITUR.md) | Daftar fitur lengkap: avatar, interaksi, suara, penglihatan, agen, infrastruktur |
| [Perintah dan pintasan](docs/PERINTAH.md) | Semua perintah `/` dan pintasan keyboard |
| [Panduan fitur](docs/PANDUAN.md) | Mikrofon, terjemah layar, `/ocr`, `/rea`, HUD, klip VRMA, mini-browser, Hermes |
| [Konfigurasi](docs/KONFIGURASI.md) | Variabel `.env`, Hermes, dan opsi `IRIS_*` |
| [Peluncur](docs/PELUNCUR.md) | `IrisLauncher.exe`, cek kesehatan, dan layanan |
| [Arsitektur dan teknologi](docs/ARSITEKTUR.md) | Komponen dan cara mereka terhubung |
| [Keamanan](docs/KEAMANAN.md) | Pengaman berlapis dan batasnya |
| [Status pengujian dan rencana](docs/STATUS.md) | Apa yang sudah terbukti, apa yang belum, dan apa berikutnya |
| [Struktur proyek dan aset](docs/STRUKTUR.md) | Pohon berkas dan aset pihak ketiga |
| [Pemecahan masalah](docs/PEMECAHAN-MASALAH.md) | Gejala umum dan cara mengatasinya |
| [Riwayat pembaruan](docs/CHANGELOG.md) | Catatan perubahan per tanggal |

## 📌 Status proyek

| Item | Keterangan |
|---|---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | v1.4.0 (peluncur `IrisLauncher.exe`; sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 12 Desember 2026 (sinkron dengan overlay sampai v237) |

## 🔐 Melaporkan celah keamanan

Mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

## 📜 Lisensi

Repositori ini dapat dilihat publik, tetapi **hak cipta dilindungi (All rights reserved)**: kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi masing-masing pembuatnya.

---

<p align="center">
  Dibuat dengan ♥ oleh <strong>KangJiho</strong>
</p>
