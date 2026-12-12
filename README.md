<p align="center">
  <img src="docs/img/iris-launcher-logo.png" alt="Logo IRIS" width="200">
</p>

<h1 align="center">IRIS</h1>

<p align="center">
  Asisten AI berbentuk avatar 3D yang tinggal di desktop Windows.<br>
  Bisa ngobrol dengan suara, dan bisa mengerjakan tugas di komputer lewat Hermes Agent.
</p>

<p align="center">
  <img alt="Versi" src="https://img.shields.io/badge/versi-v1.4.0-blue?style=flat-square">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%2B%20WSL2-lightgrey?style=flat-square">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-47848F?style=flat-square&logo=electron&logoColor=white">
  <img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-All%20rights%20reserved-red?style=flat-square">
</p>

<p align="center">
  <a href="#tentang">Tentang</a> |
  <a href="#fitur">Fitur</a> |
  <a href="#mulai-cepat">Mulai cepat</a> |
  <a href="#arsitektur">Arsitektur</a> |
  <a href="#keamanan">Keamanan</a> |
  <a href="#dokumentasi">Dokumentasi</a>
</p>

<!--
  Cuplikan layar atau GIF pendek (Iris menyapa, terjemah layar, kartu izin agen)
  sebaiknya dipasang di sini. Simpan di docs/img/, lalu:
  <p align="center"><img src="docs/img/demo.gif" alt="Demo IRIS" width="720"></p>
-->

---

## Tentang

IRIS adalah proyek pribadi: asisten AI yang punya wujud, bukan sekadar kotak chat. Avatar 3D (VRM) melayang di atas aplikasi lain, bisa dicolek, diseret, dan diajak ngobrol. Suaranya dari VOICEVOX, dengan nada yang mengikuti emosi. Untuk tugas yang butuh akses ke komputer, IRIS meneruskannya ke Hermes Agent, dengan beberapa lapis pengaman.

Cara kerjanya dibagi tiga:

| Bagian | Teknologi | Tugas |
|---|---|---|
| Overlay | Electron | Avatar, bubble, kotak input, dan suara |
| Server | Python, FastAPI | Obrolan, memori, dan penghubung ke semua layanan |
| Agen | Hermes Agent di WSL2 | Mengerjakan tugas di sandbox Docker tanpa jaringan |

Proyek ini masih terus dikembangkan. Sebagian fitur sudah diuji di PC pengembang, sebagian lain baru ditulis dan ditandai *(eksperimental)*. Daftarnya ada di [Status pengujian](docs/STATUS.md).

## Fitur

| Area | Isi |
|---|---|
| Karakter | Ekspresi, mood yang bertahan antarhari, ganti baju, tema musiman, Iris Aura, sekitar 20 klip gerak. Bisa dicolek, diseret, duduk di tepi jendela, dan mengintip dari tepi layar |
| Suara | VOICEVOX dengan nada dan kecepatan mengikuti emosi, lip-sync, dukungan GPU (DirectML). Bicara lewat mikrofon dengan faster-whisper (opsional) |
| Agen | `/agen` menjalankan tugas di sandbox Docker tanpa jaringan. Tindakan berisiko ditahan dengan kartu Izinkan sekali / Tolak. Tugas terjadwal lewat `/jadwal` |
| Bedah file | `/rea` membedah exe, dll, apk, jar, dan firmware tanpa menjalankannya |
| Terjemah layar | OCR Jepang atau Inggris, hasil terjemahan digambar di atas teks asli. Ada mode pantau otomatis dan subtitle live |
| Dokumen | Foto jadi PDF atau Word, `/ocr`, alat PDF, kecilkan atau ubah format gambar, notulen rapat jadi Word, surat resmi, cari file lokal |
| Widget HUD | Jam, cuaca, agenda (`.ics`), tugas, lagu, penyimpanan, dan jaringan di sisi karakter |
| Mini-browser | Panel browser dengan sepuluh akun terpisah, dan jembatan baca-saja untuk Hermes |
| Catatan dan fokus | `/catat`, `/todo` dengan tenggat, Pomodoro, timer, `/statistik`, dan `/cadangan` untuk menyimpan semua data lokal |
| Belajar Jepang | Mode belajar, kuis kana (diperiksa lokal tanpa model), kartu dari hasil terjemah, game teka-teki |
| Peluncur | `IrisLauncher.exe` menyalakan semua layanan berurutan dan aman dijalankan berulang. `Ctrl+K` membuka palet perintah |

Daftar lengkapnya ada di [docs/FITUR.md](docs/FITUR.md).

### Contoh perintah

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari perintah.

```text
/agen sebutkan isi folder Download      Hermes bekerja, Iris melapor dan memverifikasi hasilnya
/terjemah                               seret area layar, teks Jepang berubah jadi Indonesia di tempat
/ocr word                               foto kertas jadi dokumen Word
/rea cepat C:\unduhan\sampel.exe        triase file mencurigakan tanpa menjalankannya
/notulen                                rekaman rapat jadi notulen Word
/jadwal harian 07:00 cek tugas baru di e-learning
/catat beli kabel charger               catatan singkat, tersimpan lokal
/todo kirim laporan jumat 09:00         daftar tugas dengan tenggat
/kana                                   kuis kana
/aura nyala                             cincin partikel di sekeliling karakter
```

### Pintasan keyboard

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
| `Ctrl+Alt+Q` | Keluar darurat |

Daftar lengkapnya ada di [docs/PERINTAH.md](docs/PERINTAH.md).

## Mulai cepat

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

Peluncur menjalankan `vv-engine\run.exe` (build DirectML, mis. versi 0.25.2) dengan GPU yang mendukung DirectX 12; tanpa folder itu ia memakai unit `voicevox` di WSL (CPU). Folder `vv-engine` tidak ada di repositori, letakkan sendiri di folder proyek.

RAM 16 GB disarankan jika Hermes dan model lokal dijalankan bersamaan. Batas memori WSL di proyek ini diset 4 GB lewat `.wslconfig`.

</details>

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

## Arsitektur

```mermaid
flowchart LR
    A["Overlay Electron<br/>avatar VRM, bubble, input"] <-->|"WebSocket + token"| B["server.py<br/>FastAPI"]
    B -->|"API kompatibel OpenAI"| C["9Router<br/>LLM"]
    B -->|"HTTP"| D["VOICEVOX<br/>suara"]
    B -->|"HTTP"| E["Hermes Agent<br/>WSL2, sandbox Docker"]
```

Penjelasan per komponen ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

## Keamanan

Memberi agen akses ke komputer itu serius, jadi IRIS tidak mengandalkan satu pagar saja:

- Server hanya mendengar di `127.0.0.1`, dan `COMPANION_TOKEN` wajib diisi.
- Terminal agen berjalan di sandbox Docker tanpa jaringan, dan hanya bisa menulis di folder kerja.
- Tindakan berisiko ditahan dulu dengan kartu Izinkan sekali / Tolak (dua klik). Tanpa jawaban berarti ditolak.
- Isi web, file, dan dokumen diperlakukan sebagai data, bukan perintah, sebagai perlindungan terhadap injeksi prompt.
- Fitur yang menyentuh privasi mati secara bawaan.

Tiap pengaman punya batas, dan itu dijelaskan terus terang di [docs/KEAMANAN.md](docs/KEAMANAN.md).

Untuk melaporkan celah keamanan, mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

## Dokumentasi

README ini sengaja ringkas. Detailnya ada di folder [`docs/`](docs/):

| Dokumen | Isi |
|---|---|
| [QUICKSTART](docs/QUICKSTART.md) | Dari nol sampai Iris menjawab |
| [Fitur](docs/FITUR.md) | Daftar fitur lengkap |
| [Perintah dan pintasan](docs/PERINTAH.md) | Semua perintah `/` dan pintasan keyboard |
| [Panduan fitur](docs/PANDUAN.md) | Mikrofon, terjemah layar, `/ocr`, `/rea`, HUD, klip VRMA, mini-browser, Hermes |
| [Konfigurasi](docs/KONFIGURASI.md) | Variabel `.env`, Hermes, dan opsi `IRIS_*` |
| [Peluncur](docs/PELUNCUR.md) | `IrisLauncher.exe`, cek kesehatan, dan layanan |
| [Arsitektur](docs/ARSITEKTUR.md) | Komponen dan cara mereka terhubung |
| [Struktur proyek](docs/STRUKTUR.md) | Pohon berkas dan aset pihak ketiga |
| [Keamanan](docs/KEAMANAN.md) | Pengaman berlapis dan batasnya |
| [Status pengujian](docs/STATUS.md) | Apa yang sudah terbukti, apa yang belum, dan rencana berikutnya |
| [Pemecahan masalah](docs/PEMECAHAN-MASALAH.md) | Gejala umum dan cara mengatasinya |
| [Riwayat pembaruan](docs/CHANGELOG.md) | Catatan perubahan per tanggal |

## Status proyek

| | |
|---|---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | v1.4.0 (peluncur `IrisLauncher.exe`; sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 12 Desember 2026 |

## Lisensi

Repositori ini dapat dilihat publik, tetapi hak cipta dilindungi (All rights reserved): kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi masing-masing pembuatnya.

---

<p align="center">
  by: KangJiho
</p>
