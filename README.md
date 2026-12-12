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

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

## Tentang

IRIS adalah asisten AI yang punya wujud, bukan sekadar kotak chat. Avatar 3D (VRM) melayang di atas aplikasi lain, bisa dicolek, diseret, dan diajak ngobrol. Suaranya dari VOICEVOX, dengan nada yang mengikuti emosi. Untuk tugas yang butuh akses ke komputer, IRIS meneruskannya ke Hermes Agent, dengan beberapa lapis pengaman.

| Bagian | Peran |
|---|---|
| **Wajah dan suara** | Overlay Electron: avatar VRM, bubble, dan kotak input |
| **Otak** | `server.py` (FastAPI + WebSocket), penghubung antar layanan |
| **Tangan** | Hermes Agent di WSL2, terminalnya di sandbox Docker tanpa jaringan |

> [!NOTE]
> Proyek ini dibuat pribadi dan masih terus dikembangkan. Sebagian fitur sudah diuji di PC pengembang, sebagian lain baru ditulis dan ditandai *(eksperimental)*. Daftarnya ada di [Status pengujian](docs/STATUS.md).

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

## Fitur

<table>
<tr><td width="33%" valign="top"><img src="docs/img/icons/karakter.svg" width="44" alt=""><br><b>Karakter</b><br><sub>Ekspresi, mood yang bertahan antarhari, ganti baju, tema musiman, Iris Aura, dan sekitar 20 klip gerak.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/suara.svg" width="44" alt=""><br><b>Suara</b><br><sub>VOICEVOX dengan nada mengikuti emosi, lip-sync, GPU (DirectML), dan bicara lewat mikrofon.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/agen.svg" width="44" alt=""><br><b>Agen</b><br><sub><code>/agen</code> bekerja di sandbox Docker tanpa jaringan. Tindakan berisiko menunggu kartu izin.</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/img/icons/bedah.svg" width="44" alt=""><br><b>Bedah file</b><br><sub><code>/rea</code> membedah exe, dll, apk, jar, dan firmware tanpa menjalankannya.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/terjemah.svg" width="44" alt=""><br><b>Terjemah layar</b><br><sub>OCR Jepang atau Inggris, hasil digambar di atas teks asli. Ada mode pantau dan subtitle live.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/dokumen.svg" width="44" alt=""><br><b>Dokumen</b><br><sub>Foto jadi PDF atau Word, alat PDF, notulen rapat, surat resmi, dan cari file lokal.</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/img/icons/hud.svg" width="44" alt=""><br><b>Widget HUD</b><br><sub>Jam, cuaca, agenda, tugas, lagu, penyimpanan, dan jaringan di sisi karakter.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/browser.svg" width="44" alt=""><br><b>Mini-browser</b><br><sub>Panel browser dengan sepuluh akun terpisah dan jembatan baca-saja untuk Hermes.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/catatan.svg" width="44" alt=""><br><b>Catatan dan fokus</b><br><sub><code>/catat</code>, <code>/todo</code> bertenggat, Pomodoro, statistik, dan cadangan data lokal.</sub></td></tr>
<tr><td width="33%" valign="top"><img src="docs/img/icons/jepang.svg" width="44" alt=""><br><b>Belajar Jepang</b><br><sub>Mode belajar, kuis kana tanpa model, kartu dari hasil terjemah, dan game teka-teki.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/palet.svg" width="44" alt=""><br><b>Palet perintah</b><br><sub><code>Ctrl+K</code> mencari semua perintah dan aksi dalam satu kotak.</sub></td><td width="33%" valign="top"><img src="docs/img/icons/peluncur.svg" width="44" alt=""><br><b>Satu klik</b><br><sub><code>IrisLauncher.exe</code> menyalakan semua layanan berurutan dan aman dijalankan berulang.</sub></td></tr>
</table>

Daftar lengkapnya ada di [docs/FITUR.md](docs/FITUR.md).

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

## Perintah

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari perintah.

| Perintah | Fungsi |
|---|---|
| `/agen sebutkan isi folder Download` | Hermes bekerja, Iris melapor dan memverifikasi hasilnya |
| `/terjemah` | Seret area layar, teks Jepang berubah jadi Indonesia di tempat |
| `/ocr word` | Foto kertas jadi dokumen Word |
| `/rea cepat C:\unduhan\sampel.exe` | Triase file mencurigakan tanpa menjalankannya |
| `/notulen` | Rekaman rapat jadi notulen Word |
| `/jadwal harian 07:00 cek tugas baru di e-learning` | Jadwalkan tugas agen, sekali atau berulang |
| `/catat beli kabel charger` | Catatan singkat, tersimpan lokal |
| `/todo kirim laporan jumat 09:00` | Daftar tugas dengan tenggat |
| `/kana` | Kuis kana |
| `/aura nyala` | Cincin partikel di sekeliling karakter |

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
| `Ctrl+Alt+Q` | Keluar darurat |

Daftar lengkapnya ada di [docs/PERINTAH.md](docs/PERINTAH.md).

</details>

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

## Arsitektur

<p align="center">
  <img src="docs/img/architecture.svg" alt="Diagram arsitektur: overlay Electron terhubung lewat WebSocket ke server.py, yang menghubungi 9Router, VOICEVOX, dan Hermes Agent lewat HTTP" width="100%">
</p>

Overlay adalah wajah dan suara, `server.py` adalah otak, dan Hermes adalah tangan. Penjelasan per komponen ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

## Keamanan

Memberi agen akses ke komputer itu serius, jadi IRIS tidak mengandalkan satu pagar saja:

| Lapis | Pengaman | Cara kerjanya |
|:-:|---|---|
| **01** | Jaringan | Server hanya mendengar di `127.0.0.1`, dan `COMPANION_TOKEN` wajib diisi |
| **02** | Isolasi | Terminal agen berjalan di sandbox Docker tanpa jaringan, hanya bisa menulis di folder kerja |
| **03** | Persetujuan | Tindakan berisiko ditahan dulu dengan kartu Izinkan sekali / Tolak (dua klik); tanpa jawaban berarti ditolak |
| **04** | Isi tidak tepercaya | Isi web, file, dan dokumen diperlakukan sebagai data, bukan perintah (perlindungan terhadap injeksi prompt) |
| **05** | Privasi | Fitur yang menyentuh privasi mati secara bawaan |

Tiap pengaman punya batas, dan itu dijelaskan terus terang di [docs/KEAMANAN.md](docs/KEAMANAN.md). Untuk melaporkan celah keamanan, mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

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
<br>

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

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

## Dokumentasi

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

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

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

<p align="center"><img src="docs/img/divider.svg" width="100%" alt=""></p>

<p align="center">
  <sub><code>IRIS // v1.4.0</code> &nbsp;·&nbsp; by: KangJiho</sub>
</p>
