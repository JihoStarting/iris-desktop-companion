<p align="center">
  <img src="docs/img/banner.svg" alt="IRIS, teman AI di desktop Windows" width="100%">
</p>

<h3 align="center">Asisten AI yang punya wujud: avatar 3D atau 2D di desktop, suara hidup, dan tangan yang bisa bekerja di komputermu, dengan pagar berlapis.</h3>

<p align="center">
  <img alt="Versi" src="https://img.shields.io/badge/versi-v1.4.2-8B7CFF?style=for-the-badge&labelColor=0E1022">
  <img alt="Platform" src="https://img.shields.io/badge/Windows%20%2B%20WSL2-3DD6C6?style=for-the-badge&labelColor=0E1022">
  <img alt="Pengujian" src="https://img.shields.io/badge/pengujian-sebagian-E0A458?style=for-the-badge&labelColor=0E1022">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-all%20rights%20reserved-555B7A?style=for-the-badge&labelColor=0E1022">
</p>

<p align="center">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-overlay-8B7CFF?style=flat-square&logo=electron&logoColor=white&labelColor=0E1022">
  <img alt="Python" src="https://img.shields.io/badge/Python-FastAPI-3DD6C6?style=flat-square&logo=python&logoColor=white&labelColor=0E1022">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-opsional%20(PyO3)-E0A458?style=flat-square&logo=rust&logoColor=white&labelColor=0E1022">
  <img alt="Avatar" src="https://img.shields.io/badge/avatar-VRM%203D%20%2B%20Live2D%202D-8B7CFF?style=flat-square&labelColor=0E1022">
  <img alt="Suara" src="https://img.shields.io/badge/suara-VOICEVOX-3DD6C6?style=flat-square&labelColor=0E1022">
</p>

<p align="center">
  <a href="https://github.com/JihoStarting/iris-desktop-companion/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/JihoStarting/iris-desktop-companion/ci.yml?branch=main&style=flat-square&label=CI&labelColor=0E1022"></a>
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-22.12%2B-8B7CFF?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0E1022">
  <img alt="Python" src="https://img.shields.io/badge/Python-3.11%2B-3DD6C6?style=flat-square&logo=python&logoColor=white&labelColor=0E1022">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-45-8B7CFF?style=flat-square&logo=electron&logoColor=white&labelColor=0E1022">
  <img alt="three.js" src="https://img.shields.io/badge/three.js-0.187-E0A458?style=flat-square&logo=threedotjs&logoColor=white&labelColor=0E1022">
  <img alt="Audit dependensi" src="https://img.shields.io/badge/audit%20npm%20%2B%20pip-bersih%20(19%20Des%202026)-3DD6C6?style=flat-square&labelColor=0E1022">
</p>

<p align="center">
  <a href="#mulai-cepat"><b>Mulai cepat</b></a> &nbsp;·&nbsp;
  <a href="#fitur"><b>Fitur</b></a> &nbsp;·&nbsp;
  <a href="#cctv"><b>CCTV</b></a> &nbsp;·&nbsp;
  <a href="#karakter-2d"><b>2D / Live2D</b></a> &nbsp;·&nbsp;
  <a href="#perintah"><b>Perintah</b></a> &nbsp;·&nbsp;
  <a href="#arsitektur"><b>Arsitektur</b></a> &nbsp;·&nbsp;
  <a href="#keamanan"><b>Keamanan</b></a> &nbsp;·&nbsp;
  <a href="#konfigurasi"><b>Konfigurasi</b></a> &nbsp;·&nbsp;
  <a href="#pemecahan-masalah"><b>Masalah?</b></a> &nbsp;·&nbsp;
  <a href="#pengembangan"><b>Pengembangan</b></a> &nbsp;·&nbsp;
  <a href="#status"><b>Status</b></a> &nbsp;·&nbsp;
  <a href="#dokumentasi"><b>Dokumen</b></a>
</p>

<img src="docs/img/divider.svg" width="100%" alt="">

<p align="center">
  <img src="docs/img/stats.svg" alt="Ringkasan angka proyek IRIS: klip gerak, akun mini-browser, jaringan di sandbox agen" width="100%">
</p>

<!--
  Cuplikan layar atau GIF pendek (Iris menyapa, terjemah layar, kartu izin agen)
  sebaiknya dipasang di sini. Simpan di docs/img/, lalu:
  <p align="center"><img src="docs/img/demo.gif" alt="Demo IRIS" width="720"></p>
-->

<details>
<summary><b>Daftar isi lengkap</b></summary>
<br>

| Bagian | Isi |
|---|---|
| [Sekilas](#sekilas) · [Prinsip](#tentang) | Gambaran, jalur cepat, prinsip rancangan |
| [Fitur](#fitur) · [Butuh apa](#fitur-apa-butuh-apa) | Kartu fitur dan matriks kebutuhan |
| [Karakter 2D dan Live2D](#karakter-2d) | Mode 2D, lokasi model, impor |
| [CCTV God Eye](#cctv) | Dinding, peta, rekam gerakan, pintasan |
| [Cara kerja agen](#demo) | Alur `/agen` dan tombol Stop |
| [Alat unggulan](#alat-unggulan) | Terjemah layar dan bedah file `/rea` langkah demi langkah |
| [Perintah](#perintah) | Perintah, contoh, `/konversi`, pintasan |
| [Arsitektur](#arsitektur) | Diagram, layanan, peta kode, antarmuka |
| [Keamanan](#keamanan) · [Aliran data](#aliran-data) · [Model ancaman](#model-ancaman) | Lima lapis, data pergi ke mana, ancaman dan batasnya |
| [Mulai cepat](#mulai-cepat) · [Cek pasca-instal](#cek-pasca-instal) | Lite vs penuh, Rust, peluncur, daftar periksa |
| [Konfigurasi](#konfigurasi) · [Resep `.env`](#resep-env) | Variabel dan resep per skenario |
| [Performa dan RAM](#performa-dan-ram) | Ukuran, `.wslconfig`, penghematan |
| [Pemakaian LLM](#pemakaian-llm) · [Data dan cadangan](#data-dan-cadangan) | `/statistik llm`, model cadangan, `storage/` |
| [Pemecahan masalah](#pemecahan-masalah) · [Melapor masalah](#melapor-masalah) | Gejala umum dan bahan laporan |
| [Pengembangan](#pengembangan) · [Protokol](#protokol) · [Arah](#arah-pengembangan) · [Rust](#strategi-rust) | Tes, audit, protokol `/ws`, rencana, benchmark |
| [Status](#status) · [Dokumentasi](#dokumentasi) · [Glosarium](#glosarium) | Pengujian, 15 dokumen, istilah |

</details>

## Sorotan terbaru

<p align="center"><a href="docs/CHANGELOG.md"><img src="docs/img/sorotan.svg" width="100%" alt="Sorotan terbaru: pilih suara Iris, karakter 3D / 2D / Live2D, dan perintah bahasa biasa"></a></p>

<sub>Karakter 2D dan Live2D belum diuji di overlay.</sub>

<details>
<summary><b>Rincian pembaruan Desember 2026</b></summary>

#### Karakter dan suara

- **Pilih suara Iris (v265)**: tiga suara pilihan, yaitu Shikoku Metan, Kasukabe Tsumugi, dan Meimei Himari. `/suara` menampilkan daftarnya, `/suara <nomor atau nama>` menggantinya, `/suara acak` memilih yang lain, `/suara reset` kembali ke `.env`. Bisa juga dari Pengaturan. Daftarnya diubah di `VOICE_LIST` (`renderer/app.js`).
- **Karakter 2D dan Live2D (v259 sampai v264)** *(belum diuji di overlay)*: `/2d` dan `/3d`, model Live2D Cubism 3/4, serta impor dan hapus model dari Pengaturan. Lihat [Karakter 2D, Live2D, dan impor model](#karakter-2d).

#### Overlay dan perintah

- **Perbaikan overlay (25 Desember)**: widget yang saling bertabrakan, berkedip, lalu hilang saat aplikasi dibuka dan saat beralih ke bar input.
- **Lirik di kartu Lagu (v247 sampai v249b):** lirik berwaktu dari LRCLIB dengan sorotan baris, geseran per lagu, lirik di chip (opsional), pencarian manual dan versi lain, romaji / terjemah Indonesia (opt-in lewat 9Router lokal), serta penanganan video kompilasi YouTube. Perintah `/lagu` kini punya 40 lebih bentuk, lihat [Perintah `/lagu` lengkap](docs/PERINTAH.md#perintah-lagu-lengkap-v249).
- **Ketik biasa jadi perintah (v245, v246):** kalimat tanpa `/` dipetakan ke perintah yang sama; kalimat bebas dipahami model lewat `/niat`.
- **Tampilan dan tes (v258):** kartu Lagu, Sistem, dan lainnya dibuat tidak terpotong tepi layar *(belum diuji)*; ditambah tes keamanan `main.js` dan panduan [Tes dan CI](docs/TESTING.md).

#### Keamanan

- **Pengerasan keamanan (v249c):** path UNC ditolak (cegah bocor hash NTLM; `IRIS_ALLOW_UNC=1` membukanya), pemeriksa kode izin otomatis menolak operasi berukuran raksasa, berkas `/transkrip` yang menyamar sebagai media ditolak, dan LibreOffice yang menggantung dimatikan beserta anak prosesnya.

#### Di balik layar

- **`iris_rs` diperluas** dengan entropi, API-hash, spamsum, dekoder aset, dan Zstd; syarat Rust naik ke 1.87.
- **Kode tertata ulang** di `backend/`, `electron/`, dan `renderer/`; data dan log runtime pindah ke `storage/data/` dan `storage/logs/`.
- **`/statistik llm`**, **model cadangan** opsional (`NINEROUTER_FALLBACK_MODEL`), dan **`/tekateki harian`** (v240).
- **CCTV God Eye** didokumentasikan penuh (peta, dinding, rekam gerakan, kiosk), dan **`iris_rs/`** (akselerator Rust opsional untuk pemindai string `/rea`).
- **README diperluas:** bagian [Alat unggulan](#alat-unggulan) (alur `/rea` dan terjemah layar), [Aliran data](#aliran-data), [Model ancaman](#model-ancaman), [Cek pasca-instal](#cek-pasca-instal), pohon diagnosis masalah, dan [referensi cepat protokol](#protokol).

Selengkapnya di [Changelog](docs/CHANGELOG.md) dan [docs/CCTV.md](docs/CCTV.md).

</details>

---

## Sekilas

<p align="center">
  <img src="docs/img/sekilas/anatomi.svg" width="100%" alt="Wajah: overlay Electron. Otak: server FastAPI. Tangan: Hermes Agent di sandbox.">
</p>

<p align="center">
<a href="#mulai-cepat"><img src="docs/img/sekilas/mulai.svg" width="24%" alt="Mulai cepat: Lite, sekitar 5 menit"></a>
<a href="#karakter-2d"><img src="docs/img/sekilas/karakter.svg" width="24%" alt="Karakter: 3D, 2D, dan Live2D"></a>
<a href="#cctv"><img src="docs/img/sekilas/cctv.svg" width="24%" alt="God Eye: CCTV, peta, rekaman"></a>
<a href="#keamanan"><img src="docs/img/sekilas/keamanan.svg" width="24%" alt="Keamanan: Lima lapis pengaman"></a>
</p>

Sekitar 37.800 baris di 16 berkas inti. Kesehatan layanan bisa dicek lewat `/health`, RAM lewat `/sistem`, pemakaian model lewat `/statistik llm`. Tiap area diberi label Lulus, Sebagian, atau Belum diuji di [Status](#status).

<details>
<summary><b>Cari bagian menurut kebutuhanmu</b></summary>
<br>

| Kamu ingin... | Mulai dari |
|---|---|
| Mencoba secepat mungkin (chat dan avatar saja) | [Mode Lite, sekitar 5 menit](#mode-lite) |
| Pasang lengkap: suara, agen, CCTV | [Mode penuh](#instalasi) lalu [Fitur apa butuh apa](#fitur-apa-butuh-apa) |
| Memantau lalu lintas atau kamera sendiri | [CCTV God Eye](#cctv) |
| Tahu apa yang boleh dan tidak boleh dilakukan agen | [Keamanan](#keamanan) |
| Tahu data apa keluar dari PC dan ke mana | [Aliran data](#aliran-data) |
| Membedah file mencurigakan atau menerjemahkan layar | [Alat unggulan](#alat-unggulan) |
| Menyambung klien sendiri ke server | [Protokol `/ws`](#protokol) |
| Menyetel `.env`, port, atau memori | [Konfigurasi](#konfigurasi) dan [RAM](#performa-dan-ram) |
| Memantau pemakaian model dan biaya | [Pemakaian LLM dan model cadangan](#pemakaian-llm) |
| Mengamankan data dan cadangan | [Data, log, dan cadangan](#data-dan-cadangan) |
| Ada yang error | [Pemecahan masalah](#pemecahan-masalah) |
| Membaca atau mengembangkan kodenya | [Pengembangan](#pengembangan) |

</details>

> [!NOTE]
> Proyek pribadi yang terus berkembang. Sebagian fitur sudah terbukti di PC pengembang, sebagian baru ditulis dan ditandai *(eksperimental)*. Daftarnya ada di [Status pengujian](docs/STATUS.md).

<a id="tentang"></a>

## Prinsip rancangan

Iris tetap hidup dengan chat dan avatar saja. Suara, agen, mikrofon, OCR, dan CCTV boleh tidak terpasang tanpa membuat server berhenti.

Pengamannya bertumpuk (token, sandbox, kartu izin, dan fitur privasi yang mati sejak awal) karena satu lapis bisa bocor. Server hanya mendengar di `127.0.0.1`, tetapi teks dan gambar tetap mengikuti endpoint LLM yang kamu pilih. Yang dicatat hanya angka, bukan isi percakapan, dan fitur yang belum dicoba di PC diberi label eksperimental.

<img src="docs/img/divider.svg" width="100%" alt="">

<a id="fitur"></a>

## Fitur

<p align="center"><a href="docs/FITUR.md"><img src="docs/img/fitur.svg" width="100%" alt="Kartu dua belas fitur IRIS"></a></p>

<details>
<summary><b>Versi teks daftar fitur</b></summary>
<br>

| Kelompok | Fitur | Isinya |
|---|---|---|
| **Teman** | Karakter | 3D (VRM) atau 2D (Live2D / sprite), impor model, ekspresi, mood antarhari, ganti baju, tema musiman, Iris Aura, sekitar 20 klip gerak |
| | Suara | VOICEVOX dengan nada mengikuti emosi, lip-sync, GPU (DirectML), mikrofon |
| **Alat** | Agen | `/agen` di sandbox Docker tanpa jaringan; tindakan berisiko menunggu kartu izin |
| | Bedah file | `/rea` untuk exe, dll, apk, jar, firmware tanpa menjalankannya; arsip RPA dan XP3 lewat plugin *(eksperimental)* |
| | Terjemah layar | OCR Jepang / Inggris digambar di atas teks asli; mode pantau dan subtitle live |
| | Dokumen | Foto ke PDF / Word, alat PDF, ubah format, notulen, surat resmi, cari file lokal |
| | CCTV | Kamera IP dan CCTV publik daerah: dinding, peta God Eye, rekam saat gerak, hitung kendaraan, kiosk |
| | Mini-browser | Sepuluh akun terpisah dan jembatan baca-saja untuk Hermes |
| **Keseharian** | Widget HUD | Jam, cuaca (per jam, UV, matahari), agenda, tugas, timer, lagu, aplikasi, status layanan, penyimpanan, jaringan |
| | Catatan dan fokus | `/catat`, `/todo`, Pomodoro, statistik, cadangan lokal |
| | Belajar Jepang | Mode belajar, kuis kana, kartu dari terjemahan, teka-teki dengan tantangan harian |
| | Pemakaian LLM | `/statistik llm`: panggilan, galat, karakter, dan gambar per fitur; model cadangan opsional |
| | Palet dan peluncur | `Ctrl+K` untuk semua perintah; `IrisLauncher.exe` satu klik |

</details>

Daftar lengkapnya ada di [docs/FITUR.md](docs/FITUR.md).

<a id="fitur-apa-butuh-apa"></a>

### Fitur apa butuh apa

Hanya chat dan karakter yang wajib. Sisanya gagal sendiri-sendiri, dengan pesan yang menyebut apa yang kurang.

<details>
<summary><b>Kebutuhan tiap fitur</b></summary>
<br>

| Fitur | Yang dibutuhkan | Kalau tidak ada |
|---|---|---|
| **Chat dan karakter** | Endpoint LLM kompatibel OpenAI (`NINEROUTER_URL`) dan `assets/models/iris.vrm` | Tidak jalan: kebutuhan minimum |
| Model cadangan | Opsional: `NINEROUTER_FALLBACK_MODEL` (dan `NINEROUTER_VISION_FALLBACK_MODEL` untuk pesan bergambar) | Tidak ada cadangan; galat model utama langsung dilaporkan |
| Suara | VOICEVOX di `127.0.0.1:50021` | Teks tetap muncul, tanpa suara |
| `/agen` | WSL2, Hermes Agent, Docker | `/agen` melapor Hermes tidak aktif; perintah lain tetap jalan |
| Mikrofon | `faster-whisper` dan mikrofon | Pesan "Pengenalan suara belum terpasang" |
| Dokumen dan `/konversi` | Pillow wajib; opsional `pypdf`, `python-docx`, `openpyxl`, `reportlab`, `pypdfium2`, OpenCV, Tesseract | Galat yang menyebut paket yang kurang |
| Terjemah layar dan `/ocr` | Pillow, OCR (`winocr` atau Tesseract), model yang bisa membaca gambar (`NINEROUTER_VISION_MODEL`) | Terjemahan tidak muncul; cek `/health` |
| CCTV | `ffmpeg`; opsional model YOLOX lewat `node electron/cctv/cctv-alat.js siapkan` | Jendela CCTV tidak membuka siaran; hitung kendaraan mati |
| `/rea` | Pustaka standar Python; folder `rea_triage_split/` harus ada | `/rea` tidak tersedia |
| `/rea` lebih cepat | Opsional: modul Rust `iris_rs` yang kamu kompilasi sendiri | Otomatis memakai kode Python, hasil sama, lebih lambat pada berkas besar |
| Mini-browser (`/chrome`) | Bawaan Electron | Bukan masalah |

</details>

<img src="docs/img/divider.svg" width="100%" alt="">

<a id="cctv"></a>

## CCTV God Eye

Kamera IP sendiri atau CCTV lalu lintas resmi daerah di jendela terpisah. Buka dengan `/cctv` atau `Ctrl+Alt+X`. Tanpa server, port, atau kunci API tambahan.

```mermaid
flowchart LR
  K["Kamera IP / RTSP<br>atau portal CCTV publik"] --> F["ffmpeg"]
  F -->|bingkai JPEG| M["cctv-main.js"]
  M --> W["Jendela CCTV<br>(sandbox, cctv-preload.js)"]
  M -->|hitung kendaraan| D["Model lokal YOLOX<br>folder models/"]
  M -->|gerakan terdeteksi| G["Klip MP4 dan foto"]
  M -->|tile peta| T["Penyedia tile peta"]
  W -.->|hanya bila tombol AI nyala| R["9Router<br>jenis, merek, warna"]
```

| `/cctv jogja` | `/cctv wall` | `/cctv peta` | `/cctv isi` |
|:-:|:-:|:-:|:-:|
| Kamera satu kota | 12 kamera per halaman | Kamera sebagai titik di peta | Ambil dari portal resmi, yang mati dibuang |

| Kelompok | Kemampuan |
|---|---|
| **Navigasi** | Panel wilayah, dinding 12 petak, peta God Eye, favorit (maksimal 12), campuran semua kota, preset dinding |
| **Peta** | Lima gaya (gelap, jalan, satelit, satelit berlabel, topo), penanda berwarna, cincin radius, ukur jarak, peta panas per jam, mode hemat |
| **Analisis** | Hitung kendaraan lokal dengan YOLOX, statistik arus per menit, kesehatan per kamera, pengenalan jenis/merek/warna lewat 9Router (hanya bila dinyalakan) |
| **Perekaman** | Deteksi gerakan, foto otomatis, rekam klip MP4, linimasa klip, unduh 5 menit terakhir, notifikasi |
| **Tampilan** | Mode malam (bisa otomatis), hitam-putih, putar otomatis, mode kiosk, HUD radar |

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
| `,` `.` | Halaman dinding sebelumnya / berikutnya | `I` `C` `X` `D` | Di peta: favorit / cincin / tandai / daftar |

</details>

> [!NOTE]
> Alamat kamera disimpan terenkripsi bila enkripsi Windows tersedia. Portal publik tidak boleh mengalihkan ke alamat LAN, dan jendela CCTV berjalan di sandbox dengan jembatan IPC sempit. Pakai hanya untuk kamera milikmu atau siaran yang memang publik. Detail di [docs/CCTV.md](docs/CCTV.md).

<a id="demo"></a>

## Cara kerja agen

<p align="center"><img src="docs/img/demo.svg" width="100%" alt="Ilustrasi alur /agen: kartu izin muncul, pengguna menolak, file tetap utuh"></p>

<details>
<summary><b>Urutan lengkap satu tugas <code>/agen</code></b></summary>
<br>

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

</details>

> [!NOTE]
> **Tombol Stop benar-benar menghentikan agen.** Uji `scripts/cek-cancel-hermes.py` membuktikan bahwa memutus koneksi saja tidak menghentikan Hermes (berkas dummy terus bertambah), jadi `server.py` memanggil endpoint `POST /runs/{id}/stop` milik Hermes. Skrip `scripts/cek-stop-hermes.py` mengukur kedua jalur itu; jalankan hanya saat tidak ada tugas Hermes lain.

<a id="alat-unggulan"></a>

## Alat unggulan

Dua fitur yang paling banyak bagian geraknya. Keduanya jalan tanpa agen Hermes untuk bagian lokalnya.

### Terjemah layar

`Ctrl+Alt+T` (atau `/terjemah`): seret kotak di atas area layar, hasilnya tampil menempel di atas teks aslinya. `Ctrl+Alt+Y` mengulang di area terakhir.

```mermaid
flowchart LR
  A["Seret area layar"] --> B["Area kecil diperbesar<br>otomatis sebelum OCR"]
  B --> C["OCR lokal<br>winocr, cadangan Tesseract"]
  C --> D["Baris dikelompokkan jadi blok<br>sampah OCR disaring"]
  D --> E{"Blok ada<br>di cache?"}
  E -->|ya| G
  E -->|tidak| F["Terjemah per blok lewat LLM (teks)<br>blok terlewat diminta ulang, maks 2 putaran"]
  F --> G["Teks asli ditutup warna latar<br>teks Indonesia digambar di kotak yang sama (Pillow)"]
  G --> H["Jendela tempel di atas area asli<br>menutup sendiri setelah 3 menit"]
```

| Pengaturan | Fungsi |
|---|---|
| `IRIS_TL_OCR` (`auto`, `winocr`, `tesseract`) | Pilihan mesin OCR; `auto` mencoba winocr dulu |
| `IRIS_TL_PAR`, `IRIS_TL_TIMEOUT`, `IRIS_TL_BUDGET` | Permintaan model serentak, batas satu permintaan, batas total putaran ulang |
| `IRIS_TL_CACHE` | Blok yang sama tidak dikirim ulang ke model (bawaan 1000 blok, di memori) |
| `IRIS_TL_MAX_BLOCKS`, `IRIS_TL_MAX_PIXELS` | Batas halaman padat dan ukuran gambar |
| `data/glosarium.txt` | Glosarium `istilah asal = terjemahan`, satu pasangan per baris |

Bahasa sumber: pil **Auto / Jepang / Inggris**; tujuannya selalu Indonesia. Batasnya: game fullscreen eksklusif tidak bisa difoto, teks putih di atas gradasi dan huruf sangat kecil masih bisa terlewat. Rincian di [docs/PANDUAN.md](docs/PANDUAN.md) dan statusnya di [Status](#status).

### Bedah file `/rea`

Triase **statis**: file tidak pernah dijalankan, dan isinya diperlakukan sebagai data, bukan perintah.

```mermaid
flowchart LR
  U["/rea path"] --> M{"Mode"}
  M -->|"cepat"| T["Triase lokal Python<br>rea_triage.py, tanpa Hermes"]
  M -->|"standar / dalam"| T2["Triase lokal"]
  T2 --> H["Hermes menerima fakta terukur<br>teks sampel dibungkus penanda tidak tepercaya"]
  H --> R["Tafsiran agen<br>klaim berlabel TERBUKTI atau DUGAAN"]
  T --> K["Kartu hasil<br>+ laporan rea-reports/*.md"]
  R --> K
```

| Mode | Perintah | Bedanya |
|---|---|---|
| Cepat | `/rea cepat <path>` | Hanya triase lokal, hasil dalam hitungan detik; file dibaca hanya-baca, tanpa disalin |
| Standar | `/rea <path> [fokus]` | Hermes dibekali fakta dari triase dan diminta tidak menghitung ulang |
| Dalam | `/rea dalam <path> [fokus]` | Standar, ditambah permintaan disassembly fungsi penting dan dekode string |
| Lanjutan | `/rea xref`, `/rea disasm` | Xref API / string dan disassembly; PE x86 / x64, tanpa Hermes |

`rea_triage.py` hanya pemuat: ia merakit 49 bagian di `rea_triage_split/rea_parts/` saat start, dan `build_single.py` menggabungkannya jadi satu berkas bila perlu.

<details>
<summary><b>Peta 49 bagian modul <code>/rea</code></b></summary>
<br>

| Kelompok | Bagian | Cakupan (dari nama modul) |
|---|--:|---|
| **Format berkas** | 9 | PE, ELF / ZIP, Mach-O, Authenticode, metadata dan IL .NET, DEX, dekoder Android |
| **Indikator dan pemburuan** | 9 | String, CTPH, perburuan XOR, kemasan Go, konfigurasi malware, capa / UPX, dekoder string, deobfuscasi skrip, ikon / YARA |
| **RE Lab dan disassembler** | 13 | Fungsi, CFG, dan emulator x86 / A64 / A32 / Thumb; disassembler A32, Thumb, A64, plus ekstensi NEON dan SVE |
| **Laporan dan API** | 7 | Modul utama, cache dan render, laporan Markdown / HTML, keluarga sampel, API CLI dan JSON, ekspor anotasi |
| **Asset Explorer dan GameLab** | 11 | Aset 3D, gambar, audio, arsip, carve zstd, mesin ekstraksi, binary workbench, PAK, Unity |

Pengelompokan dibaca dari nama berkas, bukan dari audit kode. Semuanya eksperimental kecuali yang tercatat *Lulus* di [Status](#status); tes disassembler AArch64 dibandingkan dengan `capstone` oleh penulis kode, sisanya memakai data sintetis.

</details>

> [!WARNING]
> Anggap hasil `/rea` sebagai petunjuk, bukan temuan: "indikasi kemampuan" berasal dari nama API yang juga dipakai program sah, dan laporan agen pernah memuat klaim yang saling bertentangan. Verifikasi dengan hash (mis. VirusTotal) sebelum menyimpulkan.

<a id="perintah"></a>

## Perintah

Ketik di kotak input overlay, atau tekan `Ctrl+K` untuk mencari. `/help` (alias `/bantuan`) menampilkan daftar lengkap di dalam aplikasi.

<p align="center"><img src="docs/img/palette.svg" width="100%" alt="Palet perintah Ctrl+K"></p>

<a id="perintah-baru"></a>

### Alat berkas dan sistem (Januari 2027)

Hasilnya teks di panel chat, tanpa memanggil model dan tanpa suara.

| Perintah | Fungsi |
|---|---|
| `/carifile <nama>` | Cari file menurut nama di `IRIS_SEARCH_ROOT` (bawaan: folder pengguna). Semua kata harus ada di nama file; 8 hasil teratas, batas sekitar 4 detik |
| `/proses` | 8 pemakai RAM terbesar, digabung per nama proses |
| `/jenis <path file>` | Kenali format di awal maupun yang tertanam di dalam file (64 MB pertama, maksimal 20 temuan) |
| `/buka <aplikasi>` | Buka aplikasi dari Start Menu, termasuk aplikasi Store |

`/carifile`, `/proses`, dan `/jenis` butuh modul Rust [`iris_rs`](#akselerator-rust); `/buka` tidak.

### Tambahan 21 Desember 2026 *(belum diuji di overlay)*

| Fitur | Cara pakai | Kalimat biasa |
|---|---|---|
| Menu cepat | Klik karakter 3 kali (sebelumnya 2 kali); klik pembukanya tidak dihitung colekan | |
| Pantau folder Downloads | File baru memunculkan tawaran: rangkum, jadikan PDF, baca teks, atau cek dengan REA. `/unduhan nyala\|mati` | "matikan pantau unduhan" |
| Seret teks / link | Lepas di karakter: Rangkum, Terjemahkan (teks), Simpan ke catatan | |
| Rekap sore | `/sore`: selesai hari ini, belum selesai, dan agenda besok | "rekap sore" |
| Panel ingatan | `/ingatan`: lihat, ubah, hapus | "buka ingatan" |
| Papan tugas | `/papan`: proses berjalan, `/todo`, dan `/jadwal` | "buka papan tugas" |
| Cari isi dokumen | `/cariisi <kata>`: TXT, MD, CSV, DOCX, PDF. Dibaca lokal, tidak dikirim ke model. PDF hasil pindai tidak terbaca; batas 10 MB per file dan sekitar 25 detik | "cari isi dokumen anggaran" |

Kalimat biasa butuh `/alami nyala`. *by: KangJiho*

<a id="perintah-chat"></a>

| Kelompok | Perintah |
|---|---|
| **Agen dan web** | `/agen`, `/chrome`, `/rangkum`, `/ringkas` (rangkum video dari link), `/layar`, `/clip` |
| **Memori** | `/ingat`, `/memori`, `/lupa` |
| **Terjemah dan teks** | `/terjemah` (`/tl`), `/ocr`, `/pantau`, `/transkrip` (audio atau video jadi teks dan `.srt`) |
| **Dokumen** | `/pdf`, `/docx`, `/gabung`, `/pisah`, `/rotasi`, `/kompres`, `/pdf2img`, `/kecilkan`, `/ubah`, `/konversi`, `/notulen`, `/surat`, `/berkas`, `/cariisi` |
| **Bedah file** | `/rea` (`cepat`, `dalam`, `xref`, `disasm`) |
| **CCTV** | `/cctv` (`wall`, `peta`, `isi`, `kota`, `cari`, `lokasi`, `nama`, `katalog`, `portal`, `daftar`, `tambah`, `cek`, `kualitas`) |
| **Keseharian** | `/catat`, `/todo`, `/jadwal`, `/papan`, `/sore`, `/ingatan`, `/unduhan`, `/alarm`, `/jam`, `/fokus`, `/pagi`, `/timer`, `/pomodoro`, `/statistik` (`minggu`, `llm`, `reset`), `/cadangan`, `/pulihkan` |
| **Belajar dan hiburan** | `/kana`, `/kartu`, `/belajar`, `/tekateki` (`harian`, `petunjuk`, `lewati`, `skor`, `stop`), `/funfact`, `/sapa` |
| **Karakter** | `/2d`, `/3d`, `/live2d`, `/baju`, `/tema`, `/aura`, `/animasi`, `/gerakan`, `/nari`, `/duduk` |
| **Suara** | `/stt`, `/vagen`, `/lokal`, `/volume`, `/bisu` (`/mute`), `/vv`, `/suara` |
| **Sistem** | `/sistem`, `/kualitas` (`/gpu`), `/palet`, `/pengaturan`, `/muatulang`, `/ekspor`, `/uji` |

**Foto HEIC (iPhone).** Butuh paket opsional `pillow-heif` (`.\.venv\Scripts\python.exe -m pip install pillow-heif`), lalu server di-restart. Menyeret file `.heic` / `.heif` ke Iris langsung menjadikannya PDF; tahan **Shift** saat menyeret untuk triase `/rea`.

Alias lengkap ada di [docs/PERINTAH.md](docs/PERINTAH.md#alias-perintah).

<details>
<summary><b>Contoh yang bisa langsung dicoba</b></summary>
<br>

| Perintah | Fungsi |
|---|---|
| `/agen sebutkan isi folder Download` | Hermes bekerja, Iris melapor dan memverifikasi hasilnya |
| `/terjemah` | Seret area layar; teks Jepang berubah jadi Indonesia di tempat |
| `/ocr word` | Foto kertas jadi dokumen Word |
| `/konversi pdf` | Ubah format file yang dilampirkan: Word, PDF, Excel, CSV, TXT |
| `/cctv surakarta` | Daftar CCTV publik satu kota |
| `/rea cepat C:\unduhan\sampel.exe` | Triase file mencurigakan tanpa menjalankannya |
| `/notulen` | Rekaman rapat jadi notulen Word |
| `/jadwal harian 07:00 cek tugas baru di e-learning` | Jadwalkan tugas agen, sekali atau berulang |
| `/catat beli kabel charger` | Catatan singkat, tersimpan lokal |
| `/todo kirim laporan jumat 09:00` | Daftar tugas dengan tenggat |
| `/vv tidur` | Tidurkan VOICEVOX untuk melonggarkan RAM |
| `/statistik llm minggu` | Pemakaian model bahasa 7 hari terakhir per fitur (`hari` = hari ini, `bulan` = 30 hari) |
| `/tekateki harian` | Satu teka-teki per hari; benar = bonus poin dan hitungan hari beruntun |

</details>

<details>
<summary><b>Ubah format dokumen (<code>/konversi</code>)</b></summary>
<br>

<p align="center"><img src="docs/img/konversi.svg" width="100%" alt="Peta konversi: DOCX, DOC, PDF, TXT, XLSX, XLS, dan CSV ke format tujuan"></p>

Lampirkan file (seret ke Iris) lalu ketik tujuannya, atau beri path dalam tanda kutip:

```
/konversi pdf
/konversi csv "D:\data\penjualan.xlsx"
```

Banyak berkas sekaligus jadi satu `.zip`, dan berkas yang gagal dilewati lalu dilaporkan. Rumus Excel dipindahkan sebagai nilai terakhir yang tersimpan, PDF ke Word hanya memindahkan teksnya, dan teks berawalan `=` dari CSV tidak pernah menjadi rumus. Rinciannya di [docs/PERINTAH.md](docs/PERINTAH.md#ubah-format-dokumen-konversi).

</details>

<details>
<summary><b>Pintasan keyboard</b></summary>
<br>

| Pintasan | Fungsi |
|---|---|
| `Ctrl+K` | Palet perintah |
| `Ctrl+Alt+C` | Buka chat |
| `Ctrl+Alt+T` / `Ctrl+Alt+Y` | Terjemahkan layar (seret area) / ulangi di area terakhir |
| `Ctrl+Alt+G` | Bicara lewat mikrofon (tekan lagi untuk berhenti; tahan lebih dari sekitar 0,45 detik untuk tahan-untuk-bicara) |
| `Ctrl+Alt+S` | Screenshot layar |
| `Ctrl+Alt+V` | Tanya isi clipboard |
| `Ctrl+Alt+W` | Buka atau sembunyikan mini-browser |
| `Ctrl+Alt+X` | Buka atau tutup jendela CCTV (cadangan: `Ctrl+Shift+Alt+X`) |
| `Ctrl+Alt+H` | Tampilkan atau sembunyikan Iris |
| `Ctrl+Alt+B` | Bisukan suara overlay (cadangan: `Ctrl+Alt+M`; bisa diganti lewat `IRIS_MUTE_KEY`) |
| `Ctrl+Alt+Q` | Keluar darurat |
| `Ctrl+Alt+D` | DevTools; hanya di mode pengembangan |

Terminal Electron mencetak `Pintasan terdaftar: ...` untuk tiap pintasan yang berhasil. Daftar lengkap di [docs/PERINTAH.md](docs/PERINTAH.md).

</details>

<a id="karakter-2d"></a>

## Karakter 2D, Live2D, dan impor model

<p align="center"><img src="docs/img/karakter.svg" width="100%" alt="Mode 2D: Live2D, lalu gambar 2D, lalu foto dari model VRM"></p>

> [!NOTE]
> Seluruh bagian ini *(belum diuji di overlay)*; Live2D juga belum diuji dengan model asli.

Ganti gaya lewat `/2d`, `/3d`, atau **Pengaturan → Gaya karakter**.

| Jenis | Lokasi | Keterangan |
|---|---|---|
| 3D (VRM) | `assets/models/` | `iris.vrm` model bawaan |
| Live2D (Cubism 3/4) | `assets/live2d/<folder>/` | Harus ada `.model3.json`; ekspresi, lip-sync, tatapan, gerakan. `/live2d` memilih model |
| Gambar 2D | `assets/2d/<emosi>.png` atau `.webp` | `neutral` wajib; `_talk` dan `_blink` opsional |

- **Live2D butuh Cubism Core** (`assets/vendor/live2dcubismcore.min.js`) yang kamu sediakan sendiri karena lisensinya milik Live2D. Pustaka lain di `assets/vendor/` ikut repositori.
- Mode 2D memakai Live2D bila ada model, lalu gambar 2D. Tanpa keduanya, dipakai foto dari model VRM.
- Dengan Live2D atau sprite, VRM dilepas dari memori.
- **Pengaturan → Impor** menerima `.vrm` (maks 300 MB), `.model3.json` beserta berkas rujukannya, dan gambar 2D. Model impor bisa dihapus dari Pengaturan; berkasnya dipindah ke Recycle Bin setelah konfirmasi.

<img src="docs/img/divider.svg" width="100%" alt="">

<a id="arsitektur"></a>

## Arsitektur

<p align="center">
  <img src="docs/img/architecture.svg" alt="Diagram arsitektur: overlay Electron terhubung lewat WebSocket ke server.py, yang menghubungi 9Router, VOICEVOX, dan Hermes Agent lewat HTTP" width="100%">
</p>

<details>
<summary><b>Diagram rinci Windows dan WSL2</b></summary>
<br>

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

</details>

| Layanan | Port bawaan | Variabel | Wajib? |
|---|---|---|:-:|
| `server.py` | `127.0.0.1:8765` | `COMPANION_HOST`, `COMPANION_PORT` | Ya |
| 9Router / endpoint LLM | `localhost:20128` | `NINEROUTER_URL` | Ya |
| VOICEVOX | `127.0.0.1:50021` | `VOICEVOX_URL` | Tidak |
| Hermes Agent | `127.0.0.1:8642` | `HERMES_URL` | Tidak |

<a id="teknis"></a>

<details>
<summary><b>Di balik layar: alur pesan, peta kode, dan antarmuka</b></summary>
<br>

Satu pesan melewati beberapa lapisan sebelum Iris menjawab. Awalan `/agen` membelokkannya ke cabang bawah, tempat kartu izin menunggu jawabanmu.

<p align="center"><img src="docs/img/flow.svg" width="100%" alt="Alur satu pesan: kamu, overlay, server.py, 9Router, VOICEVOX, avatar; cabang /agen lewat konfirmasi, Hermes, kartu izin, sandbox Docker, dan verifikasi"></p>

<p align="center"><img src="docs/img/codemap.svg" width="100%" alt="Peta kode: ukuran modul utama dalam baris, dikelompokkan menurut Electron, renderer, dan Python"></p>

| Lapisan | Berkas utama | Baris | Tugas |
|---|---|--:|---|
| **Python** | `backend/server.py` | 6.779 | WebSocket, LLM, suara, agen, izin, kesehatan |
| | `backend/iris_docs.py` | 2.761 | Foto ke PDF / Word, alat PDF, konversi, notulen, surat |
| | `backend/iris_translate_img.py` | 1.767 | OCR dan penggambar ulang terjemahan layar |
| | `backend/iris_games.py` | 1.147 | `/tekateki` (なぞなぞ): bank teka-teki, pembuat dan pemeriksa jawaban lewat LLM, tantangan harian, skor |
| | `backend/iris_web.py` | 396 | Klien baca-saja jembatan mini-browser untuk Hermes (`state`, `text`, `elements`, `shot`) dengan pembersih isi web |
| **Renderer** | `renderer/app.js` | 9.650 | Avatar VRM, bubble, perintah `/`, palet, monitor |
| | `renderer/index.html` | 4.155 | Markup dan CSS overlay |
| | `renderer/ctx.js` | 2.424 | Widget HUD: jam, cuaca, agenda, tugas, timer, lagu, aplikasi, status Iris |
| **Electron** | `electron/main.js` | 3.917 | Jendela, tray, pintasan, IPC, keamanan jendela |
| | `electron/cctv/cctv-main.js` | 1.566 | `ffmpeg`, katalog, peta, klip gerakan, hitung kendaraan |
| | `electron/cctv/cctv-core.js` | 359 | Pengurai portal dan alamat siaran, penyaring alamat lokal |
| | `electron/ctx-main.js` | 492 | Sisi main widget HUD: cuaca, kalender, sistem, media, lirik |
| | `electron/cctv/cctv-alat.js` | 119 | Alat CLI: `cek` (diagnosis portal) dan `siapkan` (unduh model) |
| | `electron/preload.js` | 137 | Jembatan sempit renderer ke main |
| | `electron/cctv/cctv-preload.js` | 63 | Jembatan sempit jendela CCTV ke main |
| **Jendela CCTV** | `electron/cctv/cctv.html` | 2.100 | Dinding, peta God Eye, penanda, klip, HUD |

Angka baris dihitung ulang dengan `wc -l` dari berkas yang diunggah pada 27 Desember 2026. Modul `/rea` dan peluncur tidak termasuk.

| Antarmuka | Rincian |
|---|---|
| **HTTP** | `/ping`, `/health`, dan `/internal/identity` yang membuktikan identitas server dengan HMAC sebelum token dikirim |
| **WebSocket** `/ws` | Dijaga `Origin`, penjaga `Host` (melawan DNS rebinding), dan header `X-Iris-Token`; belasan jenis pesan masuk |
| **IPC Electron** | 38 `invoke` dan 16 `send` di `preload.js`; semua lewat `contextBridge`, tanpa Node di halaman |
| **IPC CCTV** | 20 `invoke` dan 17 `send` di `cctv-preload.js`; panjang masukan dibatasi di jembatan |

Rincian per rute dan saluran: [docs/API.md](docs/API.md), [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

</details>

<img src="docs/img/divider.svg" width="100%" alt="">

<a id="keamanan"></a>

## Keamanan

Agen punya akses ke komputermu, jadi pengamannya dibuat berlapis.

<p align="center"><img src="docs/img/security.svg" width="100%" alt="Lima lapis pengaman IRIS"></p>

<details>
<summary><b>Cara kerja tiap lapis</b></summary>
<br>

| Lapis | Pengaman | Cara kerjanya |
|:-:|---|---|
| **01** | Jaringan | Server hanya di `127.0.0.1`; `COMPANION_TOKEN` wajib (minimal 16 karakter), server berhenti bila kosong atau terlalu pendek |
| **02** | Isolasi | Terminal agen di sandbox Docker tanpa jaringan, hanya bisa menulis di folder kerja |
| **03** | Persetujuan | Tindakan berisiko ditahan dulu: kartu Izinkan sekali / Tolak (dua klik); tanpa jawaban berarti ditolak |
| **04** | Isi tidak tepercaya | Isi web, file, dan dokumen diperlakukan sebagai data, bukan perintah |
| **05** | Privasi | Fitur yang menyentuh privasi mati secara bawaan |

</details>

> [!WARNING]
> Pengaman ini punya batas. Agen pernah melaporkan "berhasil dihapus" padahal tidak ada tindakan; Iris menambah `[Verifikasi Iris]` untuk path di folder kerja, tetapi tetap cek dengan `dir` atau `ls`. Riwayat dan memori tersimpan polos di disk, jadi jangan taruh folder proyek di drive yang tersinkron ke cloud.

<details>
<summary><b>Apa yang dilindungi, dan di mana batasnya</b></summary>
<br>

| Pengaman | Melindungi dari | Batasnya |
|---|---|---|
| Token `/ws` + `Origin` + penjaga `Host` | Halaman web atau aplikasi lain yang mencoba bicara ke server | Satu-satunya pengecualian `COMPANION_ALLOW_NO_TOKEN=1`, hanya untuk pengembangan |
| Konfirmasi tugas `/agen` | Salah ketik dan salah paham (hapus, pindah, timpa, format) | Hanya membaca teks permintaanmu, bukan tindakan yang dipilih agen |
| Kartu izin Hermes | Perintah berisiko yang jalan diam-diam | Detektor Hermes berbasis pola dan punya celah; pada uji 9 November 2026 `rm` dengan path berkutip lolos tanpa kartu |
| Sandbox Docker tanpa jaringan | Data folder kerja dikirim keluar lewat terminal agen | Agen tetap bisa menghapus isi folder kerjanya; alat web bawaan Hermes berjalan di luar kontainer |
| Pemisahan data tidak tepercaya | Instruksi tersembunyi di web, file, atau hasil `/rea` | Bergantung pada kepatuhan model; baru lulus 2 uji, bukan pagar teknis |
| Izin otomatis baca-saja (`AGENT_APPROVAL_AUTO=readonly`) | Kartu izin berulang untuk perintah yang hanya membaca | Opt-in, bawaan mati; pemeriksaan statis tidak menjamin 100% |
| Daftar putih `app://` | Halaman overlay membaca `.env`, `server.py`, atau riwayat | Baru diuji dengan harness terpisah, belum di PC |

Detail lengkap: [docs/KEAMANAN.md](docs/KEAMANAN.md). Untuk melaporkan celah, jangan buka issue publik; hubungi pemilik repositori langsung.

</details>

<a id="aliran-data"></a>

### Aliran data: apa pergi ke mana

Server hanya mendengar di `127.0.0.1`, tetapi *teks dan gambar yang dikirim ke model* mengikuti endpoint yang kamu pilih. Peta di bawah dibaca dari dokumentasi dan kode; pembuktian di PC ada di [Status](#status).

```mermaid
flowchart LR
  subgraph PC["PC-mu (loopback)"]
    O["Overlay"] <--> S["server.py"]
    S --> VV["VOICEVOX"]
    S --> W["faster-whisper"]
    S --> H["Hermes + sandbox Docker<br>tanpa jaringan"]
    S --> ST[("storage/<br>riwayat dan pemakaian,<br>tersimpan polos")]
    O -.-> C["CCTV: ffmpeg + YOLOX"]
  end
  S ==>|"teks, gambar atas perintahmu"| L["Endpoint LLM<br>lokal atau cloud"]
  C -.->|"hanya tile peta"| T["Penyedia tile"]
  C -.->|"hanya bila tombol AI nyala"| L
```

| Data | Pergi ke | Kondisi |
|---|---|---|
| Pesan chat | Endpoint `NINEROUTER_URL`; model cadangan hanya bila `NINEROUTER_FALLBACK_MODEL` diisi | Setiap pesan |
| Screenshot dan gambar lampiran | Endpoint LLM (model pembaca gambar) | Hanya atas perintahmu; `/pantau` bawaan mati |
| Teks hasil OCR terjemah layar | Endpoint LLM, per blok | Saat `/terjemah` dipakai; OCR-nya sendiri lokal |
| Suara balasan | VOICEVOX lokal (`50021`) | Tanpa VOICEVOX, hanya teks |
| Rekaman mikrofon | faster-whisper lokal | Opsional; tidak keluar dari PC |
| Tugas `/agen` | Hermes lokal di WSL2; terminalnya di sandbox tanpa jaringan | Alat web bawaan Hermes berjalan di luar kontainer |
| File `/rea` | Triase lokal; ringkasan faktanya ke Hermes di mode standar dan dalam | File tidak dijalankan |
| Alat dokumen (`/pdf`, `/konversi`, dll.) | Pustaka lokal | `/notulen` memakai model untuk menyusun isi |
| Kamera CCTV | `ffmpeg` dan YOLOX lokal | Pengenalan jenis, merek, warna ke 9Router hanya bila tombol AI dinyalakan |
| Riwayat dan pemakaian LLM | `storage/data/` di disk | Pemakaian hanya angka; riwayat polos |

<a id="model-ancaman"></a>

### Model ancaman ringkas

| Ancaman | Penangkal | Sisa risiko |
|---|---|---|
| Halaman web atau aplikasi lain bicara ke server | `Origin`, penjaga `Host` (anti DNS rebinding), `X-Iris-Token` dibandingkan konstan-waktu | `COMPANION_ALLOW_NO_TOKEN=1` mematikannya; hanya untuk pengembangan |
| Proses lain menduduki port dan menyamar jadi server | Klien meminta bukti HMAC lewat `/internal/identity` dengan nonce pilihan klien *sebelum* mengirim token | Bergantung pada kerahasiaan token |
| Instruksi tersembunyi di web, file, atau hasil `/rea` | Isi dibungkus sebagai data tidak tepercaya dengan penanda; penanda palsu dinetralkan | Bergantung pada kepatuhan model; belum pagar teknis |
| Agen menjalankan perintah merusak | Konfirmasi tugas, kartu izin dua klik (tanpa jawaban = tolak), sandbox tanpa jaringan | Detektor berbasis pola punya celah (`rm` berkutip pernah lolos) |
| Agen melaporkan hasil yang tidak terjadi | `[Verifikasi Iris]` untuk path di folder kerja | Tetap cek dengan `dir` atau `ls` |
| Nama berkas jahat di arsip atau paket | Penyaring nama (`..`, path absolut, huruf drive, nama perangkat Windows) dan pembatas `REA_ROOTS` | Format baru berlabel *Supported* hanya setelah lulus fixture |
| Halaman overlay membaca `.env` atau riwayat | Daftar putih `app://`, jembatan IPC sempit lewat `contextBridge` | Daftar putih baru diuji dengan harness terpisah |
| Portal CCTV mengalihkan ke jaringan lokal | Penyaring alamat lokal, jendela di sandbox, IPC dengan batas panjang | Pakai hanya kamera milikmu atau siaran publik |
| Rahasia ikut tersimpan di memori atau riwayat | Saringan pola rahasia (kata sandi, token, `sk-...`, angka 13 sampai 19 digit) | Berkas tetap polos di disk |

<img src="docs/img/divider.svg" width="100%" alt="">

<a id="mulai-cepat"></a>

## Mulai cepat

Panduan dari nol ada di [docs/QUICKSTART.md](docs/QUICKSTART.md).

| Kebutuhan | | Keterangan |
|---|:-:|---|
| Windows 10/11 | wajib | Overlay berjalan di Windows |
| Node.js 22.12+ dan Python 3.11+ | wajib | Electron 45 dan `server.py` |
| 9Router atau endpoint LLM kompatibel OpenAI | wajib | Bawaan `localhost:20128` |
| Model avatar `.vrm` | wajib | Repositori tidak menyertakannya |
| VOICEVOX Engine | opsional | Port `50021`; tanpa ini Iris menjawab lewat teks |
| WSL2 + Hermes Agent | opsional | Hanya untuk `/agen` |
| faster-whisper | opsional | Hanya untuk mikrofon |
| Rust + Build Tools VS (C++) | opsional | Hanya untuk mengompilasi `iris_rs` |

### Lite atau penuh?

| | **Lite** | **Penuh** |
|---|---|---|
| Waktu pasang | Sekitar 5 menit | Tergantung komponen yang dipilih |
| Yang jalan | Chat, avatar, `/terjemah` dan `/ocr` (bila OCR terpasang), dokumen, `/cctv` (dengan `ffmpeg`), `/catat`, `/todo` | Semua di kiri, plus suara, mikrofon, `/agen`, `/rea` standar dan dalam |
| Tambahan | Node.js, Python, endpoint LLM, model `.vrm` | VOICEVOX, faster-whisper, WSL2 + Hermes + Docker |
| Permukaan serangan | Server loopback dan overlay | Ditambah Hermes dan sandbox; lihat [Keamanan](#keamanan) |
| Cocok untuk | Mencoba, PC dengan RAM terbatas | PC harian, otomatisasi tugas |

Mulailah dari Lite lalu tambah satu komponen sekali jalan; tiap komponen gagal sendiri-sendiri, jadi mudah dilacak.

<a id="mode-lite"></a>

### Mode Lite (chat dan avatar, sekitar 5 menit)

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

**2. Isi `.env`** dengan nilai milikmu:

```ini
NINEROUTER_URL=http://localhost:20128/v1
NINEROUTER_API_KEY=
NINEROUTER_MODEL=nama-model-atau-combo-milikmu
COMPANION_TOKEN=isi-token-acak-minimal-16-karakter
```

- `COMPANION_TOKEN` wajib. Server berhenti dengan pesan `[FATAL]` bila kosong atau kurang dari 16 karakter. Buat dengan `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
- `NINEROUTER_API_KEY` wajib diisi bila opsi "Require API key" di 9Router aktif; kalau tidak, balasannya `401 Missing API key`.
- Endpoint lain cukup kompatibel OpenAI. Contoh Ollama: `NINEROUTER_URL=http://localhost:11434/v1` *(belum diuji dengan IRIS)*.

**3. Taruh model avatar** di `assets/models/iris.vrm` (buat dengan VRoid Studio atau pakai model yang lisensinya mengizinkan). Animasi idle `assets/animations/idle_loop.vrma` disarankan; tanpa itu Iris memakai gerakan prosedural.

**4. Jalankan** (dua terminal di folder proyek):

```powershell
# Terminal 1: server
.\.venv\Scripts\python.exe -u backend\server.py

# Terminal 2: overlay
npm start
```

**5. Cek.** Buka `http://127.0.0.1:8765/ping` (jawabannya `{"ok":true}`) atau `/health` untuk status tiap layanan. Avatar muncul di desktop; ketik `Halo Iris`, lalu `/help`.

> [!WARNING]
> Jangan meng-commit `.env`. Isinya kunci API dan token milikmu.

<details>
<summary>PowerShell menolak <code>Activate.ps1</code>?</summary>
<br>

Jalankan `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` di jendela yang sama, atau pakai `.\.venv\Scripts\python.exe` langsung tanpa aktivasi.

</details>

<a id="cek-pasca-instal"></a>

### Cek pasca-instal

Urut dari yang paling dasar; berhenti di langkah yang gagal lalu cari gejalanya di [Pemecahan masalah](#pemecahan-masalah).

| # | Cek | Hasil yang benar |
|:-:|---|---|
| 1 | `curl http://127.0.0.1:8765/ping` | `{"ok": true}` |
| 2 | `curl -H "X-Iris-Token: $env:COMPANION_TOKEN" http://127.0.0.1:8765/health` | `state` per layanan: 9Router, VOICEVOX, Hermes |
| 3 | Avatar muncul; ketik `Halo Iris` | Balasan teks di bubble (dan suara bila VOICEVOX jalan) |
| 4 | `/help` lalu `Ctrl+K` | Daftar perintah dan palet terbuka |
| 5 | `/sistem` | CPU dan RAM tampil |
| 6 | `/statistik llm hari` | Panggilan dari langkah 3 tercatat |
| 7 | `/terjemah` pada teks Jepang atau Inggris | Terjemahan menempel di atas area |
| 8 | Opsional: `/agen sebutkan isi folder Download` | Hasil dari Hermes, plus `[Verifikasi Iris]` |
| 9 | Opsional: `iris-doctor.ps1` | Folder, `.venv`, port, WSL, Hermes, disk, dan RAM terdiagnosis |

<a id="instalasi"></a>

### Mode penuh

Urutannya bebas, tiap langkah boleh dilewati.

| Tambahan | Langkah |
|---|---|
| **Suara** | Jalankan VOICEVOX di port `50021` (peluncur melakukannya bila `vv-engine\run.exe` ada). Ubah lewat `VOICEVOX_URL` dan `VOICEVOX_SPEAKER` |
| **Mikrofon** | `pip install faster-whisper`; tekan `Ctrl+Alt+G`. Bahasa bawaan `id`, ganti dengan `/stt` |
| **Agen** | Pasang WSL2 dan Hermes Agent, aktifkan API server-nya, isi `HERMES_URL`, `HERMES_API_KEY` (sama dengan `API_SERVER_KEY` di Hermes), dan `HERMES_WIN_HOME=/mnt/c/Users/<nama-user>`. Coba dulu: `/agen sebutkan isi folder Download` |
| **CCTV** | Letakkan `ffmpeg.exe` di folder overlay atau PATH; hitung kendaraan lewat `node electron/cctv/cctv-alat.js siapkan` |
| **Bedah file** | Biarkan `rea_triage_split/` di folder proyek; `backend/server.py` membacanya dari sana |
| **Dokumen** | Pasang paket opsional di `requirements.txt` (Pillow wajib, sisanya sesuai fitur) |

`HERMES_WIN_HOME` penting karena Hermes berjalan di WSL: `~/Downloads` miliknya adalah folder Linux, bukan Download di Windows.

<details>
<summary id="akselerator-rust"><b>Opsional: akselerator Rust (<code>iris_rs</code>)</b></summary>
<br>

Modul kecil (PyO3 + maturin) untuk `/carifile`, `/proses`, `/jenis` (`find_files`, `top_processes`, `signatures`) dan untuk `/rea`: `strings` (pemindai string ASCII dan UTF-16LE), `entropy`, `add_diff` (pemburu ADD di `_xor_hunt`), `u32_hits` (kata literal API-hash ARM), `spamsum` (hash fuzzy CTPH), `u32_find` (literal API-hash x86), `lz4_block`, `dxt_decode`, `bc45_decode` (aset game), dan `zstd_frame` (Zstd tanpa dictionary, lewat crate `ruzstd`). Hasilnya sama dengan versi Python; hanya kecepatan pada berkas besar yang berubah. Ukur dengan `tools/dev/bench_rs.py`; tes kesamaan ada di `tests/test_iris_rs_*.py` (dilewati bila modul belum dikompilasi ulang). Belum dikompilasi? `_strings` otomatis memakai Python, jadi langkah ini boleh dilewati.

**Prasyarat:** Rust 1.87 atau lebih baru (syarat `ruzstd` 0.9.1) ([rustup](https://rustup.rs)), Python 3.9 atau lebih baru (syarat `pyo3` 0.30), dan Build Tools for Visual Studio 2022 dengan komponen *Desktop development with C++*. VS Code saja tidak cukup karena Rust di Windows memakai `link.exe` milik Microsoft.

```powershell
.\.venv\Scripts\python.exe -m pip install maturin
.\.venv\Scripts\python.exe -m maturin develop --manifest-path iris_rs/Cargo.toml --release

# cek: harus mencetak ['abcdefg hello']
.\.venv\Scripts\python.exe -c "import iris_rs; print(iris_rs.strings(b'abcdefg hello'))"
```

Modul terpasang di `.venv` (bukan di repositori; `iris_rs/target/` ada di `.gitignore`), jadi kompilasi ulang setelah mengubah berkas di `iris_rs/src/` atau di komputer lain. Galat `link.exe` / `msvcrt.lib`: lihat [Pemecahan masalah](#pemecahan-masalah).

</details>

### Menjalankan dengan peluncur

`IrisLauncher.exe` (v1.4.2) menyalakan WSL, layanan pendukung, server, dan overlay sekaligus, lalu memeriksa kesehatan tiap layanan. Bangun sendiri dengan `IrisLauncher-src\build.bat` (memakai `csc.exe` bawaan Windows). Detail di [docs/PELUNCUR.md](docs/PELUNCUR.md).

<details>
<summary><b>Skrip di balik peluncur</b></summary>
<br>

| Skrip | Tugas |
|---|---|
| `iris-start.ps1` / `iris-stop.ps1` | Menyalakan dan mematikan semua layanan dengan urutan yang benar; log ke `storage/logs/` |
| `iris-service.ps1` | Pembungkus layanan WSL (9Router, VOICEVOX) |
| `iris-hermes.ps1` | Saklar Hermes dan WSL: mati melepas RAM `VmmemWSL`; nyala membangunkan WSL dan Hermes. Jangan dimatikan saat `/agen` sedang bekerja |
| `iris-doctor.ps1` | Diagnosis: folder, `.venv`, Electron, `.env`, port, WSL, Hermes, `.wslconfig`, disk, RAM |
| `iris-update.ps1` | Cek dan pasang update komponen (hanya yang berubah dicek ulang setelahnya) |
| `iris-backup.ps1` | Cadangkan, daftar, dan pulihkan proyek beserta `.env` |
| `iris-sign.ps1` | Alat penulis rilis, bukan bagian exe: menandatangani `IrisLauncher.exe` dengan kunci RSA 3072 supaya update peluncur bisa diverifikasi |

Menu **Alat** membuka folder proyek, folder Downloads, `.env`, `.wslconfig`, dan `config.yaml` Hermes. Tema warna peluncur punya lima preset (ungu bawaan, biru, mawar, hijau, cyber) dan berlaku setelah peluncur dibuka ulang.

</details>

> [!NOTE]
> Karena token wajib, halaman `http://127.0.0.1:8765` di browser tidak bisa dipakai chat (browser tidak bisa mengirim header token). Pakai overlay Electron. Server dan overlay membaca `.env` hanya saat start: ubah, lalu restart keduanya.

<a id="konfigurasi"></a>

## Konfigurasi

Semua pengaturan dibaca dari `.env` (folder proyek atau folder user Windows; `~/.env` dibaca lebih dulu). Contoh lengkap ada di `.env.example`; semua variabel dirinci di [docs/KONFIGURASI.md](docs/KONFIGURASI.md).

| Variabel | Bawaan | Fungsi |
|---|---|---|
| `COMPANION_TOKEN` | kosong | **Wajib**, minimal 16 karakter. Token WebSocket overlay ke server |
| `IRIS_SEARCH_ROOT` | folder pengguna | Folder awal pencarian `/carifile` |
| `COMPANION_ALLOW_NO_TOKEN` | mati | `1` mengizinkan `/ws` tanpa token. Hanya untuk pengembangan dan tes |
| `COMPANION_HOST` / `COMPANION_PORT` | `127.0.0.1` / `8765` | Alamat server; host non-loopback memicu peringatan |
| `NINEROUTER_URL` / `NINEROUTER_API_KEY` | `http://localhost:20128/v1` / kosong | Endpoint LLM; kunci wajib bila endpoint memintanya |
| `NINEROUTER_MODEL` | `Iris` | Nama model atau combo di endpoint-mu |
| `NINEROUTER_VISION_MODEL` | `NINEROUTER_MODEL` | Model pembaca gambar (screenshot, terjemah layar) |
| `NINEROUTER_FALLBACK_MODEL` | kosong | Model cadangan obrolan; hanya dipakai bila model utama gagal sementara (timeout, 429, 5xx) dan belum ada satu baris balasan pun. Kosong = mati |
| `NINEROUTER_VISION_FALLBACK_MODEL` | kosong | Padanan cadangan untuk pesan bergambar |
| `VOICEVOX_URL` / `VOICEVOX_SPEAKER` | `http://127.0.0.1:50021` / `2` | Mesin suara dan suara bawaan. Pilihan lewat `/suara` menang atas nilai ini, termasuk suara khusus emosi |
| `HERMES_URL` / `HERMES_API_KEY` | `http://127.0.0.1:8642/v1` / kosong | Agen komputer; kunci = `API_SERVER_KEY` di Hermes |
| `HERMES_WIN_HOME` | `/mnt/c/Users/<user>` | Home Windows sebagaimana terlihat dari WSL |
| `HERMES_TIMEOUT` | `900` | Batas tunggu satu tugas agen (detik) |
| `AGENT_CONFIRM` | `1` | Konfirmasi sebelum tugas `/agen` yang berpotensi berbahaya |
| `AGENT_APPROVAL_AUTO` | `0` | `readonly` meloloskan otomatis perintah yang terbukti hanya membaca |
| `IRIS_STT_MODEL` / `IRIS_STT_LANG` | `base` / `id` | Ukuran model Whisper dan bahasa pengenalan suara |
| `IRIS_FIND_ROOTS` | kosong | Folder yang boleh dicari `/berkas`, dipisah `;` |
| `REA_ROOTS` | folder sandbox | Pembatas path untuk `/rea` |

<details>
<summary><b>Variabel lain yang sering disetel</b></summary>
<br>

| Variabel | Bawaan | Fungsi |
|---|---|---|
| `COMPANION_USER_NAME` | `Rover` | Nama panggilanmu bagi Iris |
| `HERMES_SANDBOX` | `0` | `1` menolak tugas dengan path di luar sandbox |
| `AGENT_APPROVAL_MAX_PENDING` | `3` | Kartu izin yang boleh menunggu bersamaan |
| `AGENT_CONFIRM_TASK_MAX` | `2000` | Tugas `/agen` lebih panjang ditolak, bukan dipotong |
| `IRIS_STT_UNLOAD_MIN` | `10` | Whisper dilepas dari RAM setelah sekian menit (`0` = tidak pernah) |
| `IRIS_HISTORY_DAYS` | `3` | Lama riwayat percakapan disimpan |
| `IRIS_MAX_WS` | `8` | Koneksi `/ws` bersamaan |
| `IRIS_HEALTH_SEC` | `45` | Jeda dorong status kesehatan ke overlay (minimal 15) |
| `IRIS_LOG_FILE` | `storage/logs/iris-server-app.log` | Berkas log berotasi; `off` mematikan berkas (konsol tetap) |
| `IRIS_LOG_LEVEL` | `INFO` | `DEBUG`, `INFO`, `WARNING`, atau `ERROR` |
| `IRIS_LOG_MAX_MB` / `IRIS_LOG_BACKUPS` | `5` / `3` | Ukuran satu berkas log sebelum dirotasi / jumlah berkas lama |
| `IRIS_HTTP_RETRIES` | `2` | Jumlah ulangan untuk permintaan HTTP yang aman diulang |
| `IRIS_HTTP_BACKOFF` / `IRIS_HTTP_MAX_BACKOFF` | `0.4` / `4` | Jeda awal dan batas jeda antar ulangan (detik) |
| `IRIS_OCR_MAX_IMAGES` | `20` | Gambar per perintah `/ocr` |
| `IRIS_NOTULEN_MAX_MIN` | `120` | Rekaman `/notulen` lebih panjang dipotong |
| `IRIS_TL_MAX_PIXELS` | `40000000` | Terjemah layar menolak gambar di atas batas ini |
| `IRIS_USAGE` | `1` | `0` mematikan pencatatan pemakaian LLM untuk `/statistik llm` |
| `IRIS_USAGE_FILE` | `storage/data/iris-usage.json` | Lokasi berkas pemakaian (disimpan 35 hari) |
| `IRIS_THOUGHT_FALLBACK` | `0.5` | Peluang pikiran batin lokal bila model tidak menulis `[thought]` (`0` = mati) |
| `IRIS_FFMPEG` | kosong | Jalur `ffmpeg.exe` untuk CCTV |
| `IRIS_MUTE_KEY` | kosong | Pintasan pengganti bisukan suara, mis. `Control+Alt+J` |

Sisanya (`IRIS_TL_*`, `IRIS_SUGGEST_*`, `IRIS_DOC_*`, `IRIS_MEDIA_*`, dst.) ada di [docs/KONFIGURASI.md](docs/KONFIGURASI.md).

</details>

<a id="resep-env"></a>

### Resep `.env` per skenario

Tiga kombinasi yang sering dipakai. Semua variabel sudah dijelaskan di tabel atas dan di [docs/KONFIGURASI.md](docs/KONFIGURASI.md).

<details>
<summary><b>Privasi maksimal (data tidak keluar dari PC)</b></summary>
<br>

```ini
NINEROUTER_URL=http://localhost:11434/v1   # model lokal; Ollama belum diuji dengan IRIS
NINEROUTER_FALLBACK_MODEL=                 # kosong: teks tidak pernah dikirim ke model lain
AGENT_CONFIRM=1                            # konfirmasi tugas /agen berbahaya
AGENT_APPROVAL_AUTO=0                      # semua perintah berisiko lewat kartu izin
HERMES_SANDBOX=1                           # tolak path di luar sandbox
IRIS_USAGE=0                               # tidak mencatat pemakaian LLM
```

Biarkan `/pantau` dan tombol AI di CCTV mati, dan jangan taruh folder proyek di drive yang tersinkron ke cloud.

</details>

<details>
<summary><b>Hemat RAM (laptop 8 sampai 16 GB)</b></summary>
<br>

```ini
IRIS_STT_UNLOAD_MIN=3     # Whisper dilepas dari RAM lebih cepat (bawaan 10)
IRIS_HEALTH_SEC=90        # status layanan didorong lebih jarang (bawaan 45, minimal 15)
```

Lalu `memory=4GB` di `.wslconfig`, `/kualitas hemat`, dan `/vv tidur` (lihat [Performa dan RAM](#performa-dan-ram)).

</details>

<details>
<summary><b>Model utama cloud, model lokal sebagai jaring terakhir</b></summary>
<br>

```ini
NINEROUTER_URL=http://localhost:20128/v1
NINEROUTER_MODEL=Iris                          # combo atau model utama
NINEROUTER_FALLBACK_MODEL=nama-model-lokal     # harus terdaftar di endpoint yang sama
```

Cadangan hanya dipakai bila model utama gagal sementara sebelum ada balasan yang keluar; alurnya di [Pemakaian LLM dan model cadangan](#pemakaian-llm).

</details>

<a id="performa-dan-ram"></a>

### Performa dan RAM

Pengukuran di satu laptop 16 GB (Desember 2026): overlay Electron sekitar 600 MB, heap JavaScript sekitar 90 MB, WSL2 (Hermes) 0,4 sampai 1,3 GB. Anggap sebagai gambaran dari satu mesin, bukan jaminan.

| Yang bisa dilakukan | Cara |
|---|---|
| Batasi memori WSL | `.wslconfig` (contoh di bawah), lalu `wsl --shutdown` |
| Tidurkan VOICEVOX | `/vv tidur`; bangunkan dengan `/vv bangun`; `/vv pantau nyala` menidurkannya otomatis saat RAM hampir penuh |
| Turunkan kualitas render | `/kualitas hemat` (atau `/gpu`) |
| Lihat pemakaian | `/sistem` (CPU, RAM), `/chrome ram` (mini-browser) |
| Diagnosis menyeluruh | `iris-doctor.ps1`: folder, `.venv`, Electron, `.env`, port, WSL, Hermes, `.wslconfig`, disk, RAM |

```ini
[wsl2]
memory=4GB
networkingMode=mirrored
```

`networkingMode=mirrored` penting: dalam mode NAT, WSL tidak menjangkau VOICEVOX dan layanan lain di `localhost` Windows, sehingga Iris melapor layanan "offline" padahal hidup. Jika `.wslconfig` sudah berisi pengaturan lain, tambahkan barisnya saja.

<a id="pemakaian-llm"></a>

### Pemakaian LLM dan model cadangan

Setiap panggilan model lewat server dicatat per hari dan per fitur. Yang disimpan hanya **angka**: jumlah panggilan, galat, karakter terkirim dan diterima, jumlah gambar, dan detik. Isi pesan dan balasan tidak pernah ditulis ke berkas ini.

```
/statistik llm            7 hari terakhir (bawaan)
/statistik llm hari       hari ini
/statistik llm bulan      30 hari
```

| Hal | Rincian |
|---|---|
| **Satuan** | Karakter, bukan token: stream 9Router tidak mengirim jumlah token asli |
| **Tidak tercakup** | Agen Hermes dan pembuat atau pemeriksa teka-teki (`iris_games.py` memakai klien sendiri) |
| **Lokasi dan masa simpan** | `storage/data/iris-usage.json`, 35 hari terakhir; `IRIS_USAGE_FILE` mengganti lokasi |
| **Mematikan** | `IRIS_USAGE=0` |

Rincian variabel dan tag fitur ada di [docs/KONFIGURASI.md](docs/KONFIGURASI.md#pemakaian-llm-dan-model-cadangan).

**Model cadangan.** Combo 9Router sudah punya cadangan antarpenyedia. `NINEROUTER_FALLBACK_MODEL` hanyalah jaring terakhir bila *seluruh* combo gagal, misalnya model lokal sebagai cadangan layanan cloud. Cadangan dipakai hanya pada galat sementara (timeout, 429, 5xx) dan sebelum ada satu baris balasan pun yang keluar, serta tidak dipakai untuk komentar layar otomatis (`/pantau`). Aturannya, persis seperti di kode:

- **Timeout** dan cadangan terisi: langsung pindah, karena mengulang model yang baru saja diam selama batas baca hampir pasti diam lagi.
- **Galat sementara lain** (429, 5xx): model utama diulang **sekali**; bila gagal lagi dan cadangan terisi, pindah ke cadangan. Tanpa cadangan, perilakunya sama seperti dulu.
- Cadangan **tidak diulang** lagi. Balasan yang sudah mulai keluar tidak pernah diulang, jadi tidak ada teks ganda.

```mermaid
flowchart TD
  A["Pesan masuk"] --> B["Model utama"]
  B -->|"balasan mulai mengalir"| OK["Ke overlay: bubble dan suara"]
  B -->|"gagal sementara, belum ada baris"| C{"Jenis galat"}
  C -->|"timeout dan cadangan terisi"| F["Model cadangan"]
  C -->|"429 / 5xx, percobaan pertama"| R["Ulangi model utama sekali"]
  R -->|"gagal lagi, cadangan terisi"| F
  R -->|"gagal lagi, tanpa cadangan"| X["Galat dilaporkan ke overlay"]
  F -->|"balasan mengalir"| OK
  F -->|"gagal"| X
  B -.->|"hanya angka"| U[("iris-usage.json")]
  F -.->|"hanya angka"| U
```

<a id="data-dan-cadangan"></a>

### Data, log, dan cadangan

Semua yang dibuat saat berjalan ada di `storage/` dan tidak masuk repositori.

| Lokasi | Isi | Catatan |
|---|---|---|
| `storage/data/` | `iris-history.json` (riwayat obrolan), `iris-usage.json` (pemakaian LLM) | Tersimpan polos; berkas lama di root dipindahkan otomatis saat server start |
| `storage/logs/` | Log peluncur, server, overlay, dan VOICEVOX | Dibuat oleh `iris-start.ps1` dan peluncur |
| `_cadangan/` | Cadangan proyek dari peluncur | Lima terbaru disimpan secara bawaan |
| `rea-reports/` | Laporan Markdown `/rea` | Dibuat per analisis |
| `data/` | Bank teka-teki (`tekateki.json`) dan statusnya | Bagian dari proyek, bukan data pribadi |

| Cadangan | Mencakup | Cara |
|---|---|---|
| **Pengaturan overlay** | Pengaturan, catatan, tugas, dan jadwal yang tersimpan di overlay | `/cadangan` menulis berkas `.json`, `/pulihkan` memulihkan |
| **Proyek dan `.env`** | Folder proyek beserta `.env` proyek dan `.env` profil; tanpa `.venv`, `node_modules`, `vv-engine`, dan log | Menu peluncur, atau `iris-backup.ps1 -Aksi cadangkan` / `daftar` / `pulihkan` |

Pulihkan dari peluncur membuat cadangan pengaman dari keadaan sekarang lebih dulu (label `sebelum-pulih`), mematikan server dan overlay, lalu menimpa berkas dari cadangan. Berkas yang dibuat *sesudah* cadangan itu tidak dihapus. `/cadangan` dan `/pulihkan` di overlay punya tes ujung ke ujung otomatis (`tests/backup_restore.test.js`, 11 tes: kode asli dari `app.js` dijalankan dengan penyimpanan tiruan, termasuk penyimpanan penuh yang harus mengembalikan semua data lama). Pemulihan lewat peluncur dan `iris-backup.ps1`, serta `/pulihkan` di overlay sungguhan, belum diuji di PC (lihat [Kriteria siap rilis](#arah-pengembangan)).

> [!WARNING]
> Pastikan `.gitignore`-mu mencakup `storage/`, `_cadangan/`, `iris-usage.json`, dan `iris_rs/target/`. Berkas riwayat dan `.env` berisi data pribadi dan kunci.

<a id="pemecahan-masalah"></a>

## Pemecahan masalah

Buka `http://127.0.0.1:8765/health` dulu untuk melihat layanan mana yang mati; titik status di overlay juga menunjukkannya.

```mermaid
flowchart TD
  A["Buka /ping"] -->|"tidak menjawab"| B["Server mati: lihat iris-server.err.log<br>[FATAL] = COMPANION_TOKEN kosong atau kurang dari 16 karakter"]
  A -->|"ok"| C["Buka /health dengan token"]
  C --> D{"Layanan mana yang merah?"}
  D -->|"9Router / LLM"| E["Cek NINEROUTER_URL dan model<br>401 = isi NINEROUTER_API_KEY"]
  D -->|"VOICEVOX"| F["Jalankan di 50021, cek VOICEVOX_URL<br>offline padahal hidup? WSL mode NAT, pakai mirrored"]
  D -->|"Hermes"| G["API server aktif?<br>HERMES_API_KEY = API_SERVER_KEY"]
  D -->|"semua hijau"| H["Overlay diam: token berbeda atau log /ws ditolak<br>samakan token, restart keduanya"]
```

| Gejala | Penyebab paling mungkin dan cara mengecek |
|---|---|
| Server langsung berhenti dengan `[FATAL]` | `COMPANION_TOKEN` kosong atau kurang dari 16 karakter. Buat token baru lalu restart |
| Overlay tidak membalas, log `/ws ditolak` | Token server dan overlay berbeda, atau server belum jalan. Samakan token, restart keduanya |
| `401 Missing API key` | Isi `NINEROUTER_API_KEY` di `.env`, lalu restart |
| Karakter tidak tampil | Pastikan `assets/models/iris.vrm` ada; di mode pengembangan buka DevTools (`Ctrl+Alt+D`) dan cek Console |
| Ada balasan tapi tanpa suara | VOICEVOX belum jalan di `50021`, atau `VOICEVOX_URL` salah; log server menampilkan `VOICEVOX gagal` |
| Layanan "offline" padahal hidup | WSL mode NAT; pakai `networkingMode=mirrored` ([RAM](#performa-dan-ram)) |
| `/agen` HTTP 503 atau diam | API server Hermes belum aktif, atau `HERMES_API_KEY` tidak sama dengan `API_SERVER_KEY` |
| `/agen` salah folder atau menolak path | Isi `HERMES_WIN_HOME`; path di luar sandbox ditolak bila `HERMES_SANDBOX=1` |
| Perintah dokumen gagal | Galat menyebut paket yang kurang; pasang dari `requirements.txt` di dalam `.venv` |
| Pintasan tidak bereaksi | Dipakai aplikasi lain; terminal Electron mencetak pintasan yang berhasil terdaftar |
| `/cctv <kota>` kosong | Portal berubah atau mati: `node electron/cctv/cctv-alat.js cek <kota>`, atau `/cctv portal cek` |
| Jendela CCTV hitam | `ffmpeg.exe` tidak ditemukan; untuk kamera sendiri pakai sub-stream |
| Tombol `O` (hitung kendaraan) mati | `node electron/cctv/cctv-alat.js siapkan`, lalu buka ulang jendela CCTV |
| Kompilasi `iris_rs`: `link.exe not found` | Pasang Build Tools VS dengan *Desktop development with C++*, buka PowerShell baru, ulangi `maturin develop` |
| Kompilasi `iris_rs`: `LNK1104 ... msvcrt.lib` | Rust memakai MSVC yang salah; jalankan dari *Developer PowerShell for VS 2022*, lalu ulangi |

Tabel lebih lengkap: [docs/PEMECAHAN-MASALAH.md](docs/PEMECAHAN-MASALAH.md).

### Pertanyaan umum

<details>
<summary><b>Apakah saya wajib punya VOICEVOX, WSL2, dan Hermes?</b></summary>
<br>

Tidak. Yang wajib hanya Node.js, Python, endpoint LLM kompatibel OpenAI, dan model VRM. Tanpa VOICEVOX Iris menjawab lewat teks. WSL2 dan Hermes hanya untuk `/agen`; `/terjemah`, `/ocr`, `/cctv`, `/catat`, `/todo`, dan lainnya jalan tanpa itu.

</details>

<details>
<summary><b>Apakah Iris membaca layar saya terus-menerus?</b></summary>
<br>

Tidak. Fitur yang menyentuh privasi mati secara bawaan. Screenshot hanya diambil atas perintahmu (tombol kamera, `Ctrl+Alt+S`, menu tray), `/pantau` harus kamu nyalakan sendiri, dan clipboard hanya dibaca atas perintahmu (`Ctrl+Alt+V`) atau bila kamu mengaktifkan tawaran aksi atau riwayat clipboard. Lihat [Keamanan](docs/KEAMANAN.md).

</details>

<details>
<summary><b>Ke mana teks dan gambar yang saya kirim pergi?</b></summary>
<br>

Ke endpoint di `NINEROUTER_URL`. Model lokal: data tetap di PC-mu. Layanan cloud: teks dan gambar ikut terkirim ke sana. Server sendiri hanya mendengar di `127.0.0.1`.

</details>

<details>
<summary><b>Apakah memori dan riwayat obrolan aman?</b></summary>
<br>

Keduanya menolak menyimpan isi yang mirip rahasia (kata sandi, token, `sk-...`, angka 13 sampai 19 digit seperti nomor kartu atau NIK), dan berkasnya dibuat dengan izin terbatas. Tetapi tersimpan polos di disk: jangan taruh folder proyek di drive yang tersinkron ke cloud dan jangan bagikan log server sembarangan.

</details>

<img src="docs/img/divider.svg" width="100%" alt="">

<a id="pengembangan"></a>

## Pengembangan

### Peta berkas

```
.
├── electron/                # main.js, preload.js, ctx-main.js (jendela, tray, pintasan, IPC, HUD)
│   └── cctv/                # cctv-main.js, cctv-core.js, cctv-preload.js, cctv.html, cctv-alat.js
├── renderer/                # index.html, app.js, ctx.js (markup + CSS, logika overlay, widget HUD)
├── backend/                 # server.py, iris_docs.py, iris_translate_img.py, iris_web.py, iris_games.py, iris_http.py, iris_log.py
├── rea_triage_split/        # /rea: pemuat, rea_parts/ (49 bagian), build_single.py, tes
├── rea_plugins/             # plugin parser Asset Explorer (Ren'Py RPA, KiriKiri XP3)
├── iris_rs/                 # modul Rust opsional (PyO3 + maturin)
├── IrisLauncher-src/        # peluncur: IrisLauncher.cs dan 8 skrip .ps1 (start, stop, service, hermes, doctor, update, backup, sign)
├── models/                  # model YOLOX dan runtime ONNX untuk hitung kendaraan CCTV
├── scripts/                 # alat uji dan pembuat klip (cek-cancel-hermes, cek-stop-hermes, buat_klip_vrma)
├── tools/dev/               # skrip dan tambalan sementara pengembang (lihat di bawah)
├── data/                    # bank teka-teki /tekateki dan statusnya
├── storage/                 # runtime, tidak masuk repositori: data/ dan logs/
├── rea-reports/             # laporan /rea
├── dev/                     # test_client.html, klien WebSocket sederhana untuk uji
├── tests/                   # tes otomatis: pytest, node --test, dan dua skrip mandiri (lihat Menjalankan tes)
└── docs/                    # 15 dokumen + docs/img
```

Pohon lengkap: [docs/STRUKTUR.md](docs/STRUKTUR.md).

<a id="protokol"></a>

### Referensi cepat protokol

Untuk menyambung klien sendiri atau menguji tanpa overlay. Rincian lengkap di [docs/API.md](docs/API.md); bentuk pesan adalah kontrak internal, **bukan API publik yang dijamin stabil**.

```powershell
curl http://127.0.0.1:8765/ping
curl -H "X-Iris-Token: $env:COMPANION_TOKEN" http://127.0.0.1:8765/health
```

```mermaid
sequenceDiagram
  participant K as Klien
  participant S as server.py
  K->>S: GET /internal/identity?nonce=...
  S-->>K: HMAC-SHA256(token, "iris-identity:" + nonce)
  K->>S: WebSocket /ws + Origin + X-Iris-Token
  alt Origin atau token salah
    S-->>K: tutup 1008
  else koneksi penuh (IRIS_MAX_WS)
    S-->>K: tutup 1013
  else diterima
    K->>S: {"type": "user", "text": "Halo"}
    S-->>K: segment, voice_cache, done
  end
```

| Kelompok | Jenis pesan klien ke server (20 pengendali di `WS_HANDLERS`) |
|---|---|
| Percakapan | `user`, `speak`, `local_say`, `funfact`, `reset`, `cancel` |
| Persetujuan | `confirm` (kartu konfirmasi `/agen`), `approval` (hanya `"once"` berarti izin) |
| Audio dan teks | `stt`, `transkrip`, `ocr`, `translate_image`, `notulen` |
| Dokumen dan berkas | `make_doc`, `surat`, `find_files`, `cards_extract`, `cards_terms` |
| Status | `health`, `usage` |

Pengembangan tanpa overlay: jalankan server dengan `COMPANION_ALLOW_NO_TOKEN=1` dan token kosong **hanya di PC pengembangan**, lalu buka `dev/test_client.html`.

### Menjalankan tes

`pytest.ini` sudah mengatur `testpaths = tests` dan `pythonpath = backend`, jadi pytest menemukan `server` dari `backend/` tanpa mengisi `PYTHONPATH` (di komputermu maupun di CI):

```powershell
pip install -r requirements-dev.txt     # sekali saja (pytest, ruff, dan pendukung)
python -m pytest tests -q               # tes Python, termasuk /ws melawan Hermes / 9Router / VOICEVOX palsu
python -m ruff check                    # linter Python (aturan sempit: galat nyata saja)
npm install; npm run lint; npm test     # eslint, dan tes node --test: /cadangan + /pulihkan, penjaga keamanan main.js, penempatan kartu
python scripts/cek_docs.py              # tautan, gambar, dan jangkar di README dan docs/ tidak rusak
```

Panduan lengkap (lapisan pemeriksaan, isi CI, cara menulis tes baru, dan yang tidak dibuktikan tes): [docs/TESTING.md](docs/TESTING.md).

Satu berkas bisa dijalankan sendiri, mis. `python -m pytest tests\test_approval_gate.py -q` (gerbang izin, termasuk ujung ke ujung lewat `/ws`).

Dua berkas adalah **skrip mandiri**: `tests/test_sandbox.py` dan `tests/test_web_injection.py` mengatur variabel lingkungan dan memanggil `sys.exit` di level modul, sehingga merusak pengumpulan pytest. Keduanya dikecualikan lewat `addopts` di `pytest.ini` dan dijalankan terpisah dengan `backend` di `PYTHONPATH`; CI melakukan hal yang sama:

```powershell
$env:PYTHONPATH = "backend"
python tests\test_sandbox.py
python tests\test_web_injection.py
Remove-Item Env:PYTHONPATH
```

`eslint.config.js` hanya memeriksa kode yang aktif. Folder `node_modules/`, `storage/`, `assets/`, `docs/`, `IrisLauncher-src/`, `rea-reports/`, `iris_rs/`, `_cadangan/`, `vv-engine/`, `vv-engine.bak-*/`, `models/`, dan `screens/` diabaikan. Aturan `no-unused-vars` menyala (parameter fungsi dan `catch (e)` yang tak terpakai dibiarkan), begitu pula `no-fallthrough`, `no-prototype-builtins`, `no-case-declarations`, dan `no-inner-declarations`. `ruff.toml` tidak lagi mengabaikan `F841`, dan memeriksa `S110` (`except: pass` harus punya alasan lewat `# noqa: S110 - alasan`) serta `B904` (`raise` di dalam `except` memakai `from`). `package.json` bertanda `"private": true` dan mengunci `engines.node` ke `>=22.12`, sama dengan lencana Node di atas.

```powershell
# Pemeriksaan sintaks cepat
python -m py_compile backend/server.py
node --check electron/main.js
node --check renderer/app.js
```

> [!NOTE]
> Tes ujung ke ujung `/ws` harus memakai `COMPANION_TOKEN=""` **dan** `ALLOW_NO_TOKEN=True`, serta menambahkan `testserver` ke `ALLOWED_HOSTS`: penjaga token dan `Host` sejak v102 menolak koneksi tanpa itu (kode 1008).

> [!NOTE]
> Server membaca `~/.env` lebih dulu ([Konfigurasi](docs/KONFIGURASI.md)), jadi `.env` pribadi bisa memengaruhi tes yang tidak mematok nilainya sendiri. Empat tes di `test_approval_gate.py` yang sempat gagal (tiga ujung ke ujung `/ws` dengan kode 1008, satu tes perintah panjang) bukan disebabkan `.env`, tetapi tesnya kedaluwarsa sejak v102; sudah diperbaiki (20 Desember 2026), pytest 78 dari 78 lulus di lingkungan bersih dan dengan `.env` berisi token. Rinciannya di [Status pengujian](docs/STATUS.md).

Hampir semua tes memakai stub dan model palsu, jadi tes yang lulus **bukan** bukti fitur jalan di overlay; untuk itu lihat [Status pengujian](docs/STATUS.md).

<details>
<summary><b>Audit dependensi</b></summary>
<br>

GitHub Dependabot memantau `package-lock.json`, `requirements.txt`, dan `iris_rs/Cargo.lock`. Cek sendiri sebelum rilis:

```powershell
npm audit                                              # Node (Electron, three.js, three-vrm)
.\.venv\Scripts\python.exe -m pip install pip-audit
.\.venv\Scripts\python.exe -m pip_audit -r requirements.lock.txt --no-deps   # Python
cargo install cargo-audit; cargo audit --file iris_rs\Cargo.lock                  # Rust
```

Pada 19 Desember 2026 `npm audit` (lockfile Electron 45.8.2) dan `pip-audit` (76 paket terkunci) tidak menemukan kerentanan yang diketahui. Untuk Rust, `iris_rs` memakai `pyo3` 0.30 (sebelumnya 0.24; versi di bawah 0.24.1 terkena GHSA-pph8-gcv7-4qj5, severity rendah, di fungsi `PyString::from_object` yang tidak dipanggil `iris_rs`).

</details>

<details>
<summary><b>Alat pengembang dan dependensi</b></summary>
<br>

| Berkas | Fungsi |
|---|---|
| `tools/dev/bench_strings.py` | Ukur `_strings` Python dan bandingkan dengan `iris_rs` bila terpasang (data sintetis 64 MB) |
| `tools/dev/patch_data_dir.py` | Memindahkan `iris-usage.json` dan `iris-history.json` ke `storage/data`; membuat cadangan `server.py.bak-datadir`, berhenti bila jangkar tidak ditemukan |
| `tools/dev/patch_logdir.py` | Memindahkan log ke `storage\logs` (skrip `.ps1` dan `IrisLauncher.cs`); pulihkan dengan `git restore IrisLauncher-src` |
| `tools/dev/*.patch` | Riwayat perubahan sebagai diff: `restruktur-penuh`, `cctv-ke-electron`, `pemakaian-llm`, `model-cadangan`, `tekateki-harian`, `rapiin-kode` |

Dependensi Python dicatat di dua berkas: `requirements.txt` (rentang versi, untuk dipasang) dan `requirements.lock.txt` (dikunci dengan hash lewat `uv pip compile`, untuk pemasangan yang bisa diulang). Dependensi Node dikunci di `package-lock.json` (Electron 45, three.js 0.187, `@pixiv/three-vrm` 3.6.1); Electron 45 butuh Node.js 22.12 atau lebih baru.

</details>

<details>
<summary><b>Katalog CCTV sendiri</b></summary>
<br>

Kamera milikmu ditambahkan lewat berkas katalog JSON. Contoh format ada di `cctv-katalog.contoh.json`:

```json
{
  "cameras": [
    { "name": "Contoh Perempatan", "city": "Yogyakarta", "area": "Jl. Contoh Raya", "province": "DIY",
      "url": "https://GANTI-DENGAN-ALAMAT-STREAM-RESMI/hls/contoh1.m3u8", "tags": ["lalu lintas"] },
    { "name": "Kamera Rumah", "city": "Yogyakarta", "area": "teras depan",
      "url": "rtsp://user:sandi@192.168.1.20:554/stream2", "tags": ["pribadi"] }
  ]
}
```

Isi `url` hanya dengan siaran yang memang publik atau kamera milikmu. Perintah `/cctv tambah`, `/cctv katalog`, dan `/cctv nama` mengelola isinya; katalog yang rusak disalin ke `.rusak` sebelum bisa tertimpa. Rincian di [docs/CCTV.md](docs/CCTV.md).

</details>

<details>
<summary><b>Menulis plugin parser (Asset Explorer)</b></summary>
<br>

`example_plugin.py` adalah kerangka plugin untuk `/rea` (format DEMO): `detect()` memeriksa header, `inspect()` mendaftar entri. Pakai `_aman()` untuk menyaring nama dari data paket (tolak `..`, path absolut, huruf drive, nama perangkat Windows) dan `_unik()` supaya dua entri tidak jatuh ke path yang sama; saklar `STRICT` menentukan paket rusak ditulis semua atau tidak sama sekali. Muat plugin lewat `REA_PLUGINS`. Dua contoh nyata: `rea_plugins/rpa_renpy.py` (Ren'Py RPA 2.0 / 3.0) dan `rea_plugins/xp3_kirikiri.py` (KiriKiri XP3, tanpa dekripsi). Format baru baru berlabel *Supported* setelah lulus fixture dan tes regresi; kunci enkripsi hanya dari pengguna yang berhak, tanpa bypass DRM.

</details>

<details>
<summary><b>Aset yang kamu sediakan sendiri</b></summary>
<br>

Model, animasi, dan suara tidak disertakan karena ukuran dan lisensi. Klip gerak sederhana bisa dibuat dengan `python scripts\buat_klip_vrma.py` (menulis `.vrma` dan `clips.json` ke `assets/animations/`; skrip ini dapat menimpa `clips.json`, jadi cadangkan dulu bila sudah menyetel tag sendiri). Pastikan kamu punya hak pakai atas semua aset.

</details>

<a id="arah-pengembangan"></a>

## Arah pengembangan

Urutan kerjanya: rapikan dan uji yang sudah ada dulu, baru tambah fitur atau migrasi besar.

> [!NOTE]
> Ini arah teknis awal, bukan janji jadwal atau hasil audit. Kolom "Kondisi" dibaca dari dokumentasi dan kode, bukan dari pengujian.

| Prioritas | Usulan | Kondisi | Langkah berikutnya |
|:-:|---|---|---|
| Tinggi | Izin dan konfirmasi tindakan berisiko | Ada: konfirmasi `/agen`, kartu izin dua klik, sandbox, izin otomatis baca-saja | Tutup celah tercatat (mis. `rm` berkutip); uji sampel injeksi di PC |
| Tinggi | Backup dan pemulihan | Sebagian: `/cadangan` dan `/pulihkan` punya tes ujung ke ujung otomatis (11 tes, penyimpanan tiruan); peluncur dan `iris-backup.ps1` sudah terdokumentasi | Uji `/pulihkan` di overlay sungguhan dan pemulihan lewat peluncur di PC |
| Sedang | Logging terstruktur | Ada (v257): `iris_log.py`, berkas berotasi `storage/logs/iris-server-app.log`, rahasia disamarkan | Pindahkan modul pendamping (`iris_docs`, `iris_games`, dst.) ke logger yang sama |
| Sedang | Timeout dan retry | Ada (v257): `iris_http.py` (preset timeout + retry aman) dipakai semua klien di `server.py`; WebSocket tetap bertahap | `iris_games.py` masih punya klien sendiri |
| Sedang | Tes otomatis di CI | Ada (v257): `tests/` (pytest + `node --test`), integrasi `/ws` dengan Hermes palsu, `pytest.ini`, dan `.github/workflows/ci.yml` (Python 3.11 dan 3.12 di Ubuntu, 3.11 di Windows; Node 22.12 di Ubuntu dan Windows dengan `npm ci`; audit `npm` dan `pip-audit` terpisah, juga tiap Senin) | Empat tes `test_approval_gate.py` yang gagal sudah diperbaiki (tes kedaluwarsa, bukan galat server; lihat Status); Run CI di GitHub 29 Desember 2026 (commit 8c86297): semua tes Python, Node, dan tautan dokumentasi lulus; hanya audit dependensi yang gagal karena CVE-2026-137940 di Pillow 13.0.0, sementara ini dikecualikan di `ci.yml`; tambah tes `/rea` dan dokumen |
| Rendah | Format kode dan analisis statis | Ada (v257): `ruff.toml` dan `eslint.config.js`, aturan sempit (galat nyata saja); 20 Desember 2026: `no-unused-vars` dan empat aturan ESLint lain menyala, `F841`, `S110`, dan `B904` aktif di ruff (semuanya 0 temuan) | Berikutnya: ESLint 10 menunggu keputusan (lihat Changelog); `rea_triage_split/` belum ikut diperiksa ruff |
| Rendah | Smart Memory 2.0 | Dasar ada, dengan saringan rahasia | Kategori, persetujuan sebelum simpan, tampilan lihat/koreksi/hapus |
| Rendah | Smart Task Manager | Sebagian: `/todo`, `/jadwal`, pembatalan tugas agen | Satukan status, progres, dan riwayat dalam satu tampilan |
| Opsional | Coding Assistant, Personal Knowledge Base | Belum ada | Usulan berupa diff; pencarian semantik dengan rujukan sumber dan kontrol hapus indeks |

Rencana fitur yang sudah tercatat (kana lanjutan, perluasan `/rea`, SVE tahap 3, RE Lab ELF x86-64, dll.) ada di [Rencana](docs/STATUS.md#rencana).

<a id="strategi-rust"></a>

### Strategi Rust

Rust dipakai selektif, bukan alasan menulis ulang IRIS: modul dipertahankan hanya bila benchmark menunjukkan peningkatan berarti pada kecepatan, memori, keandalan, atau kemudahan pemeliharaan.

| Hal | Hasil |
|---|---|
| Modul pertama | `iris_rs/` menggantikan pemindai string `_strings` (`rea_triage_split/rea_parts/p04_string_indikator.py`); jatuh balik ke Python bila belum dikompilasi |
| Kesamaan hasil | Identik dengan Python (isi dan urutan): 1.001.502 string pada berkas uji 239 MB, plus uji data acak dan kasus tepi |
| Kecepatan | Berkas 239 MB di satu PC pengembang: sekitar 1,2 detik (Rust) vs 7 sampai 16 detik (Python, naik-turun) |
| Ukur sendiri | `python tools\dev\bench_strings.py`: data sintetis 64 MB, Python 6,6 detik vs Rust 1,1 detik (sekitar 6,1x), sama-sama 515.766 string dan hasil identik (satu kali jalan di satu PC, 19 Desember 2026) |
| Belum diuji | Laporan `/rea` ujung ke ujung lewat overlay, dan pengemasan `.pyd` untuk rilis |

Percepatan terasa pada berkas besar (puluhan MB ke atas); pada sampel kecil selisihnya sepersekian detik, dan tahap `/rea` lain (disassembler, emulator) tidak ikut dipercepat.

<details>
<summary><b>Kriteria siap rilis</b></summary>
<br>

| Kriteria | Kondisi |
|---|---|
| Fitur utama punya tes yang relevan | Sebagian |
| Tidak ada bug kritis yang diketahui dan belum ditangani | Belum bisa dipastikan |
| Kegagalan layanan punya pesan dan jalur pemulihan | Sebagian |
| Pengguna mengontrol izin agen dan akses file | Ada |
| API key dan data pribadi ditangani aman | Ada, dengan batas yang dicatat |
| Backup dan pemulihan sudah diuji | Belum |
| CPU dan RAM diukur pada pemakaian normal | Sebagian: satu laptop |
| Instalasi, pembaruan, dan penghapusan terdokumentasi | Sebagian |
| Fitur eksperimental berlabel jelas | Ada |

</details>

<a id="status"></a>

## Status

<p align="center"><img src="docs/img/timeline-v142.svg" width="100%" alt="Linimasa proyek IRIS"></p>

Dihitung dari tabel di [docs/STATUS.md](docs/STATUS.md) per 24 Desember 2026, total 74 area:

<p align="center"><a href="docs/STATUS.md"><img src="docs/img/status.svg" width="100%" alt="Status 74 area: 12 lulus, 16 sebagian, 45 belum diuji, 1 terbuka"></a></p>

| Status | Area | Arti |
|---|--:|---|
| **Lulus** | 12 | Dicoba dan berfungsi di PC pengembang |
| **Sebagian** | 16 | Ada bukti, tetapi ada bagian yang belum terbukti |
| **Belum diuji** | 45 | Lolos pemeriksaan sintaks atau uji sandbox, belum dicoba di overlay |
| **Terbuka** | 1 | Masalah diketahui, penyebab belum dipastikan (tugas `/agen` ringan terasa lambat) |

Anggap area *Belum diuji* sebagai eksperimental. Yang sudah lulus di PC antara lain jembatan Hermes dan konfirmasi `/agen`, token `/ws`, ganti baju dan tema, peluncur, VOICEVOX di GPU, dan sambung ulang WebSocket.

| | |
|---|---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | v1.4.2 (peluncur, sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 26 Desember 2026 |

<details>
<summary><b>Linimasa perkembangan 2026</b></summary>
<br>

```mermaid
timeline
  title IRIS dari September sampai Desember 2026
  September : Hermes Agent dipasang (28 Sep)
  Oktober : Overlay mulai dikembangkan (28 Okt)
  November : Dipublikasikan di GitHub (5 Nov)
           : Perintah /rea triase file (10 Nov)
           : Game /tekateki (12 Nov)
           : RE Lab untuk PE x86 dan x64 (19 Nov)
           : REA sampai v99.74, ELF dan Mach-O ARM (30 Nov)
  Desember : Dokumen dan /ocr, tampilan HUD (9 sampai 13 Des)
           : Referensi API dan CCTV God Eye (14 sampai 16 Des)
           : Kode ditata ulang, pemakaian LLM, model cadangan (18 Des)
```

Rinci per tanggal ada di [Changelog](docs/CHANGELOG.md).

</details>

<a id="dokumentasi"></a>

## Dokumentasi

README ini merangkum; detailnya ada di [`docs/`](docs/):

| | Dokumen | Isi |
|:-:|---|---|
| **01** | [Quickstart](docs/QUICKSTART.md) | Dari nol sampai Iris menjawab |
| **02** | [Fitur](docs/FITUR.md) | Daftar fitur lengkap |
| **03** | [Perintah dan pintasan](docs/PERINTAH.md) | Semua perintah `/` dan pintasan keyboard |
| **04** | [Panduan fitur](docs/PANDUAN.md) | Mikrofon, terjemah layar, `/ocr`, `/rea`, HUD, klip VRMA, mini-browser, Hermes |
| **05** | [Konfigurasi](docs/KONFIGURASI.md) | Variabel `.env`, Hermes, opsi `IRIS_*` |
| **06** | [Peluncur](docs/PELUNCUR.md) | `IrisLauncher.exe`, cek kesehatan, layanan |
| **07** | [Arsitektur](docs/ARSITEKTUR.md) | Komponen dan cara terhubung |
| **08** | [Struktur proyek](docs/STRUKTUR.md) | Pohon berkas dan aset pihak ketiga |
| **09** | [Keamanan](docs/KEAMANAN.md) | Pengaman berlapis dan batasnya |
| **10** | [Status pengujian](docs/STATUS.md) | Yang terbukti, yang belum, dan rencana |
| **11** | [Pemecahan masalah](docs/PEMECAHAN-MASALAH.md) | Gejala umum dan solusinya |
| **12** | [Riwayat pembaruan](docs/CHANGELOG.md) | Catatan perubahan per tanggal |
| **13** | [Referensi API](docs/API.md) | Rute HTTP, pesan `/ws`, saluran IPC |
| **14** | [CCTV God Eye](docs/CCTV.md) | Perintah, tombol, peta, rekam gerakan, deteksi kendaraan, privasi |
| **15** | [Tes dan CI](docs/TESTING.md) | Lapisan pemeriksaan, cara menjalankan, isi CI, dan yang tidak dibuktikan tes |

<a id="melapor-masalah"></a>

## Melapor masalah

Bahan yang paling membantu, tanpa membocorkan rahasia:

| Sertakan | Dari mana |
|---|---|
| Langkah yang membuat masalah muncul dan pesan galat persis | Overlay atau terminal |
| Status layanan | `http://127.0.0.1:8765/health` |
| Hasil diagnosis | `iris-doctor.ps1` (atau tombol Doctor di peluncur) |
| Log terkait | `storage/logs/iris-server.out.log` dan `iris-server.err.log` (untuk overlay: `iris-overlay.*.log`) |
| Versi | Peluncur (v1.4.2), tanggal pembaruan README, dan `VERSION` di `/rea` bila terkait |

> [!WARNING]
> Hapus `COMPANION_TOKEN`, kunci API, path pribadi, dan isi percakapan dari log sebelum dibagikan. Untuk celah keamanan, jangan buka issue publik; hubungi pemilik repositori langsung.

<a id="glosarium"></a>

<details>
<summary><b>Glosarium</b></summary>
<br>

| Istilah | Artinya di IRIS |
|---|---|
| **Overlay** | Aplikasi Electron yang menampilkan avatar di atas aplikasi lain |
| **9Router** | Endpoint LLM kompatibel OpenAI yang dipakai bawaan (`localhost:20128`); bisa diganti endpoint lain |
| **Combo** | Gabungan beberapa model atau penyedia di 9Router dengan cadangan antarpenyedia |
| **Hermes** | Agen komputer di WSL2 yang mengerjakan `/agen` di sandbox Docker |
| **Kartu izin** | Persetujuan dua klik sebelum perintah berisiko dijalankan agen; tanpa jawaban berarti ditolak |
| **VRM / VRMA** | Format model avatar 3D / klip animasinya |
| **VOICEVOX** | Mesin suara lokal untuk Iris, port `50021` |
| **God Eye** | Mode peta jendela CCTV dengan penanda, cincin radius, dan peta panas |
| **YOLOX** | Model deteksi objek lokal untuk menghitung kendaraan di CCTV |
| **`/rea`** | Triase statis file mencurigakan tanpa menjalankannya |
| **Asset Explorer** | Bagian `/rea` untuk isi arsip dan aset game, dengan plugin parser |
| **`iris_rs`** | Modul Rust opsional yang mempercepat `/rea`: pemindai string, entropi, pemburu ADD, API-hash ARM, dan hash fuzzy CTPH |

</details>

<a id="lisensi"></a>

## Lisensi

Repositori dapat dilihat publik, tetapi hak cipta dilindungi (**All rights reserved**): kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi pembuatnya.

<p align="center">
  <sub><code>IRIS // v1.4.2</code> &nbsp;·&nbsp; by: KangJiho</sub>
</p>
