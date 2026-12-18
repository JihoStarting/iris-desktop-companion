<p align="center">
  <img src="docs/img/banner.svg" alt="IRIS, teman AI di desktop Windows" width="100%">
</p>

<p align="center">
  <img alt="Versi" src="https://img.shields.io/badge/versi-v1.4.0-8B7CFF?style=flat-square&labelColor=0E1022">
  <img alt="Platform" src="https://img.shields.io/badge/Windows%20%2B%20WSL2-3DD6C6?style=flat-square&labelColor=0E1022">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-overlay-8B7CFF?style=flat-square&logo=electron&logoColor=white&labelColor=0E1022">
  <img alt="Python" src="https://img.shields.io/badge/Python-FastAPI-3DD6C6?style=flat-square&logo=python&logoColor=white&labelColor=0E1022">
  <img alt="Avatar" src="https://img.shields.io/badge/avatar-three.js%20%2B%20VRM-8B7CFF?style=flat-square&labelColor=0E1022">
  <img alt="Pengujian" src="https://img.shields.io/badge/pengujian-sebagian%20(lihat%20Status)-E0A458?style=flat-square&labelColor=0E1022">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-all%20rights%20reserved-555B7A?style=flat-square&labelColor=0E1022">
</p>

<p align="center">
  <a href="#tentang"><b>Tentang</b></a> &nbsp;·&nbsp;
  <a href="#fitur"><b>Fitur</b></a> &nbsp;·&nbsp;
  <a href="#demo"><b>Demo</b></a> &nbsp;·&nbsp;
  <a href="#cctv"><b>CCTV</b></a> &nbsp;·&nbsp;
  <a href="#perintah"><b>Perintah</b></a> &nbsp;·&nbsp;
  <a href="#arsitektur"><b>Arsitektur</b></a> &nbsp;·&nbsp;
  <a href="#keamanan"><b>Keamanan</b></a> &nbsp;·&nbsp;
  <a href="#mulai-cepat"><b>Mulai cepat</b></a> &nbsp;·&nbsp;
  <a href="#konfigurasi"><b>Konfigurasi</b></a> &nbsp;·&nbsp;
  <a href="#pemecahan-masalah"><b>Pemecahan masalah</b></a> &nbsp;·&nbsp;
  <a href="#pengembangan"><b>Pengembangan</b></a> &nbsp;·&nbsp;
  <a href="#arah-pengembangan"><b>Arah pengembangan</b></a> &nbsp;·&nbsp;
  <a href="#status"><b>Status</b></a> &nbsp;·&nbsp;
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

> [!TIP]
> **Baru, 18 Desember 2026:** README disinkronkan dengan kode terbaru. **CCTV God Eye** kini didokumentasikan penuh: peta dengan penanda, favorit, peta panas, dinding berpreset, rekam otomatis saat ada gerakan, linimasa klip, notifikasi, statistik lalu lintas, dan mode layar besar (kiosk). Angka baris, jumlah saluran IPC, dan tabel dokumentasi dihitung ulang dari berkas yang ada. Rinciannya di [Changelog](docs/CHANGELOG.md) dan [docs/CCTV.md](docs/CCTV.md).

<details>
<summary><b>Sorotan sekilas</b> (untuk yang cuma mau tahu isi proyek ini)</summary>
<br>

| | |
|---|---|
| **Apa** | Teman AI desktop Windows: avatar VRM 3D, suara VOICEVOX, agen komputer lewat Hermes |
| **Bedanya** | Setiap fitur gagal sendiri-sendiri, dan agen dikurung lima lapis pengaman |
| **Skala** | Sekitar 35.500 baris di 18 berkas inti, 14 dokumen, 83 saluran IPC di dua jembatan |
| **Terbaru** | CCTV God Eye: kamera publik daerah dan kamera sendiri jadi peta, dinding, dan perekam gerakan |
| **Jujur** | Status pengujian per area: Lulus, Sebagian, Belum diuji |

</details>

### Pilih jalurmu

| Kamu ingin... | Mulai dari |
|---|---|
| Mencoba Iris secepat mungkin (chat dan avatar saja) | [Mode Lite, 5 menit](#mode-lite) |
| Pasang lengkap: suara, agen komputer, CCTV | [Mulai cepat](#mulai-cepat) lalu [Fitur apa butuh apa](#fitur-apa-butuh-apa) |
| Memantau lalu lintas atau kamera sendiri | [CCTV God Eye](#cctv) |
| Tahu apa yang boleh dan tidak boleh dilakukan agen | [Keamanan](#keamanan) |
| Menyetel `.env`, port, atau memori | [Konfigurasi](#konfigurasi) dan [RAM](#performa-dan-ram) |
| Ada yang error | [Pemecahan masalah](#pemecahan-masalah) |
| Ikut membaca atau mengembangkan kodenya | [Pengembangan](#pengembangan) dan [Arah pengembangan](#arah-pengembangan) |
| Tahu fitur mana yang sudah terbukti jalan | [Status pengujian](#status) |

<a id="tentang"></a>
<h2><img src="docs/img/sec/tentang.svg" width="100%" alt="Tentang"></h2>

IRIS adalah asisten AI yang punya wujud, bukan sekadar kotak chat. Avatar 3D (VRM) melayang di atas aplikasi lain, bisa dicolek, diseret, dan diajak ngobrol. Suaranya dari VOICEVOX, dengan nada yang mengikuti emosi. Untuk tugas yang butuh akses ke komputer, IRIS meneruskannya ke Hermes Agent, dengan beberapa lapis pengaman.

| Bagian | Peran |
|---|---|
| **Wajah dan suara** | Overlay Electron: avatar VRM, bubble, dan kotak input |
| **Otak** | `server.py` (FastAPI + WebSocket), penghubung antar layanan |
| **Tangan** | Hermes Agent di WSL2, terminalnya di sandbox Docker tanpa jaringan |

**Prinsip rancangannya:**

- **Modular dan gagal sendiri-sendiri.** Hanya chat dan avatar yang wajib; suara, agen, mikrofon, OCR, dan CCTV masing-masing opsional dan tidak menjatuhkan server bila tidak ada.
- **Lokal lebih dulu.** Server hanya mendengar di `127.0.0.1`. Ke mana teks dan gambar pergi ditentukan oleh endpoint LLM yang kamu pilih.
- **Berlapis, bukan satu pagar.** Token, sandbox, kartu izin, perlakuan data tidak tepercaya, dan privasi bawaan mati saling menutup celah.
- **Jujur soal status.** Setiap fitur dilabeli Lulus, Sebagian, atau Belum diuji di [Status pengujian](docs/STATUS.md).

> [!NOTE]
> Proyek ini dibuat pribadi dan masih terus dikembangkan. Sebagian fitur sudah diuji di PC pengembang, sebagian lain baru ditulis dan ditandai *(eksperimental)*. Daftarnya ada di [Status pengujian](docs/STATUS.md).

<a id="fitur"></a>
<h2><img src="docs/img/sec/fitur.svg" width="100%" alt="Fitur"></h2>

<p align="center"><a href="docs/FITUR.md"><img src="docs/img/fitur.svg" width="100%" alt="Kartu dua belas fitur IRIS"></a></p>

<details>
<summary><b>Versi teks daftar fitur</b></summary>
<br>

| Kelompok | Fitur | Isinya |
|---|---|---|
| **Teman** | Karakter | Ekspresi, mood antarhari, ganti baju, tema musiman, Iris Aura, sekitar 20 klip gerak |
| | Suara | VOICEVOX dengan nada mengikuti emosi, lip-sync, GPU (DirectML), mikrofon |
| **Alat** | Agen | `/agen` di sandbox Docker tanpa jaringan; tindakan berisiko menunggu kartu izin |
| | Bedah file | `/rea` untuk exe, dll, apk, jar, firmware tanpa menjalankannya; arsip RPA dan XP3 lewat plugin *(eksperimental)* |
| | Terjemah layar | OCR Jepang / Inggris digambar di atas teks asli; mode pantau dan subtitle live |
| | Dokumen | Foto ke PDF / Word, alat PDF, ubah format, notulen, surat resmi, cari file lokal |
| | CCTV | Kamera IP dan CCTV publik daerah: dinding, peta God Eye, rekam otomatis saat gerak, hitung kendaraan, mode kiosk |
| | Mini-browser | Sepuluh akun terpisah dan jembatan baca-saja untuk Hermes |
| **Keseharian** | Widget HUD | Jam, cuaca, agenda, tugas, lagu, penyimpanan, jaringan |
| | Catatan dan fokus | `/catat`, `/todo`, Pomodoro, statistik, cadangan lokal |
| | Belajar Jepang | Mode belajar, kuis kana, kartu dari terjemahan, teka-teki |
| | Palet dan peluncur | `Ctrl+K` untuk semua perintah; `IrisLauncher.exe` satu klik |

</details>

Daftar lengkapnya ada di [docs/FITUR.md](docs/FITUR.md).

<a id="fitur-apa-butuh-apa"></a>

### Fitur apa butuh apa

Hanya chat dan karakter yang wajib. Fitur lain gagal sendiri-sendiri, dengan pesan yang menjelaskan apa yang kurang.

| Fitur | Yang dibutuhkan | Kalau tidak ada |
|---|---|---|
| Chat dan karakter | Endpoint LLM kompatibel OpenAI (`NINEROUTER_URL`) dan `assets/iris.vrm` | Tidak jalan: ini kebutuhan minimum |
| Suara Iris | VOICEVOX di `127.0.0.1:50021` (`VOICEVOX_URL`, `VOICEVOX_SPEAKER`) | Teks tetap muncul di bubble, tanpa suara; terminal server mencatat `VOICEVOX gagal` |
| Tugas komputer (`/agen`) | WSL2, Hermes Agent, dan Docker untuk sandbox | `/agen` melapor Hermes tidak aktif; perintah lain tetap jalan |
| Bicara lewat mikrofon | `faster-whisper` dan mikrofon | Pesan "Pengenalan suara belum terpasang"; model Whisper diunduh saat pertama dipakai |
| Foto ke PDF / Word, alat PDF dan gambar | Pillow wajib; opsional `pypdf`, `python-docx`, `reportlab`, `pypdfium2`, OpenCV, Tesseract | Fitur terkait memberi galat yang menyebut paket yang kurang |
| Ubah format (`/konversi`) | `openpyxl`, `reportlab`, `python-docx`, `pypdf`; LibreOffice opsional untuk `.doc` / `.xls` | Konversi yang butuh paket itu gagal dengan pesan jelas |
| Terjemah layar dan `/ocr` | Pillow, OCR (`winocr` atau Tesseract), dan model yang bisa membaca gambar (`NINEROUTER_VISION_MODEL`; kosong berarti memakai `NINEROUTER_MODEL`) | Terjemahan tidak muncul; cek `/health` dan log server |
| CCTV | `ffmpeg` di folder overlay atau PATH; opsional model YOLOX lewat `node electron/cctv/cctv-alat.js siapkan` | Jendela CCTV tidak membuka siaran; hitung kendaraan mati |
| Bedah file (`/rea`) | Hanya pustaka standar Python; `rea_triage_split/` (berisi `rea_triage.py` dan `rea_parts/`) harus ada di folder proyek | `/rea` tidak tersedia |
| Mini-browser (`/chrome`) | Bawaan Electron, tanpa tambahan | Bukan masalah |
| Ganti baju | File VRM tambahan di `assets/` yang didaftarkan di `OUTFITS` | Baju tersimpan yang hilang diganti ke baju bawaan |
| Animasi | `assets/animations/*.vrma` dan `clips.json` | Memakai gerakan prosedural bawaan |

<a id="cctv"></a>

### CCTV God Eye

Kamera IP sendiri atau CCTV lalu lintas resmi daerah, di jendela terpisah. Buka dengan `/cctv` atau `Ctrl+Alt+X`. Tidak perlu server, port, atau kunci API.

```mermaid
flowchart LR
  K["Kamera IP / RTSP<br>atau portal CCTV publik"] --> F["ffmpeg"]
  F -->|bingkai JPEG| M["cctv-main.js"]
  M --> W["Jendela CCTV<br>(sandbox, cctv-preload.js)"]
  M -->|hitung kendaraan| D["Model lokal YOLOX<br>folder models/"]
  M -->|gerakan terdeteksi| G["Klip MP4 dan foto<br>folder klip gerakan"]
  M -->|tile peta| T["Penyedia tile peta"]
  W -.->|hanya bila tombol AI nyala| R["9Router<br>jenis, merek, warna"]
```

| `/cctv jogja` | `/cctv wall` | `/cctv peta` | `/cctv isi` |
|:-:|:-:|:-:|:-:|
| Pilih kamera satu kota | 12 kamera per halaman | Kamera sebagai titik di peta | Ambil kamera dari portal resmi, yang mati dibuang |

| Kelompok | Kemampuan |
|---|---|
| **Navigasi** | Panel wilayah, dinding 12 petak, peta God Eye, dinding favorit (maksimal 12 kamera berbintang), campuran semua kota, preset dinding yang bisa disimpan dan dimuat |
| **Peta** | Lima gaya (gelap, jalan, satelit, satelit dengan label, topo), titik perkiraan berongga yang bisa ditepatkan (`/cctv lokasi`), penanda berwarna beserta catatan, cincin radius, ukur jarak, peta panas kepadatan per jam, dinding 12 kamera terdekat, dan mode hemat |
| **Analisis** | Hitung kendaraan lokal (mobil, motor, sepeda, bus, truk, orang) dengan YOLOX, statistik arus per menit, kesehatan per kamera (uptime, putus, gerakan hari ini), pengenalan jenis, merek, dan warna lewat model di 9Router (hanya bila dinyalakan) |
| **Perekaman** | Deteksi gerakan, foto otomatis, rekam otomatis ke klip MP4, linimasa klip, unduh 5 menit terakhir, notifikasi bunyi dan sistem |
| **Tampilan** | Mode malam (bisa otomatis 18:00 sampai 06:00), hitam-putih, tata letak dinding, putar otomatis tiap 20 detik, mode kiosk layar besar, HUD radar God Eye |

`ffmpeg` hanya berjalan selama jendela CCTV terbuka. Daftar perintah, tombol, dan catatan privasi lengkap ada di [docs/CCTV.md](docs/CCTV.md).

<details>
<summary><b>Pintasan di jendela CCTV</b></summary>
<br>

| Tombol | Fungsi | Tombol | Fungsi |
|:-:|---|:-:|---|
| `1`-`9` | Pilih kamera | `M` | Peta God Eye |
| `G` | Dinding, atau kembali dari petak | `A` | Campuran semua kota / lihat semua di peta |
| `R` | Sambung ulang | `S` | Simpan foto |
| `T` | Selalu di atas | `F` | Layar penuh |
| `O` | Hitung kendaraan | `Y` | Statistik lalu lintas |
| `E` | Mode malam | `K` | Hitam-putih |
| `L` | Tata letak dinding | `H` | Sembunyikan kamera mati (di peta: peta panas) |
| `P` | Putar otomatis | `N` | Notifikasi gerakan |
| `J` | Linimasa klip | `B` | Mode kiosk (`Esc` keluar) |
| `Z` | Mode God Eye | `?` | Bantuan pintasan |
| `,` `.` | Halaman dinding sebelumnya / berikutnya | `I` / `C` / `X` / `D` | Di peta: favorit / cincin / tandai / daftar |

</details>

> [!NOTE]
> Alamat kamera disimpan terenkripsi bila enkripsi Windows tersedia. Portal publik tidak boleh mengalihkan ke alamat LAN, dan jendela CCTV berjalan di sandbox dengan jembatan IPC sempit. Gunakan hanya untuk kamera milikmu atau siaran yang memang publik.

<a id="demo"></a>
<h2><img src="docs/img/sec/demo.svg" width="100%" alt="Cara kerja agen"></h2>

<p align="center"><img src="docs/img/demo.svg" width="100%" alt="Ilustrasi alur /agen: kartu izin muncul, pengguna menolak, file tetap utuh"></p>

Urutan lengkap satu tugas `/agen`, dari konfirmasi sampai verifikasi hasil:

```mermaid
sequenceDiagram
  actor U as Kamu
  participant O as Overlay
  participant S as server.py
  participant H as Hermes (WSL2)
  U->>O: /agen hapus file lama di folder kerja
  O->>S: pesan lewat /ws
  S->>S: cek kata berbahaya (hapus, pindah, timpa, format)
  S-->>O: kartu konfirmasi (kedaluwarsa 120 detik)
  U->>O: setuju
  S->>H: kirim tugas
  H-->>S: permintaan izin untuk perintah berisiko
  S-->>O: kartu Izinkan sekali / Tolak
  U->>O: dua klik, tombol aktif setelah jeda 1,4 detik
  O->>S: once atau deny (tanpa jawaban = tolak)
  S->>H: teruskan jawaban
  H-->>S: hasil dari sandbox Docker tanpa jaringan
  S-->>O: ringkasan, plus [Verifikasi Iris] untuk path di folder kerja
```

<a id="perintah"></a>
<h2><img src="docs/img/sec/perintah.svg" width="100%" alt="Perintah"></h2>

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari perintah. Ketik `/help` (alias `/bantuan`) untuk daftar lengkap di dalam aplikasi.

<p align="center"><img src="docs/img/palette.svg" width="100%" alt="Palet perintah Ctrl+K"></p>

<a id="perintah-chat"></a>

### Perintah chat

| Kelompok | Perintah |
|---|---|
| **Agen dan web** | `/agen`, `/chrome` (mini-browser), `/rangkum` (ringkas halaman), `/layar`, `/clip` |
| **Terjemah dan teks** | `/terjemah` (alias `/tl`), `/ocr`, `/pantau` |
| **Dokumen** | `/pdf`, `/docx`, `/gabung`, `/pisah`, `/rotasi`, `/kompres`, `/pdf2img`, `/kecilkan`, `/ubah`, `/konversi`, `/notulen`, `/surat`, `/berkas` |
| **Bedah file** | `/rea` (`cepat`, `dalam`, `xref`, `disasm`) |
| **CCTV** | `/cctv` (`wall`, `peta`, `isi`, `kota`, `cari`, `lokasi`, `nama`, `katalog`, `portal`, `daftar`, `tambah`, `cek`, `kualitas`) |
| **Keseharian** | `/catat`, `/todo`, `/jadwal`, `/pagi`, `/timer`, `/pomodoro`, `/statistik`, `/cadangan`, `/pulihkan` |
| **Belajar dan hiburan** | `/kana`, `/tekateki`, `/funfact`, `/sapa` |
| **Karakter** | `/baju`, `/tema`, `/aura`, `/animasi`, `/gerakan`, `/nari`, `/duduk` |
| **Suara** | `/stt`, `/vagen`, `/lokal`, `/volume`, `/bisu` (alias `/mute`), `/vv` |
| **Sistem** | `/sistem`, `/kualitas` (alias `/gpu`), `/palet`, `/pengaturan`, `/muatulang`, `/ekspor`, `/uji` |

Alias lengkap diambil dari `SLASH_ALIAS` di `app.js` dan ditabelkan di [docs/PERINTAH.md](docs/PERINTAH.md#alias-perintah).

<details>
<summary><b>Ubah format Dokumen dan Spreadsheet (<code>/konversi</code>)</b></summary>
<br>

<p align="center"><img src="docs/img/konversi.svg" width="100%" alt="Peta konversi: DOCX, DOC, PDF, TXT, XLSX, XLS, dan CSV ke format tujuan"></p>

Lampirkan file (seret ke Iris) lalu ketik tujuannya, atau beri path dalam tanda kutip:

```
/konversi pdf
/konversi csv "D:\data\penjualan.xlsx"
```

Banyak berkas sekaligus jadi satu `.zip`, dan berkas yang gagal dilewati lalu dilaporkan. Rumus Excel dipindahkan sebagai nilai terakhir yang tersimpan, dan PDF ke Word hanya memindahkan teksnya. Teks berawalan `=` dari CSV tidak pernah menjadi rumus. Rinciannya ada di [docs/PERINTAH.md](docs/PERINTAH.md#ubah-format-dokumen-konversi).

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
| `/cctv surakarta` | Daftar CCTV publik satu kota |
| `/rea cepat C:\unduhan\sampel.exe` | Triase file mencurigakan tanpa menjalankannya |
| `/notulen` | Rekaman rapat jadi notulen Word |
| `/jadwal harian 07:00 cek tugas baru di e-learning` | Jadwalkan tugas agen, sekali atau berulang |
| `/catat beli kabel charger` | Catatan singkat, tersimpan lokal |
| `/todo kirim laporan jumat 09:00` | Daftar tugas dengan tenggat |
| `/vv tidur` | Tidurkan VOICEVOX untuk melonggarkan RAM |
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
| `Ctrl+Alt+G` | Bicara lewat mikrofon (tekan lagi untuk berhenti; tahan lebih dari sekitar 0,45 detik untuk tahan-untuk-bicara pada tombol mic) |
| `Ctrl+Alt+S` | Screenshot layar |
| `Ctrl+Alt+V` | Tanya isi clipboard |
| `Ctrl+Alt+W` | Buka atau sembunyikan mini-browser |
| `Ctrl+Alt+X` | Buka atau tutup jendela CCTV (cadangan bila bentrok: `Ctrl+Shift+Alt+X`) |
| `Ctrl+Alt+H` | Tampilkan atau sembunyikan Iris |
| `Ctrl+Alt+B` | Bisukan suara overlay (cadangan: `Ctrl+Alt+M`; bisa diganti lewat `IRIS_MUTE_KEY`) |
| `Ctrl+Alt+Q` | Keluar darurat |
| `Ctrl+Alt+D` | Buka DevTools; hanya di mode pengembangan, tidak tersedia di versi rilis |

Terminal Electron mencetak `Pintasan terdaftar: ...` untuk tiap pintasan yang berhasil. Daftar lengkapnya ada di [docs/PERINTAH.md](docs/PERINTAH.md).

</details>

<a id="arsitektur"></a>
<h2><img src="docs/img/sec/arsitektur.svg" width="100%" alt="Arsitektur"></h2>

<p align="center">
  <img src="docs/img/architecture.svg" alt="Diagram arsitektur: overlay Electron terhubung lewat WebSocket ke server.py, yang menghubungi 9Router, VOICEVOX, dan Hermes Agent lewat HTTP" width="100%">
</p>

Overlay adalah wajah dan suara, `server.py` adalah otak, dan Hermes adalah tangan. Penjelasan per komponen ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

```mermaid
flowchart LR
  subgraph WIN["Windows"]
    O["Overlay Electron<br>avatar VRM, bubble, input"]
    S["server.py :8765<br>FastAPI + WebSocket"]
    V["VOICEVOX :50021"]
    L["9Router / LLM :20128"]
    C["Jendela CCTV<br>cctv-main.js + ffmpeg"]
  end
  subgraph WSL["WSL2"]
    H["Hermes Agent :8642"]
    D["Sandbox Docker<br>tanpa jaringan"]
  end
  O <-->|"/ws + X-Iris-Token"| S
  S -->|"OpenAI-compatible"| L
  S -->|"HTTP (TTS)"| V
  S -->|"HTTP API"| H
  H --> D
  O -.->|"IPC"| C
```

| Layanan | Port bawaan | Variabel | Wajib? |
|---|---|---|---|
| `server.py` | `127.0.0.1:8765` | `COMPANION_HOST`, `COMPANION_PORT` | Ya |
| 9Router / endpoint LLM | `localhost:20128` | `NINEROUTER_URL` | Ya |
| VOICEVOX | `127.0.0.1:50021` | `VOICEVOX_URL` | Tidak |
| Hermes Agent | `127.0.0.1:8642` | `HERMES_URL` | Tidak |

<a id="teknis"></a>
<h2><img src="docs/img/sec/teknis.svg" width="100%" alt="Di balik layar"></h2>

Satu pesan melewati beberapa lapisan sebelum Iris menjawab. Jalur atas adalah obrolan biasa; awalan `/agen` membelokkannya ke cabang bawah, tempat kartu izin menunggu jawabanmu.

<p align="center"><img src="docs/img/flow.svg" width="100%" alt="Alur satu pesan: kamu, overlay, server.py, 9Router, VOICEVOX, avatar; cabang /agen lewat konfirmasi, Hermes, kartu izin, sandbox Docker, dan verifikasi"></p>

Kodenya terbagi tiga lapisan dengan batas yang jelas:

<p align="center"><img src="docs/img/codemap.svg" width="100%" alt="Peta kode: ukuran dua belas modul utama dalam baris, dikelompokkan menurut Electron, renderer, dan Python"></p>

| Lapisan | Berkas utama | Baris | Tugas |
|---|---|--:|---|
| **Python** | `backend/server.py` | 6.558 | Otak: WebSocket, LLM, suara, agen, izin, kesehatan |
| | `backend/iris_docs.py` | 2.724 | Dokumen: foto ke PDF / Word, alat PDF, konversi, notulen, surat |
| | `backend/iris_translate_img.py` | 1.767 | OCR dan penggambar ulang terjemahan layar |
| **Renderer** | `renderer/app.js` | 8.778 | Avatar VRM, bubble, perintah `/`, palet, monitor |
| | `renderer/index.html` | 4.113 | Markup dan CSS overlay |
| | `renderer/ctx.js` | 1.508 | Widget HUD: jam, cuaca, agenda, tugas, lagu |
| **Electron** | `electron/main.js` | 3.693 | Jendela, tray, pintasan, IPC, keamanan jendela |
| | `electron/cctv/cctv-main.js` | 1.554 | `ffmpeg`, katalog, peta, penanda, klip gerakan, hitung kendaraan |
| | `electron/ctx-main.js` | 316 | Sisi main untuk widget HUD: cuaca, kalender, penyimpanan, jaringan |
| | `electron/cctv/cctv-core.js` | 359 | Pengurai portal dan alamat siaran, argumen `ffmpeg`, penyaring alamat lokal |
| | `electron/cctv/cctv-alat.js` | 117 | Alat baris perintah: `cek` (diagnosis portal) dan `siapkan` (unduh model) |
| **Jendela CCTV** | `electron/cctv/cctv.html` | 2.100 | Dinding, peta God Eye, penanda, klip, HUD |
| | `electron/preload.js` | 125 | Jembatan sempit antara renderer dan main |

Angka baris dihitung dari berkas yang diunggah pada 18 Desember 2026 (`server.py` naik dari 6.066 ke 6.558 baris sejak hitungan 16 Desember). Modul `/rea` (`rea_triage.py` dan `rea_parts/`) dan peluncur (`IrisLauncher-src/`) tidak termasuk dalam tabel ini.

| Antarmuka | Pihak | Rincian |
|---|---|---|
| **HTTP** | `server.py` | `/ping`, `/health`, serta `/internal/identity` yang membuktikan identitas server dengan HMAC sebelum token dikirim |
| **WebSocket** `/ws` | Overlay ke `server.py` | Dijaga `Origin`, penjaga `Host` (melawan DNS rebinding), dan header `X-Iris-Token`; belasan jenis pesan masuk (chat, `make_doc`, `ocr`, `stt`, `translate_image`, `approval`, `cancel`, dan lainnya) |
| **IPC Electron** | `app.js` ke `main.js` | 31 `invoke` dan 15 `send` di `preload.js` (dihitung 18 Desember 2026); semuanya lewat `contextBridge`, tidak ada Node di halaman |
| **IPC CCTV** | `cctv.html` ke `cctv-main.js` | 20 `invoke` dan 17 `send` di `cctv-preload.js`; panjang masukan dibatasi di jembatan (alamat 500 huruf, foto 400 KB, maksimal 12 kamera di dinding) |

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
| **01** | Jaringan | Server hanya mendengar di `127.0.0.1`; `COMPANION_TOKEN` wajib (minimal 16 karakter), dan server menolak start bila kosong atau terlalu pendek |
| **02** | Isolasi | Terminal agen berjalan di sandbox Docker tanpa jaringan, hanya bisa menulis di folder kerja |
| **03** | Persetujuan | Tindakan berisiko ditahan dulu dengan kartu Izinkan sekali / Tolak (dua klik); tanpa jawaban berarti ditolak |
| **04** | Isi tidak tepercaya | Isi web, file, dan dokumen diperlakukan sebagai data, bukan perintah (perlindungan terhadap injeksi prompt) |
| **05** | Privasi | Fitur yang menyentuh privasi mati secara bawaan |

</details>

**Apa yang dilindungi, dan di mana batasnya.** Tiap pengaman punya batas; berikut yang paling penting:

| Pengaman | Melindungi dari | Batasnya, apa adanya |
|---|---|---|
| Token `/ws` + `Origin` + penjaga `Host` | Halaman web atau aplikasi lain yang mencoba bicara ke server | Satu-satunya pengecualian `COMPANION_ALLOW_NO_TOKEN=1` hanya untuk pengembangan |
| Konfirmasi tugas `/agen` | Salah ketik dan salah paham (hapus, pindah, timpa, format) | Hanya membaca teks permintaanmu, bukan tindakan yang dipilih agen |
| Kartu izin Hermes | Perintah berisiko yang dijalankan tanpa sepengetahuanmu | Detektor Hermes berbasis pola dan punya celah; pada uji 9 November 2026 `rm` dengan path berkutip lolos tanpa kartu |
| Sandbox Docker tanpa jaringan | Data folder kerja dikirim keluar lewat terminal agen | Agen tetap bisa menghapus isi folder kerjanya; alat web bawaan Hermes berjalan di luar kontainer |
| Pemisahan data tidak tepercaya | Instruksi tersembunyi di halaman web, file, atau hasil `/rea` | Bergantung pada kepatuhan model; baru lulus 2 uji, jangan dianggap pagar teknis |
| Izin otomatis baca-saja (`AGENT_APPROVAL_AUTO=readonly`) | Kartu izin berulang untuk perintah yang terbukti hanya membaca | Opt-in dan bawaan mati; pemeriksaan statis tidak bisa menjamin 100% |
| Daftar putih `app://` | Halaman overlay membaca `.env`, `server.py`, atau riwayat | Baru diuji dengan harness terpisah, belum di PC |

Laporan agen juga tidak selalu benar: pernah melaporkan "berhasil dihapus" padahal tidak ada tindakan sama sekali. Cek dengan `dir` atau `ls`; Iris menambah `[Verifikasi Iris]` untuk path di folder kerja agen. Riwayat obrolan dan memori tersimpan polos di disk, jadi jangan taruh folder proyek di drive yang tersinkron ke cloud.

Rincian lengkap dan semua batasnya ada di [docs/KEAMANAN.md](docs/KEAMANAN.md). Untuk melaporkan celah keamanan, mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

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
| Model avatar `.vrm` | Wajib; repositori tidak menyertakannya |
| VOICEVOX Engine | Opsional. Port `50021`; tanpa ini Iris menjawab lewat teks saja |
| WSL2 + Hermes Agent | Opsional. Hanya untuk `/agen` |
| faster-whisper | Opsional. Hanya untuk bicara lewat mikrofon |

<details>
<summary>Catatan soal VOICEVOX dan memori</summary>
<br>

Peluncur menjalankan `vv-engine\run.exe` (build DirectML, mis. versi 0.25.2) dengan GPU yang mendukung DirectX 12; tanpa folder itu ia memakai unit `voicevox` di WSL (CPU). Folder `vv-engine` tidak ada di repositori, letakkan sendiri di folder proyek.

RAM 16 GB disarankan jika Hermes dan model lokal dijalankan bersamaan. Batas memori WSL di proyek ini diset 4 GB lewat `.wslconfig`; lihat [Performa dan RAM](#performa-dan-ram).

</details>

<a id="mode-lite"></a>

### Mode Lite (chat dan avatar, sekitar 5 menit)

Mode Lite hanya butuh Python, Node.js, satu endpoint LLM, dan satu file model VRM. Suara, agen, mikrofon, dan CCTV boleh menyusul.

**1. Unduh dan pasang** (PowerShell):

```powershell
git clone https://github.com/JihoStarting/iris-desktop-companion.git
cd iris-desktop-companion

npm install

python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

copy .env.example .env
```

**2. Isi `.env`** dengan nilai milikmu sendiri:

```ini
NINEROUTER_URL=http://localhost:20128/v1
NINEROUTER_API_KEY=
NINEROUTER_MODEL=nama-model-atau-combo-milikmu
COMPANION_TOKEN=isi-token-acak-minimal-16-karakter
```

- `COMPANION_TOKEN` wajib. Server langsung berhenti dengan pesan `[FATAL]` bila kosong atau kurang dari 16 karakter. Buat dengan `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
- `NINEROUTER_API_KEY` wajib diisi bila opsi "Require API key" di 9Router aktif; kalau tidak, balasan `401 Missing API key`.
- Memakai endpoint lain? Bentuknya cukup kompatibel OpenAI. Contoh Ollama: `NINEROUTER_URL=http://localhost:11434/v1` dan `NINEROUTER_MODEL=<nama model Ollama>` *(belum diuji dengan IRIS)*.

**3. Taruh model avatar** di `assets/iris.vrm`. Buat sendiri dengan VRoid Studio atau pakai model yang lisensinya mengizinkan. Tanpa file ini karakter tidak tampil; buka DevTools dengan `Ctrl+Alt+D` (mode pengembangan) dan cek Console. Animasi idle `assets/animations/idle_loop.vrma` disarankan; tanpa itu Iris memakai gerakan prosedural bawaan.

**4. Jalankan** (dua terminal di folder proyek):

```powershell
# Terminal 1: server
.\.venv\Scripts\python.exe -u backend\server.py

# Terminal 2: overlay
npm start
```

**5. Cek.** Buka `http://127.0.0.1:8765/ping` (jawabannya `{"ok":true}`) atau `/health` untuk status tiap layanan. Avatar muncul melayang di desktop; ketik `Halo Iris`, lalu `/help`.

> [!WARNING]
> Jangan meng-commit file `.env`. Isinya kunci API dan token milikmu.

Kalau PowerShell menolak menjalankan `Activate.ps1` karena kebijakan eksekusi, jalankan dulu `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` di jendela yang sama, atau pakai `.\.venv\Scripts\python.exe` langsung tanpa aktivasi.

<a id="instalasi"></a>

### Mode penuh

Tambahkan sesuai kebutuhan; urutannya bebas dan tiap langkah bisa dilewati.

| Tambahan | Langkah |
|---|---|
| **Suara** | Jalankan VOICEVOX di port `50021` (peluncur melakukannya bila `vv-engine\run.exe` ada). Ubah dengan `VOICEVOX_URL` dan `VOICEVOX_SPEAKER` |
| **Mikrofon** | `pip install faster-whisper`; tekan `Ctrl+Alt+G`. Bahasa bawaan `id`, ganti dengan `/stt` |
| **Agen** | Pasang WSL2 dan Hermes Agent, aktifkan API server-nya, lalu isi `HERMES_URL`, `HERMES_API_KEY` (sama dengan `API_SERVER_KEY` di Hermes), dan `HERMES_WIN_HOME=/mnt/c/Users/<nama-user-windows>`. Coba dulu perintah aman: `/agen sebutkan isi folder Download` |
| **CCTV** | Letakkan `ffmpeg.exe` di folder overlay atau PATH; hitung kendaraan opsional lewat `node electron/cctv/cctv-alat.js siapkan` |
| **Bedah file** | Biarkan `rea_triage_split/` (berisi `rea_triage.py` dan `rea_parts/`) di folder proyek; `backend/server.py` membacanya dari sana |
| **Dokumen** | Pasang paket opsional di `requirements.txt` (Pillow wajib; sisanya sesuai fitur yang kamu pakai) |

`HERMES_WIN_HOME` penting karena Hermes berjalan di WSL, sehingga `~/Downloads` miliknya adalah folder Linux, bukan folder Download di Windows. Pengaman agen yang aktif: konfirmasi untuk tugas berbahaya, tombol batal, dan batas waktu `HERMES_TIMEOUT` (bawaan 900 detik).

### Menjalankan dengan peluncur

Cara paling mudah adalah lewat peluncur. `IrisLauncher.exe` menyalakan WSL, layanan pendukung, server, dan overlay sekaligus, dan memeriksa kesehatan tiap layanan. Bangun sendiri dengan `IrisLauncher-src\build.bat` (memakai `csc.exe` bawaan Windows, tanpa memasang apa pun), atau unduh dari tab Releases bila tersedia. Rinciannya di [docs/PELUNCUR.md](docs/PELUNCUR.md).

<details>
<summary>Catatan menjalankan manual</summary>
<br>

Karena `COMPANION_TOKEN` wajib, halaman `http://127.0.0.1:8765` di browser tidak bisa dipakai untuk chat (browser tidak dapat mengirim header token). Gunakan overlay Electron. Halaman tes `dev/test_client.html` hanya tersedia bila server sengaja dijalankan dengan `COMPANION_ALLOW_NO_TOKEN=1` dan token kosong; jangan dipakai untuk pemakaian sehari-hari.

Server dan overlay hanya membaca `.env` saat start. Setiap kali kamu mengubahnya, restart keduanya.

</details>

<a id="konfigurasi"></a>

## Konfigurasi

Semua pengaturan dibaca dari file `.env` (di folder proyek atau di folder user Windows; `~/.env` dibaca lebih dulu). Contoh lengkap ada di `.env.example`, dan semua variabel dirinci di [docs/KONFIGURASI.md](docs/KONFIGURASI.md). Nilai bawaan di bawah dibaca langsung dari `server.py`.

| Variabel | Bawaan | Fungsi |
|---|---|---|
| `COMPANION_TOKEN` | kosong | **Wajib**, minimal 16 karakter. Token WebSocket antara overlay dan server |
| `COMPANION_ALLOW_NO_TOKEN` | mati | `1` mengizinkan `/ws` tanpa token. Hanya untuk pengembangan dan tes |
| `COMPANION_HOST` / `COMPANION_PORT` | `127.0.0.1` / `8765` | Alamat server; server mencetak peringatan bila host bukan loopback |
| `COMPANION_USER_NAME` | `Rover` | Nama yang Iris pakai untuk memanggilmu |
| `NINEROUTER_URL` | `http://localhost:20128/v1` | Endpoint LLM kompatibel OpenAI |
| `NINEROUTER_API_KEY` | kosong | Wajib bila endpoint meminta kunci API |
| `NINEROUTER_MODEL` | `Iris` | Nama model atau combo di endpoint-mu; ganti sesuai yang ada di sana |
| `NINEROUTER_VISION_MODEL` | `NINEROUTER_MODEL` | Model yang membaca gambar (screenshot, terjemah layar) |
| `VOICEVOX_URL` / `VOICEVOX_SPEAKER` | `http://127.0.0.1:50021` / `2` | Mesin suara dan pilihan suara |
| `HERMES_URL` / `HERMES_API_KEY` | `http://127.0.0.1:8642/v1` / kosong | Agen komputer; kunci harus sama dengan `API_SERVER_KEY` di Hermes |
| `HERMES_WIN_HOME` | `/mnt/c/Users/<user>` | Home Windows sebagaimana terlihat dari WSL |
| `HERMES_TIMEOUT` | `900` | Batas tunggu satu tugas agen, dalam detik |
| `HERMES_SANDBOX` | `0` | `1` menolak tugas dengan path di luar sandbox |
| `AGENT_CONFIRM` | `1` | Minta konfirmasi sebelum tugas `/agen` yang berpotensi berbahaya |
| `AGENT_APPROVAL_AUTO` | `0` | `readonly` meloloskan otomatis perintah yang terbukti hanya membaca |
| `AGENT_APPROVAL_MAX_PENDING` | `3` | Kartu izin yang boleh menunggu bersamaan |
| `AGENT_CONFIRM_TASK_MAX` | `2000` | Tugas `/agen` yang lebih panjang ditolak, bukan dipotong |
| `IRIS_STT_MODEL` | `base` | Ukuran model Whisper (`small` lebih akurat, lebih berat) |
| `IRIS_STT_LANG` | `id` | Bahasa pengenalan suara; kosong berarti deteksi otomatis. Bisa diganti saat berjalan dengan `/stt` |
| `IRIS_STT_UNLOAD_MIN` | `10` | Model Whisper dilepas dari RAM setelah sekian menit tidak dipakai (`0` = tidak pernah) |
| `IRIS_HISTORY_DAYS` | `3` | Lama riwayat percakapan disimpan |
| `IRIS_MAX_WS` | `8` | Koneksi `/ws` bersamaan |
| `IRIS_HEALTH_SEC` | `45` | Jeda dorong status kesehatan ke overlay, minimal 15 detik |
| `IRIS_FIND_ROOTS` | kosong | Folder yang boleh dicari `/berkas`, dipisah `;` |
| `IRIS_OCR_MAX_IMAGES` | `20` | Gambar per perintah `/ocr` |
| `IRIS_NOTULEN_MAX_MIN` | `120` | Rekaman `/notulen` lebih panjang dari ini dipotong |
| `IRIS_TL_MAX_PIXELS` | `40000000` | Terjemah layar menolak gambar di atas batas ini |
| `IRIS_FFMPEG` | kosong | Jalur `ffmpeg.exe` untuk CCTV bila tidak ada di folder overlay atau PATH (juga bisa lewat `/cctv ffmpeg <jalur>`) |
| `IRIS_MUTE_KEY` | kosong | Pintasan pengganti untuk bisukan suara, mis. `Control+Alt+J` |
| `REA_ROOTS` | folder sandbox | Pembatas path untuk `/rea`; bila diisi, menang atas bawaan server |

Variabel lain (`IRIS_TL_*`, `IRIS_SUGGEST_*`, `IRIS_DOC_*`, `IRIS_MEDIA_*`, dan seterusnya) ada di [docs/KONFIGURASI.md](docs/KONFIGURASI.md).

<a id="performa-dan-ram"></a>

## Performa dan RAM

Pengukuran pengembang di satu laptop 16 GB (Desember 2026): overlay Electron sekitar 600 MB, heap JavaScript sekitar 90 MB, dan WSL2 (Hermes) antara 0,4 dan 1,3 GB. Sebagian besar pemakaian RAM ada di aplikasi lain. Angka ini dari satu mesin, jadi anggap sebagai gambaran, bukan jaminan.

| Yang bisa dilakukan | Cara |
|---|---|
| Batasi memori WSL | Atur `.wslconfig` di folder user Windows (contoh di bawah), lalu `wsl --shutdown` |
| Tidurkan VOICEVOX | `/vv tidur`; bangunkan dengan `/vv bangun`. `/vv pantau nyala` menawarkan menidurkannya sendiri saat RAM hampir penuh |
| Lepas model Whisper | Otomatis setelah `IRIS_STT_UNLOAD_MIN` menit tidak dipakai |
| Turunkan kualitas render | `/kualitas hemat` (atau `/gpu`) |
| Lihat pemakaian | `/sistem` untuk CPU dan RAM, `/chrome ram` untuk panel mini-browser |
| Diagnosis menyeluruh | `iris-doctor.ps1` memeriksa folder proyek, `.venv`, Electron, `.env`, port, WSL, Hermes, `.wslconfig`, disk, dan RAM |

```ini
[wsl2]
memory=4GB
networkingMode=mirrored
```

`networkingMode=mirrored` penting: tanpa itu WSL dalam mode NAT tidak menjangkau VOICEVOX dan layanan lain di `localhost` Windows, dan Iris melapor layanan "offline" padahal hidup. Kalau `.wslconfig` sudah berisi pengaturan lain, jangan ditimpa; tambahkan barisnya saja.

<a id="pemecahan-masalah"></a>

## Pemecahan masalah

Buka `http://127.0.0.1:8765/health` dulu untuk melihat layanan mana yang mati. Titik status di overlay juga menunjukkan layanan bermasalah.

| Gejala | Penyebab paling mungkin dan cara mengecek |
|---|---|
| Server langsung berhenti dengan `[FATAL]` | `COMPANION_TOKEN` kosong atau kurang dari 16 karakter. Buat token baru (lihat [Mode Lite](#mode-lite)), lalu restart |
| Overlay muncul tapi tidak membalas, log `/ws ditolak` | Token server dan overlay berbeda, atau server belum jalan. Samakan token, restart keduanya |
| `401 Missing API key` | Isi `NINEROUTER_API_KEY` di `.env`, lalu restart |
| Karakter tidak tampil atau kotak kosong | Pastikan `assets/iris.vrm` ada. Di mode pengembangan, `Ctrl+Alt+D` membuka DevTools; lihat tab Console |
| Iris membalas tapi tanpa suara | VOICEVOX belum jalan di port `50021` atau `VOICEVOX_URL` salah; log server menampilkan `VOICEVOX gagal` |
| Iris melapor VOICEVOX, 9Router, atau Hermes "offline" padahal hidup | WSL dalam mode NAT tidak menjangkau `localhost` Windows. Pakai `networkingMode=mirrored` (lihat [RAM](#performa-dan-ram)) |
| `/agen` membalas HTTP 503 atau tidak merespons | API server Hermes belum aktif, atau `HERMES_API_KEY` tidak sama dengan `API_SERVER_KEY`. Batas tunggu `HERMES_TIMEOUT` bawaan 900 detik |
| `/agen` menolak path atau salah folder | Hermes berjalan di WSL: isi `HERMES_WIN_HOME`. Path di luar sandbox ditolak bila `HERMES_SANDBOX=1` |
| Mikrofon tidak merekam | `pip install faster-whisper` dan izin mikrofon Windows untuk aplikasi desktop. Pesan "Pengenalan suara belum terpasang" berarti paketnya belum ada |
| Perintah dokumen gagal | Pesan galat menyebut paket yang kurang; pasang dari `requirements.txt`. Pada `externally-managed-environment`, pakai `.venv` |
| Pintasan tidak bereaksi | Aplikasi lain memakainya. `Ctrl+Alt+X` dan bisukan punya cadangan (lihat [Pintasan](#perintah)); terminal Electron mencetak pintasan yang berhasil terdaftar |
| `/cctv <kota>` kosong atau kamera tidak tampil | Portal daerah berubah atau mati. Jalankan `node electron/cctv/cctv-alat.js cek <kota>` dan baca `cek-cctv-hasil.txt`, atau `/cctv portal cek` |
| Jendela CCTV terbuka tapi hitam | `ffmpeg.exe` tidak ditemukan (taruh di folder overlay, PATH, atau `/cctv ffmpeg <jalur>`); untuk kamera sendiri pakai sub-stream |
| Tombol `O` (hitung kendaraan) tidak berfungsi | Jalankan `node electron/cctv/cctv-alat.js siapkan` (unduhan diperiksa SHA-256), lalu tutup dan buka lagi jendela CCTV |
| Titik kamera di peta berongga | Lokasinya perkiraan; tepatkan lewat tombol Atur lokasi atau `/cctv lokasi <nama> <lintang> <bujur>` |
| Iris lag atau RAM penuh | Lihat [Performa dan RAM](#performa-dan-ram) |
| `127.0.0.1:8765` hanya menampilkan "Server Iris aktif" | Normal bila token aktif. Chat lewat overlay Electron, bukan browser |

Tabel yang lebih lengkap ada di [docs/PEMECAHAN-MASALAH.md](docs/PEMECAHAN-MASALAH.md).

### Pertanyaan umum

<details>
<summary><b>Apakah saya wajib punya VOICEVOX, WSL2, dan Hermes?</b></summary>
<br>

Tidak. Yang wajib hanya Node.js, Python, sebuah endpoint LLM kompatibel OpenAI (bawaannya 9Router di `localhost:20128`), dan model VRM. Tanpa VOICEVOX, Iris menjawab lewat teks. WSL2 dan Hermes hanya dibutuhkan untuk `/agen`; perintah lain seperti `/terjemah`, `/ocr`, `/cctv`, `/catat`, dan `/todo` berjalan tanpa itu.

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
<summary><b>Apakah memori dan riwayat obrolan aman?</b></summary>
<br>

Memori dan riwayat menolak menyimpan isi yang mirip rahasia (kata sandi, token, `sk-...`, dan angka 13 sampai 19 digit seperti nomor kartu atau NIK), dan berkasnya dibuat dengan izin terbatas. Tetapi keduanya tersimpan polos di disk, jadi jangan taruh folder proyek di drive yang tersinkron ke cloud dan jangan bagikan log server sembarangan.

</details>

<details>
<summary><b>Ada yang tidak berjalan. Mulai dari mana?</b></summary>
<br>

Buka `/health`, cek tabel [Pemecahan masalah](#pemecahan-masalah), lalu lihat [Status pengujian](docs/STATUS.md): sebagian fitur masih bertanda eksperimental.

</details>

<a id="pengembangan"></a>

## Pengembangan

Bagian ini untuk yang ingin membaca, menjalankan tes, atau memperluas IRIS.

### Peta berkas

```
.
├── electron/                            # Electron: main.js, preload.js, ctx-main.js (jendela, tray, pintasan, IPC, widget HUD)
│   └── cctv/                            # CCTV: cctv-main.js, cctv-core.js, cctv-preload.js, cctv.html, cctv-alat.js
├── renderer/                            # index.html, app.js, ctx.js (markup + CSS, logika overlay, widget HUD)
├── backend/                             # Python: server.py (FastAPI + WebSocket), iris_docs.py, iris_translate_img.py,
│                                        #         iris_web.py (CLI mini-browser), iris_games.py (teka-teki)
├── rea_triage_split/                    # /rea: pemuat, rea_parts/ (49 bagian), build_single.py, tes
├── rea_plugins/, example_plugin.py      # plugin parser Asset Explorer
├── IrisLauncher-src/                    # peluncur (C# dan PowerShell)
├── tests/, test_*.py, test_*.js         # tes otomatis
└── docs/                                # 14 dokumen + docs/img (aset gambar)
```

Pohon lengkap dan daftar aset ada di [docs/STRUKTUR.md](docs/STRUKTUR.md).

### Menjalankan tes

Tes ada di repositori sebagai skrip mandiri, bukan satu perintah tunggal:

```powershell
# Python (tes meng-import server dan iris_web dari backend/)
$env:PYTHONPATH = "$PWD\backend"
python test_example_plugin.py                 # example_plugin.py dan pembuat sampel PCK
python test_rea_plugins.py                    # plugin RPA dan XP3 dengan host tiruan
python tests\test_iris_games_web.py           # cocok(), parse_teka(), pembersih iris_web.py, dst.

# Node (membaca app.js di folder yang sama)
node test_jadwal.js
node test_uji.js
node test_pagi.js
node tests\test_catat_todo.js

# Pemeriksaan sintaks cepat
python -m py_compile backend/server.py
node --check electron/main.js
node --check renderer/app.js
```

Hampir semua tes memakai stub dan model palsu, jadi tidak membutuhkan overlay atau layanan nyata. Konsekuensinya: tes yang lulus **bukan** bukti bahwa fitur jalan di overlay; untuk itu lihat kolom status di [Status pengujian](docs/STATUS.md). CI di `.github/workflows/` saat ini baru memeriksa sintaks Python.

### Menulis plugin parser (Asset Explorer)

`example_plugin.py` adalah kerangka plugin parser untuk `/rea` (format DEMO): `detect()` memeriksa header, `inspect()` mendaftar entri. Pakai helper `_aman()` untuk menyaring nama dari data paket (tolak `..`, path absolut, huruf drive, nama perangkat Windows) dan `_unik()` supaya dua entri tidak jatuh ke path yang sama; saklar `STRICT` menentukan paket rusak ditulis semua atau tidak sama sekali. Muat plugin lewat `REA_PLUGINS`. Dua plugin nyata sebagai contoh: `rea_plugins/rpa_renpy.py` (Ren'Py RPA 2.0 / 3.0) dan `rea_plugins/xp3_kirikiri.py` (KiriKiri XP3, tanpa dekripsi). `rea_samples.py` membuat arsip sintetis untuk tesnya. Format baru baru diberi label *Supported* setelah lulus fixture dan tes regresi; kunci enkripsi hanya dari pengguna yang berhak, tanpa bypass DRM.

### Aset yang kamu sediakan sendiri

Model, animasi, dan suara tidak disertakan karena ukuran dan lisensi. Klip gerak sederhana bisa dibuat dengan `python scripts\buat_klip_vrma.py` (menulis `.vrma` dan `clips.json` ke `assets/animations/`; skrip ini dapat menimpa `clips.json`, jadi cadangkan dulu bila sudah menyetel tag sendiri). Pastikan kamu punya hak pakai atas semua aset.

<a id="arah-pengembangan"></a>

## Arah pengembangan

Prinsip utamanya: **perkuat fondasi yang sudah ada sebelum menambah banyak fitur atau melakukan migrasi teknologi besar.** Lebih baik sedikit fitur yang stabil, aman, dan benar-benar berguna daripada banyak fitur yang belum selesai diuji.

> [!NOTE]
> Bagian ini adalah arah teknis awal, bukan janji jadwal dan bukan hasil audit menyeluruh. Kolom "Kondisi saat ini" dibaca dari dokumentasi dan kode, bukan dari pengujian; untuk status uji, lihat [Status pengujian](docs/STATUS.md).

### Stabilitas dan keamanan (prioritas tertinggi)

| Usulan | Kondisi saat ini | Langkah berikutnya |
|---|---|---|
| Health check layanan | Ada: `/ping`, `/health` (di-cache 3 detik), titik status di overlay | Pertahankan; tambahkan ke tes integrasi |
| Timeout dan retry terbatas | Sebagian: `HERMES_TIMEOUT`, sambung ulang WebSocket bertahap (2, 4, 8, maksimal 15 detik) | Samakan kebijakan timeout dan retry di semua klien HTTP |
| Logging terstruktur | Sebagian: log berawalan `[INFO]` / `[WARN]` / `[FATAL]`, tetapi lewat `print` | Pindah ke modul logging dengan tingkat dan berkas log |
| Rahasia di luar kode | Ada: token wajib, `.env` di `.gitignore`, berkas riwayat berizin terbatas, saring rahasia di memori | Pertahankan |
| Izin dan konfirmasi tindakan berisiko | Ada: konfirmasi `/agen`, kartu izin dua klik, sandbox tanpa jaringan, izin otomatis baca-saja (opt-in) | Tutup celah yang tercatat (mis. `rm` berkutip); uji dengan sampel injeksi di PC |
| Backup dan pemulihan | Sebagian: `/cadangan` dan `/pulihkan` | Uji pemulihan ujung ke ujung; dokumentasikan prosedurnya |

### Pengujian dan pemeliharaan

| Usulan | Kondisi saat ini | Langkah berikutnya |
|---|---|---|
| Unit dan regression test | Sebagian: banyak tes mandiri (Python dan Node) di repositori | Jalankan di CI, bukan hanya cek sintaks |
| Integration test Electron, backend, dan agen | Belum ada | Mulai dari jalur `/ws` dengan Hermes palsu |
| Label stabil / eksperimental | Ada: [Status pengujian](docs/STATUS.md) | Kurangi daftar "Belum diuji" lewat uji di PC |
| Format kode dan analisis statis | Belum ada | Tambahkan linter ke CI |
| Dokumentasi menjalankan, menguji, membangun | Sebagian: bagian [Pengembangan](#pengembangan) di atas | Tambah panduan build overlay dan peluncur |

### Fitur baru

| Fitur | Kondisi saat ini | Catatan |
|---|---|---|
| Smart Task Manager | Sebagian: `/todo`, `/jadwal`, pembatalan tugas agen | Satukan status, progres, dan riwayat tugas dalam satu tampilan |
| Smart Memory 2.0 | Dasar ada: memori dengan saringan rahasia | Kategori (proyek, preferensi, catatan), persetujuan sebelum simpan, dan tampilan untuk melihat, mengoreksi, menghapus |
| Document Assistant | Ada, belum diuji di overlay: `/rangkum`, `/notulen`, `/berkas` | Sebut sumber file dan halaman; tidak kirim dokumen keluar tanpa persetujuan |
| File Search | Ada, belum diuji: `/berkas` terbatas pada `IRIS_FIND_ROOTS` | Tetap hanya di folder yang diizinkan |
| System Monitor | Ada, belum diuji: `/sistem`, peringatan RAM | Tambah disk dan status layanan |
| Coding Assistant | Belum ada | Usulan dalam bentuk diff; jalankan tes hanya setelah disetujui |
| Personal Knowledge Base | Belum ada | Pencarian semantik dengan rujukan sumber dan kontrol hapus indeks |
| Context-aware Assistance | Sebagian: widget HUD membaca program depan dan lagu | Harus opsional, transparan, dengan indikator aktif |

### Strategi Rust

Rust layak dicoba, tetapi bukan alasan menulis ulang IRIS. Gunakan hanya bila benchmark menunjukkan peningkatan berarti pada kecepatan, memori, keandalan, atau kemudahan pemeliharaan; jika tidak, pertahankan Python. Kandidat yang masuk akal adalah bagian `/rea` yang berat di CPU (pemindai dan disassembler), tetapi bottleneck-nya belum diukur. Mulai dari satu modul kecil dan terisolasi (PyO3/Maturin untuk dipanggil dari Python, atau proses terpisah bila isolasi lebih penting), tetapkan format masukan dan keluaran, lalu bandingkan dengan implementasi Python memakai benchmark yang sama.

### Siap rilis bila

| Kriteria | Kondisi |
|---|---|
| Fitur utama punya tes yang relevan | Sebagian |
| Tidak ada bug kritis yang diketahui dan belum ditangani | Belum bisa dipastikan |
| Kegagalan layanan punya pesan dan jalur pemulihan | Sebagian: ada di tabel pemecahan masalah |
| Pengguna mengontrol izin agen dan akses file | Ada |
| API key dan data pribadi ditangani aman | Ada, dengan batas yang dicatat |
| Backup dan pemulihan sudah diuji | Belum |
| Pemakaian CPU dan RAM diukur pada pemakaian normal | Sebagian: satu pengukuran di satu laptop |
| Instalasi, pembaruan, dan penghapusan terdokumentasi | Sebagian |
| Fitur eksperimental diberi label jelas | Ada |

Rencana fitur yang sudah tercatat (kana lanjutan, perluasan `/rea`, SVE tahap 3, RE Lab untuk ELF x86-64, dan lainnya) ada di bagian Rencana [Status pengujian](docs/STATUS.md#rencana).

<a id="status"></a>
<h2><img src="docs/img/sec/status.svg" width="100%" alt="Status proyek"></h2>

<p align="center"><img src="docs/img/timeline.svg" width="100%" alt="Linimasa proyek IRIS"></p>

**Ringkasan pengujian** (dihitung dari tabel di [docs/STATUS.md](docs/STATUS.md), 16 Desember 2026, belum dihitung ulang):

| Status | Jumlah area | Arti |
|---|--:|---|
| **Lulus** | 12 | Dicoba dan berfungsi di PC pengembang |
| **Sebagian** | 12 | Ada bukti, tetapi ada bagian yang belum terbukti |
| **Belum diuji** | 38 | Ditulis dan lolos pemeriksaan sintaks atau uji sandbox, belum dicoba di overlay |
| **Terbuka** | 1 | Masalah yang diketahui, penyebab belum dipastikan (tugas `/agen` ringan terasa lambat) |

Anggap area bertanda *Belum diuji* sebagai eksperimental. Area yang sudah lulus di PC antara lain jembatan Hermes dan konfirmasi `/agen`, token `/ws`, ganti baju dan tema, peluncur, VOICEVOX di GPU, dan sambung ulang WebSocket.

<details>
<summary><b>Rincian status</b></summary>
<br>

| | |
|---|---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | v1.4.0 (peluncur `IrisLauncher.exe`; sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 18 Desember 2026 |

</details>

<a id="dokumentasi"></a>
<h2><img src="docs/img/sec/dokumentasi.svg" width="100%" alt="Dokumentasi"></h2>

README ini merangkum; detailnya ada di folder [`docs/`](docs/):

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
| **14** | [CCTV God Eye](docs/CCTV.md) | Perintah, tombol, peta dan penanda, rekam gerakan, deteksi kendaraan, privasi |

<a id="lisensi"></a>
<h2><img src="docs/img/sec/lisensi.svg" width="100%" alt="Lisensi"></h2>

Repositori ini dapat dilihat publik, tetapi hak cipta dilindungi (All rights reserved): kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi masing-masing pembuatnya.

<p align="center">
  <sub><code>IRIS // v1.4.0</code> &nbsp;·&nbsp; by: KangJiho</sub>
</p>
