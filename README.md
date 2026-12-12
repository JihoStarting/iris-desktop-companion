<div align="center">

<img src="docs/img/iris-launcher-logo.png" alt="Logo IRIS" width="220">

# IRIS

**Teman AI yang tinggal di desktopmu.**
Avatar 3D yang melayang di atas aplikasi lain, bersuara Jepang,
dan punya "tangan" untuk benar-benar mengerjakan tugas di komputer.

<sub><em>A desktop AI companion overlay for Windows + WSL2: VRM avatar, VOICEVOX voice, and a Hermes Agent bridge that can do real tasks on your computer. Documentation is in Indonesian.</em></sub>

<br>

![Versi](https://img.shields.io/badge/versi-v1.4.0-7c5cff?style=flat-square)
![Status](https://img.shields.io/badge/status-aktif%20dikembangkan-2ea44f?style=flat-square)
![Platform](https://img.shields.io/badge/Windows%20%2B%20WSL2-0078D6?style=flat-square&logo=windows&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-overlay-47848F?style=flat-square&logo=electron&logoColor=white)
![Python](https://img.shields.io/badge/Python-FastAPI-3776AB?style=flat-square&logo=python&logoColor=white)
![Lisensi](https://img.shields.io/badge/lisensi-All%20rights%20reserved-d73a49?style=flat-square)

[**Mulai cepat**](#-mulai-cepat) &nbsp;·&nbsp;
[**Fitur**](#-fitur) &nbsp;·&nbsp;
[**Contoh**](#-contoh-pemakaian) &nbsp;·&nbsp;
[**Arsitektur**](#-arsitektur) &nbsp;·&nbsp;
[**Keamanan**](#-keamanan) &nbsp;·&nbsp;
[**Dokumentasi**](#-dokumentasi)

</div>

<!--
  TIPS: bagian ini akan jauh lebih hidup dengan cuplikan nyata.
  Rekam GIF pendek (Iris menyapa, terjemah layar, kartu izin agen), simpan di docs/img/,
  lalu pasang di sini, contoh:
  <p align="center"><img src="docs/img/demo.gif" alt="Demo IRIS" width="720"></p>
-->

---

## ✨ Sekilas

Kebanyakan asisten AI hanya sebuah kotak chat. **IRIS berbeda: ia punya wujud.**

Wajahnya avatar 3D (VRM) yang duduk di desktopmu, bisa dicolek, diseret, diajak ngobrol, dan bereaksi sesuai suasana hatinya. Suaranya hidup lewat VOICEVOX dengan nada yang mengikuti emosi. Tangannya adalah Hermes Agent: ia bisa membuka folder, mencari file, menjalankan perintah, dan mencari di web, semua dengan pengaman berlapis supaya kamu tetap memegang kendali.

| 🖥️ Wajah dan suara | 🧠 Otak | 🤲 Tangan |
|:---|:---|:---|
| Overlay Electron: avatar VRM, bubble, input, dan suara VOICEVOX | `server.py` (FastAPI): obrolan, memori, dan penghubung semua layanan | Hermes Agent di WSL2 dengan sandbox Docker tanpa jaringan |

> [!NOTE]
> Proyek pribadi yang masih terus tumbuh. Dibuat dengan rasa sayang, diuji di PC pengembang, dan jujur soal mana yang sudah terbukti dan mana yang masih eksperimen (lihat [Status pengujian](docs/STATUS.md)).

---

## 🌟 Fitur

<table>
<tr>
<td width="50%" valign="top">

### 🎭 Karakter yang hidup
- Ekspresi, mood yang bertahan antarhari, bernapas, dan berkedip
- Ganti baju, tema musiman, dan **Iris Aura**
- Sekitar 20 klip gerak (VRMA)
- Bisa dicolek, diseret, duduk di tepi jendela, dan mengintip dari tepi layar

</td>
<td width="50%" valign="top">

### 🗣️ Suara
- VOICEVOX dengan nada dan kecepatan mengikuti emosi
- Lip-sync dan dukungan GPU (DirectML)
- Bicara lewat mikrofon (faster-whisper, opsional)

</td>
</tr>
<tr>
<td valign="top">

### 🤖 Agen yang bekerja
- `/agen` menjalankan tugas di **sandbox Docker tanpa jaringan**
- Kartu **Izinkan sekali / Tolak** untuk tindakan berisiko
- Tugas agen terjadwal lewat `/jadwal`

</td>
<td valign="top">

### 🔬 Bedah file statis
- `/rea` membedah exe, dll, apk, jar, dan firmware **tanpa menjalankannya**
- Mode `cepat`, standar, dan `dalam`

</td>
</tr>
<tr>
<td valign="top">

### 🌐 Terjemah layar
- OCR Jepang atau Inggris, diterjemahkan ke Indonesia
- Hasil digambar tepat di atas teks aslinya
- Mode pantau otomatis dan subtitle live

</td>
<td valign="top">

### 📄 Dokumen dan berkas
- Foto jadi PDF atau Word, `/ocr`, dan alat PDF
- Kecilkan atau ubah format gambar
- Notulen rapat jadi Word
- Surat resmi dari isian (PDF atau Word)
- Cari file lokal

</td>
</tr>
<tr>
<td valign="top">

### 📊 Widget HUD dan mini-browser
- Jam, cuaca, agenda (`.ics`), tugas, lagu, penyimpanan, dan jaringan di sisi karakter
- Panel browser dengan sepuluh akun terpisah
- Jembatan baca-saja untuk Hermes

</td>
<td valign="top">

### 📝 Produktivitas
- `/catat` dan `/todo` (tenggat, pengingat), disimpan lokal
- Pomodoro, timer, dan `/statistik` mingguan
- `/cadangan` menyimpan semua data lokal

</td>
</tr>
<tr>
<td valign="top">

### 🇯🇵 Belajar bahasa Jepang
- Mode belajar dan kuis kana (diperiksa lokal tanpa model)
- Kartu dari hasil terjemah
- Game teka-teki

</td>
<td valign="top">

### ⚡ Satu klik dan palet perintah
- `IrisLauncher.exe` menyalakan semua layanan berurutan, aman dijalankan berulang
- `Ctrl+K` mencari semua perintah dan aksi dalam satu kotak

</td>
</tr>
</table>

Daftar lengkapnya ada di [**docs/FITUR.md**](docs/FITUR.md).

---

## 💬 Contoh pemakaian

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari perintah.

```text
/agen sebutkan isi folder Download      → Hermes bekerja, Iris melapor dan memverifikasi hasilnya
/terjemah                               → seret area layar, teks Jepang berubah jadi Indonesia di tempat
/ocr word                               → foto kertas jadi dokumen Word
/rea cepat C:\unduhan\sampel.exe        → triase file mencurigakan tanpa menjalankannya
/notulen                                → rekaman rapat jadi notulen Word
/jadwal harian 07:00 cek tugas baru di e-learning
/catat beli kabel charger               → catatan singkat, tersimpan lokal
/todo kirim laporan jumat 09:00         → daftar tugas dengan tenggat, Iris mengingatkan
/kana                                   → kuis kana, diperiksa lokal tanpa model
/tekateki                               → game teka-teki bersama Iris
/aura nyala                             → cincin partikel bercahaya mengitari karakter
```

<details>
<summary><b>⌨️ Pintasan keyboard favorit</b></summary>

<br>

| Pintasan | Fungsi |
|:---|:---|
| `Ctrl+K` | Palet perintah |
| `Ctrl+Alt+C` | Buka chat |
| `Ctrl+Alt+T` | Terjemahkan layar (pilih area dengan menyeret) |
| `Ctrl+Alt+Y` | Ulangi terjemah di area terakhir |
| `Ctrl+Alt+G` | Bicara lewat mikrofon (tekan lagi untuk berhenti) |
| `Ctrl+Alt+S` | Screenshot layar |
| `Ctrl+Alt+V` | Tanya isi clipboard |
| `Ctrl+Alt+W` | Buka atau sembunyikan mini-browser |
| `Ctrl+Alt+H` | Tampilkan atau sembunyikan Iris |
| `Ctrl+Alt+Q` | Keluar darurat |

Daftar lengkap perintah dan pintasan: [docs/PERINTAH.md](docs/PERINTAH.md).

</details>

---

## 🧩 Arsitektur

```mermaid
flowchart LR
    A["🖥️ Overlay Electron<br/>avatar VRM, bubble, input"] <-->|"WebSocket + token"| B["🧠 server.py<br/>FastAPI, otak dan penghubung"]
    B -->|"API kompatibel OpenAI"| C["💬 9Router<br/>LLM"]
    B -->|"HTTP"| D["🔊 VOICEVOX<br/>suara"]
    B -->|"HTTP"| E["🤲 Hermes Agent<br/>WSL2, sandbox Docker"]
```

Overlay adalah **wajah dan suara**, `server.py` adalah **otak**, dan Hermes adalah **tangan**. Penjelasan per komponen ada di [Arsitektur dan teknologi](docs/ARSITEKTUR.md).

---

## 🔒 Keamanan

Memberi agen akses ke komputer itu serius, jadi IRIS memakai prinsip **jangan mengandalkan satu pagar saja**:

| | Pengaman |
|:-:|:---|
| 🔒 | Server hanya mendengar di `127.0.0.1`, dan `COMPANION_TOKEN` **wajib** diisi |
| 🧱 | Terminal agen berjalan di **sandbox Docker tanpa jaringan**, hanya bisa menulis di folder kerja |
| ✋ | Tindakan berisiko ditahan dulu: kartu **Izinkan sekali / Tolak** dengan dua klik, dan tanpa jawaban berarti ditolak |
| 🕵️ | Isi web, file, dan dokumen diperlakukan sebagai **data, bukan perintah** (perlindungan terhadap injeksi prompt) |
| 🙈 | Fitur yang menyentuh privasi **mati secara bawaan** |

Rinciannya, termasuk batas yang jujur dari tiap pengaman, ada di [Keamanan](docs/KEAMANAN.md).

> [!IMPORTANT]
> Sebagian fitur sudah lulus uji di PC pengembang, sebagian lain baru ditulis dan belum diuji penuh. Fitur yang belum terbukti ditandai *(eksperimental)*, dan daftar lengkapnya ada di [Status pengujian](docs/STATUS.md).

---

## 🚀 Mulai cepat

> Panduan langkah demi langkah dari nol ada di [**docs/QUICKSTART.md**](docs/QUICKSTART.md).

### 1. Prasyarat

| Kebutuhan | Keterangan |
|:---|:---|
| Windows 10/11 | Overlay berjalan di Windows |
| Node.js 18+ | Untuk Electron |
| Python 3.11+ | Untuk `server.py` |
| 9Router atau endpoint LLM kompatibel OpenAI | Berjalan di `localhost:20128` secara bawaan |
| VOICEVOX Engine *(opsional)* | Port `50021`; tanpa ini Iris menjawab lewat teks saja |
| WSL2 + Hermes Agent *(opsional)* | Hanya untuk fitur `/agen` |
| faster-whisper *(opsional)* | Hanya untuk bicara lewat mikrofon |

<details>
<summary>Catatan soal VOICEVOX dan memori</summary>

<br>

Peluncur menjalankan `vv-engine\run.exe` (build DirectML, mis. versi 0.25.2) dengan GPU yang mendukung DirectX 12; tanpa folder itu ia memakai unit `voicevox` di WSL (CPU). Folder `vv-engine` tidak ada di repositori, letakkan sendiri di folder proyek.

Disarankan RAM 16 GB jika Hermes dan model lokal dijalankan bersamaan. Batas memori WSL di proyek ini diset 4 GB lewat `.wslconfig`.

</details>

### 2. Instalasi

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

### 3. Isi `.env`

Buka `.env` dan isi dengan nilai milikmu sendiri. **`COMPANION_TOKEN` wajib diisi** (minimal 16 karakter); server langsung berhenti dengan pesan `[FATAL]` kalau kosong. Buat tokennya dengan:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

> [!WARNING]
> **Jangan pernah meng-commit file `.env`.**

### 4. Jalankan

**Paling mudah: lewat peluncur.** `IrisLauncher.exe` menyalakan WSL, layanan pendukung, server, dan overlay sekaligus. Bangun sendiri dengan `IrisLauncher-src\build.bat` (memakai `csc.exe` bawaan Windows, tanpa memasang apa pun), atau unduh dari tab Releases bila tersedia.

<details>
<summary><b>Atau jalankan manual</b> (dua terminal di folder proyek)</summary>

<br>

**Terminal 1: server**

```powershell
.\.venv\Scripts\python.exe server.py
```

**Terminal 2: overlay**

```powershell
npm start
```

Cek kesehatan layanan di `http://127.0.0.1:8765/health`. Untuk sekadar memastikan server hidup (tanpa memeriksa layanan lain), buka `http://127.0.0.1:8765/ping`; jawabannya `{"ok":true}`.

> [!NOTE]
> Karena `COMPANION_TOKEN` wajib, halaman `http://127.0.0.1:8765` di browser tidak bisa dipakai untuk chat (browser tidak dapat mengirim header token). Gunakan overlay Electron. Halaman tes `dev/test_client.html` hanya tersedia bila kamu sengaja menjalankan server dengan `COMPANION_ALLOW_NO_TOKEN=1` dan token kosong.

</details>

---

## 📚 Dokumentasi

README ini sengaja dibuat ringkas. Detailnya ada di folder [`docs/`](docs/):

| Mulai di sini | |
|:---|:---|
| 🚀 [QUICKSTART](docs/QUICKSTART.md) | Dari nol sampai Iris menjawab |
| 🌟 [Fitur](docs/FITUR.md) | Daftar fitur lengkap: avatar, interaksi, suara, penglihatan, agen, infrastruktur |
| ⌨️ [Perintah dan pintasan](docs/PERINTAH.md) | Semua perintah `/` dan pintasan keyboard |
| 📖 [Panduan fitur](docs/PANDUAN.md) | Mikrofon, terjemah layar, `/ocr`, `/rea`, HUD, klip VRMA, mini-browser, Hermes |

| Pengaturan dan teknis | |
|:---|:---|
| ⚙️ [Konfigurasi](docs/KONFIGURASI.md) | Variabel `.env`, Hermes, dan opsi `IRIS_*` |
| 🚦 [Peluncur](docs/PELUNCUR.md) | `IrisLauncher.exe`, cek kesehatan, dan layanan |
| 🧩 [Arsitektur dan teknologi](docs/ARSITEKTUR.md) | Komponen dan cara mereka terhubung |
| 📁 [Struktur proyek dan aset](docs/STRUKTUR.md) | Pohon berkas dan aset pihak ketiga |

| Keamanan dan status | |
|:---|:---|
| 🔒 [Keamanan](docs/KEAMANAN.md) | Pengaman berlapis dan batasnya |
| 🧪 [Status pengujian dan rencana](docs/STATUS.md) | Apa yang sudah terbukti, apa yang belum, dan apa berikutnya |
| 🛠️ [Pemecahan masalah](docs/PEMECAHAN-MASALAH.md) | Gejala umum dan cara mengatasinya |
| 📝 [Riwayat pembaruan](docs/CHANGELOG.md) | Catatan perubahan per tanggal |

---

## 📌 Status proyek

| | |
|:---|:---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | **v1.4.0** (peluncur `IrisLauncher.exe`; sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 12 Desember 2026 |

## 🔐 Melaporkan celah keamanan

Mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

## 📜 Lisensi

Repositori ini dapat dilihat publik, tetapi **hak cipta dilindungi (All rights reserved)**: kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi masing-masing pembuatnya.

---

<div align="center">

Dibuat dengan ♥ oleh **KangJiho**

<sub>by: KangJiho</sub>

</div>
