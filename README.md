<p align="center">
  <img src="docs/img/iris-launcher-logo.png" alt="Logo IRIS" width="260">
</p>

<h1 align="center">IRIS</h1>

<p align="center">
  <strong>Teman AI di desktop: avatar 3D, suara Jepang, dan agen yang benar-benar bisa bekerja di komputermu.</strong><br>
  <em>A desktop AI companion overlay for Windows + WSL2: VRM avatar, VOICEVOX voice, and a Hermes Agent bridge that can do real tasks on your computer. Documentation is in Indonesian.</em>
</p>

<p align="center">
  <img alt="Versi" src="https://img.shields.io/badge/versi-v1.4.0-blue">
  <img alt="Status" src="https://img.shields.io/badge/status-aktif%20dikembangkan-brightgreen">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-overlay-47848F">
  <img alt="Python" src="https://img.shields.io/badge/Python-FastAPI-3776AB">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%2B%20WSL2-0078D6">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-All%20rights%20reserved-red">
</p>

<p align="center">
  <a href="#mulai-cepat">Mulai cepat</a> ·
  <a href="#fitur">Fitur</a> ·
  <a href="#arsitektur">Arsitektur</a> ·
  <a href="#perintah-chat">Perintah</a> ·
  <a href="#keamanan">Keamanan</a> ·
  <a href="#pemecahan-masalah">Pemecahan masalah</a>
</p>

---

IRIS adalah teman AI yang tinggal di desktop. Wajahnya avatar 3D (VRM) yang melayang di atas aplikasi lain, suaranya dari VOICEVOX, dan tangannya adalah **Hermes Agent** yang mengerjakan tugas nyata di komputer: membuka folder, mencari file, menjalankan perintah, dan mencari di web.

Proyek ini dibuat sebagai proyek pribadi dan masih terus dikembangkan.

## Sorotan

| Keunggulan | Keterangan |
|---|---|
| **Avatar hidup** | Model VRM dalam jendela transparan: ekspresi, mood, ganti baju, tema musiman, dan 9 klip gerak |
| **Suara per emosi** | VOICEVOX dengan nada dan kecepatan yang mengikuti emosi, lip-sync, dan mesin GPU (DirectML) |
| **Agen yang aman** | Tugas `/agen` berjalan di sandbox Docker tanpa jaringan, dengan kartu izin **Izinkan sekali / Tolak** di overlay |
| **Terjemah layar** | OCR Jepang atau Inggris, diterjemahkan ke Indonesia dan digambar di atas teks asli |
| **Bedah file statis** | `/rea` membedah exe, dll, apk, jar, dan firmware tanpa menjalankannya |
| **Dokumen dan berkas** | Foto jadi PDF atau Word (dengan pelurusan foto kertas), alat PDF (pisah, putar, kompres, PDF ke gambar), kompres atau ubah format foto, notulen rapat jadi Word, surat resmi dari isian, dan pencarian file lokal menurut nama |
| **Mini-browser** | Panel browser dengan sepuluh akun terpisah, dan jembatan baca-saja untuk Hermes |
| **Belajar** | Mode belajar Jepang, kuis kana, dan game teka-teki |
| **Palet perintah** | `Ctrl+K` atau `/palet`: cari semua perintah `/` dan aksi menu dalam satu kotak, ditambah Iris Aura dan monitor CPU / RAM langsung |
| **Satu klik** | `IrisLauncher.exe` menyalakan semua layanan berurutan dan aman dijalankan berulang |

## Status

| Item | Keterangan |
|---|---|
| Hermes Agent dipasang | 28 September 2026 |
| Overlay mulai dikembangkan | 28 Oktober 2026 |
| Dipublikasikan di GitHub | 5 November 2026 |
| Versi terbaru | v1.4.0 (peluncur `IrisLauncher.exe`; sesuai `AssemblyVersion` di `IrisLauncher.cs`) |
| Terakhir diperbarui | 11 Desember 2026 (v161: perintah `/uji pc`, `example_plugin.py` diperkuat, `rea_samples.py` punya pembuat sampel Godot PCK; belum dites di overlay). Kode v154 sampai v160 dan semua pembaruan sebelumnya tercatat per tanggal di [Riwayat pembaruan](#riwayat-pembaruan) |

> **Tentang status uji.** Sebagian fitur sudah lulus uji di PC pengembang, sebagian lain baru ditulis dan belum diuji penuh. Fitur yang belum terbukti ditandai *(eksperimental)* di bawah, dan daftar lengkapnya ada di [Status pengujian](#status-pengujian).

## Daftar isi

- [Mulai cepat](#mulai-cepat): [Prasyarat](#prasyarat), [Instalasi](#instalasi), [Menjalankan](#menjalankan)
- [Fitur](#fitur)
- [Arsitektur](#arsitektur) dan [Teknologi](#teknologi)
- [Konfigurasi](#konfigurasi)
- [Peluncur, cek kesehatan, dan layanan](#peluncur-cek-kesehatan-dan-layanan)
- Referensi pemakaian: [Perintah chat](#perintah-chat), [Pintasan keyboard](#pintasan-keyboard)
- Panduan fitur: [Bicara lewat mikrofon](#bicara-lewat-mikrofon), [Terjemah layar](#terjemah-layar-ocr), [`/ocr`](#foto-jadi-teks-atau-word-ocr), [Dokumen dan berkas](#dokumen-dan-berkas), [`/rea`](#membedah-file-dengan-rea), [Animasi VRMA](#animasi-klip-vrma), [Mini-browser](#mini-browser-chrome), [Jembatan baca-saja](#jembatan-baca-saja-untuk-hermes)
- [Kemampuan Hermes Agent](#kemampuan-hermes-agent)
- [Keamanan](#keamanan)
- [Status pengujian](#status-pengujian) dan [Rencana](#rencana)
- [Struktur proyek](#struktur-proyek), [Aset](#aset)
- [Pemecahan masalah](#pemecahan-masalah)
- [Dokumentasi](#dokumentasi), [Riwayat pembaruan](#riwayat-pembaruan), [Lisensi](#lisensi)

---

## Mulai cepat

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

## Fitur

### Avatar dan tampilan

- Avatar VRM 3D dalam jendela Electron transparan yang selalu di atas, dengan klik tembus di area kosong
- Gerak natural: ekspresi dengan pegas teredam dan crossfade, bernapas, berkedip asimetris, dan tatapan tenang mengikuti kursor. Kepala bergerak mengikuti energi suara, dan pose `think` ditahan selama agen bekerja
- **Mood** yang bertahan antarhari (`/mood`): skor tersimpan dan memengaruhi ekspresi, ambang ngambek, sapaan, dan nada bicara
- **Gaya bicara** (v127, `/mode`, belum dites di overlay): overlay mengirim nama gaya di tiap pesan chat dan `server.py` menambahkan satu catatan ke system prompt (`PERSONAS`). Hanya nama yang ada di daftar yang diterima, dan teks catatannya tidak pernah datang dari klien. Aturan format baris, kejujuran, dan batas kemampuan tetap berlaku di semua gaya. Berlaku untuk balasan chat, komentar layar otomatis, dan penilaian jawaban `/belajar`; fun fact dan soal `/belajar` yang dibuat model tidak ikut berubah. Karena riwayat percakapan masih berisi balasan bergaya lama, beberapa balasan pertama sesudah ganti gaya bisa terasa belum sepenuhnya berubah. Ini bukan "mode fokus" (`/fokus`, mode senyap).
- **Kustomisasi:** ganti baju (maid bawaan, gaun pesta prom, seragam sekolah; bisa berganti otomatis menurut situasi dan musim), tema warna Iris, empat musim, Ungu, dan Otomatis dengan efek jatuh musiman (`/tema`; efek hanya muncul di tema musim dan Ungu, tema Iris bawaan tidak punya efek jatuh), tampilan tubuh penuh atau setengah badan (`/badan`), bayangan siluet HD per keadaan (`/bayangan`), dan kualitas gambar adaptif `auto`, `tinggi`, `normal`, `hemat` (`/kualitas`)
- **Bubble** di atas kepala: teks Indonesia, kalimat Jepang di bawah garis pemisah tipis dengan label 日本語 sebaris (tanpa kotak di dalam kotak sejak 24 November 2026), garis aksen sesuai emosi, bisa digulir, tidak keluar jendela, dan bergeser menjauhi menu atau popover yang terbuka
- **Pikiran batin:** sekitar 2 dari 3 balasan memuat satu baris bisikan hati kecil dan miring di atas bubble (tidak disuarakan dan tidak masuk riwayat). Bila model lupa menulisnya, server kadang menempelkan bisikan cadangan dari daftar per emosi ringan (`IRIS_THOUGHT_FALLBACK`). Sejak v105 reaksi lokal (sentuh, seret, benturan) juga punya bisikan hati sendiri. Saklar di Pengaturan
- **Iris Aura** (v104, `/aura`): cincin 90 partikel yang mengorbit karakter plus cahaya tepi dari belakang. Warna mengikuti aksen tema dan emosi, berdenyut saat bicara, dan bar input ikut menyala mengikuti volume suara Iris. Mati otomatis saat tidur, mode fokus, atau kualitas `hemat`; saklarnya `/aura nyala|mati` atau lewat palet *(eksperimental)*
- **Klip gerak VRMA** (9 klip): dipicu oleh emosi, frasa ucapan, sentuhan, dan gerak idle. Lihat [Animasi klip VRMA](#animasi-klip-vrma)
- **Tampilan HUD** (v102 sampai v107): "Neural HUD" (peta pikiran, panel, bubble, dan bar), "Command Deck" (bar input dan panel chat, v103), serta penataan ulang supaya HUD, palet, bubble, panel `/chrome`, dan menu tidak saling menimpa (v105 sampai v107; palet tidak lagi menutupi bar input, tombol mic / kamera / chat / kirim, dan pil status)
- Seluruh UI dijaga di dalam layar; jendela yang dilepas jauh dari tepi meluncur balik ke area kerja

### Interaksi dengan karakter

- **Seret karakter** langsung atau lewat tombol grip di bar. Keduanya punya saklar sendiri, dan satu selalu tersisa supaya Iris tidak terkunci (`/angkat`)
- Pose **diangkat** (badan berayun seperti bandul, reaksi bersuara) serta reaksi sakit saat menabrak sisi atau pojok layar
- **Sembunyi di tepi layar dan mengintip** (`/sembunyi`): dilepas dekat tepi, Iris bersembunyi, lalu muncul lagi saat kursor menempel atau diklik
- **Duduk di tepi atas jendela lain** (`/duduk`). Bawaan mati karena menyentuh privasi; yang dibaca hanya posisi dan ukuran jendela, bukan judul, nama proses, atau isinya
- **Colek dan elus:** colek berkali-kali dibalas "geli", gumaman, lalu ngambek 10 detik; tahan klik kiri di kepala untuk mengelus. Klik bagian tubuh dibalas suara berbeda-beda
- **Menu aksi cepat** lewat klik kanan karakter, dan ikon tray untuk pengaturan
- **Gaya menu** (v100): bawaan kartu holografik di kiri karakter, atau "peta pikiran" (karakter di tengah, 10 kartu mengelilinginya dengan garis bercahaya ke badan); ganti lewat tombol kecil di menu. Sejak v102 garis ke badan bergradasi dengan paket cahaya yang mengalir dan ada bingkai HUD di sekeliling karakter
- **Command Palette** (v104, `Ctrl+K` atau `/palet`): satu kotak untuk mencari semua perintah `/` dan aksi menu. Pencocokan kabur (awalan, kata, lalu urutan huruf) dengan huruf cocok disorot, tab **Semua / Aksi / Perintah** (ganti dengan `Tab`), dan bagian "Sering dipakai" dari hitungan pemakaian lokal. Panah atas / bawah memilih, `Enter` menjalankan (perintah tanpa argumen langsung jalan, yang punya argumen diisikan ke kotak input), `Esc` menutup. Bila tidak ada yang cocok, `Enter` mengirim ketikanmu ke Iris sebagai pesan. Palet digeser ke area kosong supaya tidak menutupi karakter, panel `/chrome`, atau bar input
- **Monitor sistem** (v104, `/sistem`): kartu CPU dan RAM dengan grafik garis di pojok kiri atas, diperbarui tiap 2 detik dan berhenti saat Iris tidur atau jendela tersembunyi. Data dari `main.js` hanya berupa angka agregat (CPU %, RAM %, GB terpakai, uptime), tanpa nama proses atau isi layar. Butuh `main.js` dan `preload.js` yang baru; keadaan nyala / mati diingat
- Bar input auto-sembunyi dengan garis petunjuk hijau yang "bernapas" (merah saat server mati, cyan saat agen bekerja)
- **Mode fokus:** karakter dan bubble hilang, hanya garis tipis tersisa, dan klik tembus. Sejak 12 November 2026 mode ini juga diberitahukan ke `main.js` lewat `setQuiet` di `preload.js` *(eksperimental)*. Dengan `setQuiet` tersedia, polling cadangan 300 ms di `main.js` tidak lagi jalan (hanya bila preload tidak menyediakannya, dan itu pun tiap 1 detik)
- **Tidur otomatis** saat tidak ada aktivitas (bawaan 5 menit); bangun saat kursor bergerak atau diklik

### Obrolan dan suara

- Obrolan dengan persona Iris (gaya santai, campuran Indonesia dan Jepang) dan sapaan menurut waktu
- **Suara per emosi lewat VOICEVOX:** kecepatan, nada, dan intonasi menyesuaikan emosi, lip-sync berbasis mora, dan cache suara lokal. Mesin berjalan di Windows dengan GPU (DirectML) atau CPU, dipilih di Pengaturan peluncur
- Reaksi lokal (colek, sapaan, timer, dan sebagainya) bersuara tanpa memanggil model, dan pesan galat ikut dibacakan
- **Pemeriksa bagian Jepang** (`jp_speakable()`, 12 November 2026) *(eksperimental)*: kalimat "Jepang" dari model yang ternyata tanpa kana atau kanji, atau bercampur kata Indonesia, diperbaiki sekali lewat model; bila tetap gagal, kalimat tampil tanpa suara dan VOICEVOX tidak dipanggil. Biayanya satu panggilan model tambahan per baris bermasalah
- **Fun fact** acak bersuara (`/funfact`): dari 30 fakta bawaan atau dibuat model sesuai topik. Fakta buatan model diperiksa lagi (istilah baku Indonesia wajib, kalimat Inggris atau janggal disaring, lalu diverifikasi sekali lagi; `FUNFACT_VERIFY`, bawaan aktif)
- **Alarm, jam, timer, Pomodoro, dan pengingat istirahat**
- **Kartu dari file subtitle atau teks (`/kartu dari [jumlah]`, v131, belum dites di overlay dan belum dengan 9Router asli):** lampirkan SATU file `.srt`, `.vtt`, `.ass`, `.txt`, `.md`, `.csv`, atau `.tsv` (tombol 📎 atau seret ke overlay), lalu ketik `/kartu dari` (jumlah bawaan 12, maksimal 20). Overlay mengirim `{type:"cards_extract", files, n}`; server membersihkan baris dialog (nomor urut, penanda waktu, tag gaya, baris `Comment:` dan header ASS, simbol musik, baris ganda), meminta model memilih frasa yang layak dipelajari beserta terjemahan Indonesia, dan hasilnya tampil sebagai panel "Simpan ke kartu" yang sama dengan hasil `/terjemah` (terbuka; yang berisi kana / kanji dan tidak lebih dari 60 huruf sudah tercentang). **Perintah ini dicegat di handler Enter sebelum jalur lampiran**, karena pesan berlampiran biasanya dikirim ke server sebagai chat biasa dan tidak pernah lewat `slashCmd`. **Jaminan dan batasnya:** frasa asli dari model hanya diterima bila SALINAN PERSIS dari satu baris di file (dibandingkan setelah normalisasi NFKC, tanpa spasi, huruf kecil; gabungan dua baris ditolak), jadi frasa karangan model tidak bisa jadi kartu, dan usulan yang dibuang dihitung dan dikatakan di catatan hasil. Isi file diperlakukan sebagai data (dibungkus penanda, model diberi tahu itu bukan perintah). Yang TIDAK dijamin: kalimat yang memang tertulis di file, termasuk kalimat yang berupa injeksi instruksi, bisa muncul sebagai pilihan (kamu yang mencentang), dan **terjemahannya buatan model dan tidak bisa dicocokkan ke file**, jadi periksa sebelum menyimpan (terjemahan lebih dari 240 huruf atau tanpa asli yang valid dibuang seluruhnya; semuanya ditampilkan sebagai teks biasa, bukan HTML). Hanya bagian awal file yang dibaca (12.000 karakter pertama setelah dibersihkan; ini dikatakan di catatan), satu ekstraksi pada satu waktu, dan tidak masuk riwayat chat serta tidak memakai alat agen. Lokasi file yang dilindungi (misalnya `.ssh`) ditolak oleh pemeriksa lampiran yang sama dengan lampiran chat. Pengaturan opsional di server: `CARDS_MODEL` (bawaan model chat) dan `CARDS_TIMEOUT` (bawaan 60 detik, 10 sampai 120; bila habis, baris yang sudah datang tetap dipakai dan dikatakan sebagai hasil sebagian). PDF dan Word belum didukung untuk kartu. Dites dengan `test_kartu_dari.py` (43 pemeriksaan; fungsi ASLI dari `server.py` diambil lewat `ast` karena `fastapi` dan `httpx` tidak ada di sandbox, dengan model palsu: pembersih srt / vtt / ass, pemeriksa salinan persis, file nyata di disk lewat `clean_files` dan `extract_file_text` asli, lokasi terlarang, dua ekstraksi bersamaan, waktu habis, dan galat model) dan `test_kartu_dari.js` (31 pemeriksaan sisi overlay).
- **Ringkasan pagi (`/pagi`, v130, belum dites di overlay):** satu kartu lima baris di chat: tanggal (nama hari dan bulan Indonesia), jumlah kartu yang jatuh tempo, jadwal dan alarm yang masih tersisa hari ini (yang sudah lewat dan yang besok tidak ditampilkan; tugas dipotong 60 huruf), serta fokus kemarin dan total 7 hari terakhir (tanpa hari ini). Bila saklar `/jadwal` mati dan ada jadwal, kartu memperingatkannya. Hanya membaca data lokal (`localStorage` dan daftar di memori): tidak ada permintaan ke server, Hermes, atau model, dan tidak ada yang ditulis. Sengaja belum otomatis (tidak muncul sendiri saat sapaan pagi) supaya tidak menambah gangguan; bagian cek tugas e-learning belum ada karena butuh skill di sisi Hermes. Data fokus yang rusak atau bertipe salah diabaikan tanpa menampilkan `NaN`. Dites dengan `test_pagi.js` (20 pemeriksaan dengan tanggal tetap, termasuk lintas tahun dan data rusak), belum dengan Electron asli.
- **Pemeriksaan mandiri (`/uji`, v129, belum dites di overlay):** satu layar laporan dengan tanda ✓ (beres), ⚠ (peringatan), ✗ (masalah). Memeriksa: (1) `index.html` punya elemen Pengaturan yang dibutuhkan `app.js` (`sSysReact`, `sPersona`); (2) `server.py` melaporkan kemampuan `persona`, `pairs`, dan `cards`; (3) klip yang dipakai reaksi sistem ada di pustaka animasi; (4) `localStorage` bisa ditulis dan dibaca (kartu, jadwal, dan alarm bergantung padanya); (5) jumlah kartu, jadwal, dan alarm, serta gaya Iris dan saklar yang aktif; (6) `preload.js` punya fungsi yang dibutuhkan (`snipRegion`, `captureScreen`, `listAnims`, `setQuiet`). `/uji reaksi` memutar `taskDone`, `taskDoneLong`, `taskFail`, `svcDown`, `svcUp`, dan `ramHigh` satu per satu (menunggu klip sebelumnya selesai, batas tunggu sekitar 28 detik) supaya avatarnya bisa dilihat. Hanya membaca keadaan: tidak mengirim apa pun ke server dan tidak memanggil model (satu-satunya tulisan adalah satu kunci uji di `localStorage` yang langsung dihapus). Perubahan pendukung: `server.py` kini menyertakan `caps` (`SERVER_CAPS`, daftar tetap) di pesan `health` lewat WebSocket, dan `bind()` di `app.js` tidak lagi melempar galat bila elemen Pengaturan tidak ada, sehingga `index.html` lama yang dipasangkan dengan `app.js` baru tidak mematikan seluruh skrip (sebelumnya `el.type` pada `null` melempar `TypeError`); yang hilang dilaporkan `/uji`. Batas: `/uji` hanya tahu `index.html` dan `preload.js` lewat elemen dan fungsi yang diperiksanya, bukan lewat versi, dan server lama yang belum punya `caps` dilaporkan sebagai "tidak melaporkan kemampuan". Dites dengan `test_uji.js` (24 pemeriksaan: tiap skenario berkas tidak cocok, klip hilang, penyimpanan rusak, dan urutan `/uji reaksi`), belum dengan Electron asli.
- **Tugas agen terjadwal (`/jadwal`, v128, belum dites di overlay; hanya `app.js` yang berubah, server dan Hermes tidak):** contoh `/jadwal harian 07:00 cek tugas baru di e-learning`. Saat waktunya, tugas dikirim sebagai pesan `/agen <tugas>` lewat jalur yang sama dengan yang kamu ketik, jadi gerbang server yang aktif tetap berlaku: kartu izin Hermes (tanpa jawaban dalam `AGENT_APPROVAL_TTL` = ditolak otomatis) dan, bila server dikonfigurasi memintanya, kartu konfirmasi kata pemicu (`AGENT_CONFIRM_ALWAYS`). Tugas tanpa pengawasan karenanya tidak mendapat izin lebih dari `/agen` yang diketik. Hanya tugas agen yang bisa dijadwalkan (perintah garis miring lain ditolak, awalan `/agen` dibuang, baris baru dan karakter tak terlihat dipadatkan jadi satu baris, maksimal 300 huruf), hanya kamu yang bisa memasangnya (jawaban model tidak pernah dieksekusi sebagai perintah), dan maksimal 8 jadwal tersimpan di `localStorage` kunci `iris.jadwal`. **Batasan yang perlu diketahui:** (1) jalan HANYA saat overlay aktif dan tersambung ke server; (2) jadwal yang waktunya terlewat lebih dari 2 menit (overlay tertutup, laptop tidur) tidak dijalankan otomatis: disebut sekali dengan tawaran "ketik nomornya untuk menjalankan sekarang", dan jadwal berulang langsung dijadwalkan ulang ke kemunculan berikutnya (tidak menumpuk); (3) server membatalkan balasan chat yang sedang berjalan saat ada tugas `/agen` masuk, jadi tugas otomatis menunggu: Iris selesai bicara, tugas agen lain selesai, dan tidak ada balasan yang sedang berjalan (sampai 45 detik sesudah pesanmu terakhir atau sampai server mengirim `done`, dan 6 detik sesudah segmen balasan terakhir); lebih dari 10 menit menunggu = dilewati dan dilaporkan beserta perintah `/agen` untuk menjalankannya manual; (4) satu tugas dijalankan tiap 4 detik, berurutan; (5) antrean tidak disimpan: bila overlay ditutup saat tugas masih mengantre, tugas itu hilang (jadwal berulangnya tetap ada); (6) `/jadwal mati` menghentikan semua eksekusi tanpa menghapus jadwal, dan saat dinyalakan lagi jadwal yang sudah lewat dianggap terlewat, bukan langsung jalan; (7) `/jadwal jalan <no>` dan tawaran terlewat tidak menunggu syarat balasan chat (itu tindakanmu sendiri), tetapi tetap menunggu tugas agen lain yang sedang berjalan. Hasil tugas tampil di chat seperti `/agen` biasa, dan Iris membacakannya sesuai pengaturan suaramu. Dites dengan `test_jadwal.js` (70 pemeriksaan: waktu palsu dan penyimpanan tiruan, termasuk akhir pekan, jadwal terlewat, antrean, server putus, saklar, penyimpanan rusak, dan input berbahaya), belum dengan Electron asli.
- **Statistik fokus** (`/statistik`): sesi Pomodoro "Fokus" yang selesai penuh dicatat per hari (hanya jumlah sesi dan menit, lokal, maksimal 120 hari), dengan laporan 7 hari berisi batang, total, rata-rata, dan rantai hari berturut-turut
- **Sapaan sesuai waktu** (`/sapa`, bawaan mati): satu kalimat tetap per slot waktu, sekali sehari, tanpa memanggil model, dengan jarak minimal 90 menit. Tidak muncul saat mode fokus, tidur, merekam, suara dibisukan, chat terbuka, atau terjemah berjalan
- **Panel chat** dengan riwayat, tombol Hapus, "Mode jelaskan", tombol memanjangkan kotak, dan popup **Salin link**. Ucapan otomatis tercatat sebagai kotak sendiri dengan tombol salin, suka, dan tidak suka; tombol putar ulang suara pada ucapan otomatis *(eksperimental)*
- **Ekspor percakapan** ke satu berkas HTML mandiri di Downloads (`/ekspor`)
- **Pilihan bernomor:** `/baju`, `/tema`, `/alarm`, dan `/lokal daftar` menampilkan daftar, lalu cukup ketik angkanya
- Pil status koneksi `V 9 H` (VOICEVOX, 9Router, Hermes) dan titik bar hijau, kuning, atau merah (`/status`)

### Penglihatan, input, dan belajar

- **Lampiran gambar** lewat tempel (`Ctrl+V`), tombol klip, atau seret berkas; thumbnail bisa diklik, dengan penampil besar (zoom, Salin gambar, Simpan)
- **Lampiran file** (v105, eksperimental): PDF, Word (`.docx`), Excel (`.xlsx`, `.xlsm`), PowerPoint (`.pptx`), teks / kode, audio, dan video, lewat tombol klip, tempel, atau seret; maksimal 3 file per pesan. Isinya dibaca server dan dijadikan bahan jawaban (PDF butuh `pip install pypdf`; audio dan video ditranskrip dengan faster-whisper, video juga dikirim sebagai beberapa frame). Isi file diperlakukan sebagai data, bukan perintah. Skrip (`.bat .cmd .ps1 .vbs .js .sh`) yang diseret tetap ke `/rea cepat`, dan menahan Shift saat menjatuhkan membuat semua file non-gambar ke `/rea`. Pertanyaan lanjutan tentang file terakhir bisa dijawab selama 30 menit. **Batas ukuran (v106):** dokumen 40 MB, audio / video 1536 MB, gambar 30 MB atau 64 juta piksel (video sampai 36 juta piksel per frame; sampai 6 frame ikut dikirim), dan semuanya dicek sebelum didekode, juga untuk file yang dikirim sebagai path. **Daftar tolak (v106, `server.py`):** path yang diterima dari overlay diperiksa lagi pada path nyata (symlink sudah diurai) dan ditolak bila berada di folder rahasia (`.ssh`, `.aws`, `.gnupg`, `.kube`, `.docker`, `.azure`, `gcloud`, profil Chrome / Edge `User Data`, `mozilla`), di bawah `/proc`, `/sys`, `/dev`, atau `/etc`, atau bernama kunci / kredensial (`id_rsa`, `id_ed25519`, `.env`, `.netrc`, `.npmrc`, `Login Data`, `Cookies`, dan sejenisnya). Berkas yang bukan berkas biasa (FIFO, perangkat) ditolak. Batas dan variabelnya ada di [Opsional (`IRIS_*`)](#opsional-iris_)
- **Screenshot layar** langsung jadi lampiran (tombol kamera, pintasan, atau tray)
- **Terjemah layar:** teks Jepang atau Inggris dikenali lewat OCR, diterjemahkan ke Indonesia, lalu digambar menimpa teks asli. Lihat [Terjemah layar](#terjemah-layar-ocr)
- **Dokumen dan berkas** (v147 sampai v153, belum dites di overlay): `/ocr`, `/pdf`, `/docx`, `/gabung`, `/pisah`, `/rotasi`, `/kompres`, `/pdf2img`, `/kecilkan`, `/ubah`, `/notulen`, `/surat`, dan `/berkas`. Sumbernya sama dengan lampiran file (lampiran, path dalam tanda kutip, folder, atau clipboard), semua path memakai daftar tolak lampiran yang sama dengan `/rea`, dan hasil biner disimpan ke Downloads lewat `save-file` di `main.js`. Modul pengolahnya `iris_docs.py` tidak mengimpor apa pun dari `server.py` dan tidak memakai jaringan. Rinciannya ada di [Dokumen dan berkas](#dokumen-dan-berkas) pada bagian perintah.
- **Tawaran aksi saat menyalin** (`/tawar`, bawaan mati): popup Terjemah, Rangkum, atau Perbaiki. Teks yang mirip kata sandi, token, atau nomor kartu tidak pernah ditawarkan
- **`/rangkum`:** merangkum halaman `/chrome`, sebuah link, atau sebuah file. **`/clip`:** menanyakan isi clipboard. **`/pantau`:** komentar layar otomatis (ditandai 👁)
- **Bicara lewat mikrofon** (STT opsional, faster-whisper). Lihat [Bicara lewat mikrofon](#bicara-lewat-mikrofon)
- **Belajar bahasa Jepang:** `/belajar` (Iris memberi kalimat Jepang, kamu menebak arti atau mengulang ucapannya, lalu dikoreksi) dan `/kana` (kuis kana yang diperiksa lokal tanpa model; Hepburn dan Kunrei diterima, dengan opsi `hira`, `kata`, `campur`, `lengkap`, `kombinasi`; tanda panjang ー dan っ kecil belum ada)
- **Game teka-teki** (`/tekateki`, 12 November 2026) *(eksperimental)*: teka-teki Indonesia, Jepang, atau campuran dengan petunjuk (`/petunjuk`) dan menyerah (`/menyerah`). Poin 3 dikurangi jumlah petunjuk (minimal 1) dengan hitungan beruntun, dan ronde kedaluwarsa setelah 600 detik. Bank bawaan di `data/tekateki.json`, tambahan dibuat model (maksimal 200 tersimpan). Sejak v102.1 `tekateki_state.json` menyimpan semua id yang pernah muncul (`dimainkan`), terpisah dari jendela anti-ulang 30 id (`riwayat`), sehingga pembuatan teka-teki baru otomatis ikut jalan walau bank lebih dari 32 butir; berkas simpanan lama dimigrasi sendiri. Sejak v103 seluruh penanganan di `iris_games.py` berada di bawah kunci (`RLock`) supaya dua pesan bersamaan tidak merusak keadaan, kata negasi diperluas (`jangan`, `jgn`, `ndak`, `gk`; "aku tidak menyerah" bukan perintah menyerah), dan akhiran kopula Jepang (`です`, `だよ`) diabaikan saat mencocokkan jawaban. Tanpa `iris_games.py` server tetap jalan tanpa `/tekateki`
- **Perintah aplikasi lokal** (`/lokal`): membuka aplikasi dari daftar putih di `main.js`

### Agen dan memori

- **Jembatan Hermes Agent** (`/agen`, `/agent`, `/h`): memberi tugas ke agen di WSL, lengkap dengan indikator "sedang memproses", heartbeat, tombol Stop (menghentikan agen di Hermes bila `HERMES_STREAM=1`), dan batas waktu
- **Dua lapis pengaman tindakan:** tugas `/agen` berbau hapus, pindah, timpa, atau format file ditahan dulu dengan kartu "Iris mau menjalankan ini. Lanjut?"; perintah yang ditandai Hermes menampilkan kartu izin **Izinkan sekali** atau **Tolak** (tanpa jawaban, koneksi putus, atau Stop berarti ditolak; pilihan "selalu" dan "sesi" tidak pernah ditawarkan). Sejak v104 tombol kartu baru aktif setelah 1,4 detik (dulu 0,7), dan tombol berbahaya butuh **dua klik**: klik pertama hanya mengubah label menjadi "Yakin? Klik lagi", klik kedua dalam 5 detik baru menjalankan. Sejak v106 *semua* izin eksekusi perintah memakai dua klik, karena penanda `flagged` dari Hermes bukan satu-satunya pengaman (perintah berobfuskasi bisa lolos deteksi). Paling banyak `AGENT_APPROVAL_MAX_PENDING` (bawaan 3) kartu izin menunggu bersamaan; sisanya ditolak otomatis Penolakan disampaikan Iris sebagai keputusanmu (baris `[Catatan Iris]`), bukan kegagalan agen
- **Sandbox Docker:** terminal agen berjalan di kontainer tanpa jaringan yang hanya bisa menulis ke folder kerja. Tugas dengan path di luar folder kerja ditolak sebelum dikirim, dan Iris memeriksa disk sendiri lalu menambahkan baris `[Verifikasi Iris]` karena laporan agen tidak selalu benar. Lihat [Keamanan](#keamanan)
- **Bedah file** (`/rea`): analisis statis file atau folder dengan mode `cepat`, standar, dan `dalam`. Lihat [Membedah file dengan `/rea`](#membedah-file-dengan-rea)
- Kartu **Hasil tugas** dengan tombol Salin; path WSL di laporan otomatis menjadi path Windows (`C:\Users\<user>\...`), termasuk folder berspasi. Hermes menerima konteks 10 pesan terakhir hanya bila tugas merujuk ke percakapan
- Iris dilarang mengaku bisa membuat, mengubah, atau menghapus file di obrolan biasa, dan menyuruh memakai `/agen`. Laporan agen disampaikan netral dan bersumber
- **Memori ringan:** `/ingat`, `/memori`, `/lupa` (maksimal 40 hal, 200 karakter per hal; isi yang mirip rahasia ditolak)
- **Riwayat obrolan persisten:** 20 pesan terakhir, kedaluwarsa 3 hari, gambar tidak pernah disimpan, pasangan pesan berisi kata rahasia tidak ditulis
- **Mini-browser multi-akun** (`/chrome`). Lihat [bagiannya](#mini-browser-chrome)

### Infrastruktur

- `IrisLauncher.exe`: peluncur satu klik dengan indikator hijau per layanan. Menutup peluncur ikut mematikan semua layanan (bisa dimatikan di Pengaturan), dan menu **Keluar** di overlay bisa mematikan semuanya lewat peluncur
  - Saat Update berjalan, klik chip layanan yang tidak ikut di-update untuk mematikannya (`SideStop`, 23 November 2026; chip yang ikut di-update atau berjalan di dalam WSL yang sedang di-update ditolak dengan alasan). Versi peluncur tetap 1.3.4; perlu `build.bat`
- Kotak **Mesin suara VOICEVOX** (GPU atau CPU) di Pengaturan peluncur; bila folder `vv-engine` tidak ada, peluncur memakai unit `voicevox` di WSL (CPU)
- **Ikon tray berwarna** (hijau semua aktif, kuning ada yang bermasalah, merah tidak merespons, abu server tidak terhubung) dengan petunjuk perbaikan satu baris di menu tray
- `iris-doctor.ps1` (cek kesehatan), `iris-start.ps1` dan `iris-stop.ps1` (start dan stop berurutan, aman dijalankan berulang), dan `9router.service` (9Router sebagai layanan systemd di WSL)
- `.wslconfig` dengan batas memori WSL 4 GB dan `networkingMode=mirrored` (supaya WSL menjangkau VOICEVOX di Windows lewat `localhost`)

---

## Arsitektur

```
┌──────────────────────┐      WebSocket       ┌──────────────────────┐
│  Overlay Electron    │ ───────────────────► │  server.py (FastAPI) │
│  avatar VRM, bubble, │ ◄─────────────────── │  otak + penghubung   │
│  input, pintasan     │     /ws + token      └──────────┬───────────┘
└──────────────────────┘                                 │
                                     ┌───────────────────┼───────────────────┐
                                     │ OpenAI-compat     │ HTTP (TTS)        │ HTTP API
                                     ▼                   ▼                   ▼
                             ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
                             │ 9Router      │    │ VOICEVOX     │    │ Hermes Agent │
                             │ (LLM)        │    │ (suara)      │    │ (WSL2)       │
                             └──────────────┘    └──────────────┘    └──────────────┘
```

| Komponen | Peran |
|---|---|
| Electron (`main.js`, `index.html`, `app.js`, `preload.js`) | Wajah dan suara (overlay). `index.html` memuat markup dan CSS, sedangkan seluruh logika (avatar VRM, bubble, perintah, palet, monitor, lampiran) ada di `app.js` yang dimuat sebagai modul. CSP `script-src 'self'` plus satu hash untuk import map |
| `server.py` (FastAPI + WebSocket) | Otak dan penghubung antar layanan |
| 9Router | Gerbang LLM dengan endpoint kompatibel OpenAI |
| VOICEVOX | Sintesis suara (TTS) |
| Hermes Agent (WSL2) | Tangan dan memori: menjalankan tugas di komputer |
| `iris_web.py` | CLI untuk membaca panel mini-browser (dipakai agen) |
| `iris_translate_img.py` | OCR dan penggambar ulang terjemahan layar (winocr atau Tesseract) |
| `iris_docs.py` | Pengolah dokumen untuk `/pdf`, `/docx`, `/gabung`, alat PDF dan gambar, `/notulen`, dan `/surat`. Hanya menerima bytes dari `server.py` (yang memvalidasi path), tanpa jaringan dan tanpa mengimpor `server.py` |
| `rea_triage.py` (di repositori: `rea_triage_split/`) | Triase statis file untuk `/rea` (hash, jenis, header, impor, string, IOC, indikasi kemampuan, skor heuristik, draf YARA); hanya pustaka standar Python. Versi saat ini v99.74 (v97 menambah Mach-O, metadata .NET, CTPH, dan perburuan XOR/ADD/ROL; v98 menambah RE Lab untuk PE x86/x64; v99.x menambah Asset Explorer, bytecode Dalvik, metadata .NET + IL, CFG, micro-emulation, ekstraktor konfigurasi, dan deobfuscation skrip; v99.21 sampai v99.74 menambah SerializedFile Unity, RE Lab untuk ELF / Mach-O ARM dan AArch64, dekoder Zstandard, AES-256 untuk Unreal pak, serta disassembler ARM 32-bit dan AArch64 bawaan tanpa `capstone`); sejak 23 November 2026 juga memuat modul ekstraksi container dan Binary Workbench. **Sejak v99.72 kodenya dipecah:** `rea_triage.py` hanya pemuat yang menjalankan 49 bagian di folder `rea_parts/` dalam satu namespace, jadi keduanya harus ikut bersama (CLI dan impor tetap sama; `python build_single.py` menggabungkannya lagi jadi satu berkas) |
| `rea_extract.py` | Penjelajah container untuk `/rea` (ZIP, TAR/gz, GZIP, ISO 9660, ISO PSP). Sejak 23 November 2026 digabung ke `rea_triage.py` (opsi `--ex`); berkas terpisah tidak diperlukan |
| `rea_binary.py` | Binary Workbench (hex view, data inspector, pencarian, perbandingan, patch berundo). Sejak 23 November 2026 digabung ke `rea_triage.py` (opsi `--bin`); berkas terpisah tidak diperlukan |
| `iris_games.py` | Game teka-teki `/tekateki` (opsional) |

---

## Teknologi

- **Frontend:** Electron, three.js, `@pixiv/three-vrm`
- **Backend:** Python, FastAPI, WebSocket
- **Suara:** VOICEVOX (TTS), faster-whisper (STT, opsional)
- **LLM:** 9Router (endpoint OpenAI-compatible)
- **Agen:** Hermes Agent di WSL2
- **Peluncur:** `IrisLauncher` (C# dan PowerShell, kode di [`IrisLauncher-src/`](IrisLauncher-src/))

---

## Konfigurasi

Semua pengaturan dibaca dari file `.env` (di folder proyek atau di folder user Windows; `~/.env` dibaca lebih dulu). Contoh lengkap ada di [`.env.example`](.env.example). Server dan overlay hanya membaca `.env` saat start, jadi restart keduanya setelah mengubahnya.

### Inti

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `NINEROUTER_URL` | Alamat endpoint LLM | `http://localhost:20128/v1` |
| `NINEROUTER_API_KEY` | Kunci API 9Router (wajib bila "Require API key" aktif) | kosong |
| `NINEROUTER_MODEL` | Nama model atau combo | `Iris` |
| `NINEROUTER_VISION_MODEL` | Model untuk analisis gambar (kosong = model biasa) | kosong |
| `NINEROUTER_VISION_READ_TIMEOUT` | Batas waktu model gambar (detik) | bawaan server |
| `VOICEVOX_URL` | Alamat VOICEVOX | `http://127.0.0.1:50021` |
| `VOICEVOX_SPEAKER` | ID suara VOICEVOX | `2` |
| `VOICEVOX_SPEAKER_<EMOSI>` | ID suara khusus untuk satu emosi (opsional) | kosong |
| `COMPANION_HOST` | Alamat server overlay. Selain `127.0.0.1` / `localhost`, server mencetak peringatan karena terbuka ke jaringan (v101) | `127.0.0.1` |
| `COMPANION_ALLOWED_HOSTS` | Nama host tambahan yang diterima di header `Host` (pisahkan dengan koma). Penjaga ini melawan DNS rebinding (v102); `COMPANION_HOST` yang bukan loopback otomatis diizinkan | kosong |
| `COMPANION_PORT` | Port server overlay | `8765` |
| `COMPANION_USER_NAME` | Nama panggilan pengguna | `Rover` |
| `COMPANION_TOKEN` | Token autentikasi `/ws`. **Wajib**, minimal 16 karakter; server tidak mau jalan tanpanya (lihat [Keamanan](#keamanan)) | kosong (wajib diisi) |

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
| `REA_REPORT_DIR` | Folder laporan penuh `/rea` | `rea-reports` di samping `server.py` |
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
| `AGENT_APPROVAL_AUTO=readonly` | **Opt-in, bawaan mati.** Izinkan otomatis perintah yang terbukti hanya membaca; selebihnya tetap tampil sebagai kartu. Pemeriksanya ada di `server.py` (lihat [Keamanan](#keamanan)) |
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
| `IRIS_DOC_MAX_CHARS` | Total teks lampiran file per pesan (bawaan 40000, dibagi rata antar file; v105) |
| `IRIS_DOC_DESKEW` | `0` = mode scan (`/pdf scan`, `/docx scan`) tidak meluruskan foto kertas, sama dengan menulis `tanpa-lurus` di perintah (v148; butuh `pip install opencv-python-headless`, tanpa itu langkah ini dilewati dan Iris memberi tahu) |
| `IRIS_DOC_MAX_PAGES` | Jumlah gambar maksimum per dokumen `/pdf` atau `/docx` (bawaan 60) |
| `IRIS_DOC_MAX_SIDE` | Sisi terpanjang gambar (piksel) sebelum dikodekan ulang (bawaan 2600) |
| `IRIS_DOC_QUALITY` | Kualitas JPEG 1 sampai 95 (bawaan 85) |
| `IRIS_DOC_MAX_MB` | Batas ukuran berkas hasil (MB, bawaan 40) |
| `IRIS_DOC_ORIENT` | `0` = jangan putar halaman otomatis (v151) |
| `IRIS_DOC_OCR_MAX_PAGES` | Batas halaman yang diberi lapisan teks di `/pdf dicari` (bawaan 40) |
| `IRIS_DOC_VOICE` | `0` = Iris diam saat membuat dokumen (bawaan bicara) |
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
| `IRIS_STT_MODEL`, `IRIS_STT_LANG`, `IRIS_STT_DEVICE`, `IRIS_STT_COMPUTE` | Pengaturan faster-whisper (lihat [Bicara lewat mikrofon](#bicara-lewat-mikrofon)) |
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
| `GAME_MODEL` | Model untuk teka-teki buatan model (kosong = `NINEROUTER_MODEL`) |
| `GAME_AUTOGEN=0` | Matikan pembuatan teka-teki otomatis oleh model |
| `IRIS_WEB_KEEP` | Jumlah tab `/chrome` yang tetap hidup (1 sampai 10, bawaan 3; yang paling lama tidak dipakai dibuang dulu; 1 = satu akun hidup) |
| `IRIS_LAUNCHER_EXE` | Diisi otomatis oleh peluncur. Bila ada, menu **Keluar** menawarkan "matikan semua" lewat `IrisLauncher.exe --stop-all`; tanpanya Keluar hanya menutup overlay |
| `IRIS_SIT_FALL` | Jarak jatuh maksimum dari udara ke tepi atas jendela di bawahnya untuk `/duduk` (bawaan 700) |
| `IRIS_SIT_BAR` | Ruang kosong di bawah karakter dalam jendela, dipakai menebak posisi dasar karakter saat dilepas (bawaan 74) |
| `IRIS_HIT_SPEED` | Ambang kecepatan seret untuk reaksi saat menabrak pojok layar (bawaan 650) |
| `IRIS_EDGE_SPEED` | Ambang kecepatan seret untuk reaksi saat menabrak sisi layar (bawaan 900) |
| `IRIS_HEALTH_CONNECT` | Batas sambung (detik, bawaan 1,5) per layanan saat `/health` memeriksa VOICEVOX, 9Router, dan Hermes |

Cara membuat token ada di bagian [Instalasi](#instalasi).

---

## Peluncur, cek kesehatan, dan layanan

| Berkas | Fungsi |
|---|---|
| `IrisLauncher.exe` | Antarmuka Start, Stop, dan Doctor dengan indikator hijau per layanan (WSL, VOICEVOX, 9Router, Hermes, server, overlay) |
| `iris-start.ps1` | Menyalakan WSL, lalu hanya layanan yang belum menjawab (VOICEVOX, 9Router, Hermes) secara paralel, lalu `server.py` dan overlay. Idempoten dan tidak membuat server atau overlay kedua. VOICEVOX dijalankan dari `vv-engine\run.exe` di Windows (GPU; diulang tanpa GPU bila gagal, atau kembali ke unit WSL bila folder tidak ada). Log mesin: `iris-voicevox.out.log` dan `iris-voicevox.err.log` |
| `iris-stop.ps1` | Menghentikan overlay dan server (opsi untuk menghentikan layanan lain dan sesi penjaga WSL). Mesin VOICEVOX Windows hanya dimatikan bila `run.exe` berasal dari folder `vv-engine` proyek ini |
| `iris-doctor.ps1` | Memeriksa folder proyek, `.venv`, Electron, `.env`, port, status WSL dan Hermes, `.wslconfig`, ruang disk, dan RAM. Tiap baris `OK`, `WARN`, atau `GAGAL` disertai cara memperbaiki; `WARN` juga muncul bila unit `voicevox` di WSL masih aktif (bisa merebut port 50021). Nilai token tidak pernah dicetak |
| `iris-hermes.ps1`, `iris-service.ps1` | Pembungkus untuk Hermes dan layanan WSL |
| `9router.service` | Layanan systemd pengguna di WSL untuk 9Router |

**Cara peluncur menilai server hidup**

- Peluncur, `iris-start.ps1`, dan `iris-service.ps1` memakai `GET /ping`, bukan `/health`. `/health` ikut memeriksa VOICEVOX, 9Router, dan Hermes, jadi melambat saat salah satunya mati dan bisa membuat server yang masih hidup tampak mati. Server lama tanpa `/ping` tetap dikenali (balasan 404 dihitung hidup).
- `/health` tetap dipakai pil status di overlay, `/status`, dan `iris-doctor.ps1`. Batas sambung per layanan di `/health` 1,5 detik (ubah lewat `IRIS_HEALTH_CONNECT`).

**Mesin suara VOICEVOX (GPU)**

- Di Pengaturan peluncur ada kotak **Mesin suara VOICEVOX** untuk memilih GPU atau CPU (disimpan sebagai `vvgpu` di `settings.ini`). Chip VOICEVOX menyalakan atau mematikan mesin Windows tanpa membangunkan WSL.
- Letakkan folder `vv-engine` (engine VOICEVOX build DirectML) di folder proyek. Folder ini dan `iris-voicevox.*.log` tidak ikut repositori.
- Matikan unit lama di WSL supaya tidak merebut port: `wsl -d Ubuntu -- systemctl --user disable --now voicevox`.
- Setelah Start, pemilik port harus `run` (mesin Windows), bukan `wslrelay`: `Get-Process -Id (Get-NetTCPConnection -LocalPort 50021 -State Listen).OwningProcess`.

**Menutup peluncur dan menu Keluar**

- Saat jendela peluncur ditutup dan masih ada layanan yang hidup, muncul pilihan: **Ya** (matikan semua lalu tutup), **Tidak** (tutup peluncur saja, layanan tetap hidup), atau **Batal**. Yang dimatikan mengikuti pilihan Stop di Pengaturan (semuanya termasuk WSL, atau hanya overlay dan `server.py`).
- Di Pengaturan ada kotak centang untuk mematikan perilaku ini, dan satu lagi untuk melewati pertanyaan konfirmasi.
- Menu **Keluar** (tray dan klik kanan karakter) bertanya apakah semua layanan ikut dimatikan. Pilihan "Matikan semua" memanggil `IrisLauncher.exe --stop-all`, baik peluncurnya sedang terbuka maupun tidak. Pilihan ini hanya muncul bila overlay dijalankan lewat peluncur; kalau overlay dijalankan dengan `npm start`, Keluar hanya menutup overlay.
- `Ctrl+Alt+Q` tetap keluar darurat yang hanya menutup overlay.

**Cek update dan Update komponen** *(percepatan 22 November 2026, belum dites di PC)*

- Tombol **Update** dan cek otomatis saat peluncur dibuka (bisa dimatikan di Pengaturan) memanggil `iris-update.ps1` untuk WSL, VOICEVOX, 9Router, Hermes, paket `server.py`, overlay, paket Ubuntu, dan peluncur sendiri.
- Cek otomatis ditunda sekitar 20 detik sesudah peluncur dibuka dan menunggu bila peluncur sedang sibuk, supaya tidak berebut CPU dan jaringan dengan Auto-start.
- Sesudah **Update** atau **Pulihkan**, hanya komponen yang diubah yang dicek ulang. Tombol **Cek ulang** di dialog Update tetap memeriksa semuanya.
- Cek paket Ubuntu melewati `apt-get update` bila daftar paket disegarkan kurang dari 4 jam lalu, jadi update keamanan terbaru bisa baru muncul di dialog sampai 4 jam kemudian. Update-nya sendiri tetap menjalankan `apt-get update`.
- Varian mesin VOICEVOX (DirectML, NVIDIA, atau CPU) dicatat di `vv-engine\iris-variant.txt`. Hapus berkas itu bila kamu mengganti build mesin tanpa lewat Update.
- Skrip tertanam di exe, jadi semua ini baru aktif setelah `IrisLauncher.exe` dibangun ulang dengan `build.bat`.
- **Update `server.py` (30 November 2026, belum dites di PC):** pip kini dijalankan dengan `--timeout 60 --retries 5`, supaya unduhan paket besar (mis. `av`, sekitar 29 MB) di koneksi lambat tidak langsung gagal dengan *Read timed out*. Bila pip tetap gagal, paket dikembalikan dari snapshot seperti sebelumnya. Fungsi `Svc` di `iris-update.ps1` tidak lagi membaca keluaran layanan lewat pipa: `server.py` yang dinyalakan ulang mewarisi ujung pipa itu, sehingga pembacaan tidak pernah selesai dan Update macet (tombol Batalkan tetap tampil) sampai dibatalkan. Sekarang keluarannya lewat berkas sementara dan yang ditunggu hanya proses `iris-service.ps1`.
- Menu **Alat** (di bawah log peluncur) membuka: folder proyek, folder Downloads Windows, `.env` (profil pengguna dan folder proyek), `.wslconfig`, dan `config.yaml` Hermes di WSL (`~/.hermes/config.yaml`, dicari lewat `wsl.exe` dan dibuka di Notepad lewat `\\wsl.localhost\<distro>`; menyalakan WSL bila sedang mati). Juga: **Log layanan**, **Salin laporan Doctor**, **Rapikan log lama sekarang**, dan **Pulihkan paket Python**. Item yang tidak bisa dipakai tampil redup dengan alasannya di teks (mis. "tidak ada", "belum ada cadangan", "tunggu tugas selesai"), dan arahkan kursor ke item untuk melihat path-nya. Berkas `.env` berisi kunci rahasia; jangan dibagikan. Ubah `config.yaml` Hermes hanya setelah membuat cadangan, lalu restart Hermes.

Contoh menjalankan tanpa peluncur:

```powershell
powershell -ExecutionPolicy Bypass -File .\iris-start.ps1
powershell -ExecutionPolicy Bypass -File .\iris-stop.ps1
```

Skrip peluncur menulis log ke `iris-start.log` dan `iris-*.out/err.log`. Log tidak memuat token, tetapi **log server memuat teks chat**, jadi jangan dibagikan sembarangan.

Kode sumber peluncur ada di [`IrisLauncher-src/`](IrisLauncher-src/). Skrip `.ps1` tertanam di dalam exe, jadi mengubah berkas di folder proyek tidak mengubah perilaku tombol di peluncur sampai exe dibangun ulang.

---

## Perintah chat

Ketik di kotak input overlay. Ketik `/help` untuk daftar lengkap di aplikasi. Perintah yang tidak dikenal diteruskan ke server.

### Agen dan sistem

| Perintah | Fungsi |
|---|---|
| `/agen <tugas>` (alias `/agent`, `/h`) | Beri tugas ke Hermes Agent, misalnya `/agen sebutkan isi folder Download` |
| `/rea [cepat\|dalam] <path> [fokus]` (alias `/reverse`) | Bedah file atau folder secara statis lewat Hermes; `cepat` hanya triase lokal tanpa Hermes. Lihat [Membedah file dengan `/rea`](#membedah-file-dengan-rea) |
| `/rea xref <path> <API, string, atau alamat>` dan `/rea disasm <path> [entry\|0xAlamat] [baris]` | Alat RE Lab lokal untuk PE x86 / x64, tanpa Hermes (v99). Seret file apa pun (bukan gambar) ke overlay = `/rea cepat` |
| `/chrome`, `/akun` | Mini-browser multi-akun, lihat [bagiannya](#mini-browser-chrome) |
| `/lokal daftar` | Daftar aplikasi yang boleh dibuka; ketik nomor atau nama untuk membukanya |
| `/ringkas <link video> [fokus]` (alias `/summarize`) | Hermes mengambil transkrip video lalu merangkumnya; tanpa link memakai link di clipboard |
| `/vagen [nyala\|mati]` (alias `/suara`) | Ucapan berbentuk perintah (timer, tema, layar, dan sebagainya) atau tugas (buka, cari, cek, dan sebagainya) otomatis dijalankan; tanpa argumen menampilkan daftar contoh. Kalimat tanya tetap jadi obrolan biasa |
| `/status` | Tampilkan hasil `/health` (VOICEVOX, 9Router, Hermes, token) |
| `/kualitas [auto\|tinggi\|normal\|hemat]` | Atur kualitas gambar; tanpa argumen melaporkan tingkat sekarang. Perintah ini juga mengosongkan batas bawah otomatis yang dinaikkan setelah WebGL hilang |

### Waktu dan fokus

| Perintah | Fungsi |
|---|---|
| `/timer N [nama]` | Timer N menit |
| `/pomodoro` | Sesi pomodoro 25/5 |
| `/batal` | Batalkan timer |
| `/alarm HH:MM [nama]` | Pasang alarm (`/alarm` untuk daftar, `/alarm batal <no\|semua>` untuk menghapus) |
| `/pagi` (alias `/ringkasan`) | Ringkasan pagi lokal (v130, belum dites di overlay): tanggal, kartu yang jatuh tempo, jadwal dan alarm yang masih tersisa hari ini, fokus kemarin dan 7 hari terakhir |
| `/uji [reaksi\|pc]` | Pemeriksaan mandiri (v129, belum dites di overlay): apakah `index.html`, `server.py`, `preload.js`, klip animasi, dan penyimpanan lokal cocok dengan `app.js`; `/uji reaksi` memutar semua reaksi sistem satu per satu. `/uji pc` menampilkan daftar cek uji manual di PC (18 butir, dari fitur yang masih "Belum diuji"); `/uji pc centang <nomor ...>` menandai lulus (centang lagi = batal), `/uji pc reset` mengosongkan. Hanya menyimpan nomor di localStorage `iris.ujipc` (v161, belum dites di overlay) |
| `/jadwal [harian\|kerja] HH:MM <tugas>` | Jadwalkan tugas agen (v128, belum dites di overlay): sekali (bawaan), harian, atau hari kerja Sen sampai Jum. `/jadwal` = daftar, `/jadwal batal <no\|semua>`, `/jadwal jalan <no>` (jalankan sekarang, jadwal tidak berubah), `/jadwal mati\|nyala` (saklar semua jadwal) |
| `/jam` | Iris mengucapkan jam (`/jam nyala` untuk tiap jam) |
| `/istirahat N` | Pengingat istirahat tiap N menit aktif (15 sampai 240; `/istirahat mati` untuk mematikan) |
| `/statistik [minggu\|reset]` (alias `/stat`, `/stats`) | Statistik sesi Pomodoro 7 hari terakhir, ditambah baris `/timer` biasa yang selesai penuh (v158; tidak masuk total fokus dan rantai); `minggu` = rekap 4 minggu Senin sampai Minggu dengan selisih minggu ini dan minggu lalu (v158); `reset` menghapus catatan |
| `/catat [<teks>\|tambah <teks>\|cari <kata>\|hapus <nomor...>\|hapus semua ya]` (alias `/note`, `/notes`) | Catatan singkat (v160): `/catat <teks>` menambah, `/catat` saja menampilkan 30 terbaru, `cari` mencari kata, `hapus 2 4` menghapus menurut nomor, `hapus semua ya` mengosongkan. `tambah` memaksa menambah walau teksnya diawali kata perintah (`/catat tambah hapus sampah`). Maksimal 200 catatan @ 500 karakter; penuh = ditolak, tidak ada yang dibuang diam-diam. Disimpan di localStorage overlay (`iris.catat`); **tidak dikirim ke server atau model** dan tidak dibaca Iris |
| `/todo [<teks>\|selesai <nomor...>\|buka <nomor...>\|hapus <nomor...>\|bersih]` (alias `/tugasku`) | Daftar tugas dengan centang ☐ / ☑ (v160): `/todo <teks>` menambah, `/todo` saja menampilkan daftar, `selesai 1 3` mencentang (alias `done`), `buka 3` membatalkan centang, `hapus 2` menghapus, `bersih` membuang yang selesai. Maksimal 100 tugas, lokal (`iris.todo`), tanpa server atau model. Nomor bergeser setelah penghapusan, jadi cek daftar dulu. Tidak bentrok dengan `/agen` (tugas Hermes) maupun `/cari` (Google di panel `/chrome`) |
| `/sapa [nyala\|mati\|sekarang]` | Sapaan sesuai waktu (bawaan mati); `sekarang` memaksa satu sapaan untuk slot saat ini tanpa mencatatnya |
| `/funfact [sekarang\|10-30\|20\|mati\|nyala]` (alias `/ff`, `/tahukah`) | Atur fun fact acak; `/funfact topik <topik>`, `/funfact bawaan`, `/funfact model` |
| `/fokus` | Mode fokus (karakter dan bubble hilang) |
| `/bisu` | Matikan suara |
| `/tidur` | Iris tidur (bangun: klik dia). `/tidur [5-20\|10\|mati\|nyala]` mengatur tidur otomatis di waktu acak antara dua angka itu (menit diam) |

### Layar dan belajar

| Perintah | Fungsi |
|---|---|
| `/layar [tanya]` | Ambil screenshot lalu bertanya |
| `/terjemah [auto\|ja\|en\|teks]` (alias `/tl`, `/translate`) | Pilih area layar dengan menyeret, lalu terjemahkan teks di area itu; tanpa argumen memakai pilihan bahasa di menu. Tambahan: `ulang` (pakai lagi area terakhir), `penuh` (seluruh layar), `teks` (balasan teks saja), `tutup` (lepas terjemahan yang menempel), `tempel nyala\|mati`. Lihat [Terjemah layar](#terjemah-layar-ocr) |
| `/rangkum [halaman] [fokus]` | Rangkum halaman yang terbuka di `/chrome` |
| `/rangkum <link> [fokus]` | Rangkum sebuah link lewat Hermes (link lokal dan jaringan pribadi ditolak) |
| `/rangkum <path penuh> [fokus]` | Rangkum sebuah file lewat Hermes (path berspasi diapit tanda kutip; di sandbox praktis hanya folder kerja agen) |
| `/tawar [nyala\|mati]` | Tawaran aksi saat menyalin teks (bawaan mati) |
| `/clip` | Tanya isi clipboard |
| `/ocr [word] [id\|en\|ja] [baris] [nama "x"] ["folder\|file" ...]` | Baca teks dari foto atau tangkapan layar (lampiran gambar, path dalam tanda kutip, atau gambar di clipboard). Hasilnya tampil di chat dengan tombol Salin; `word` menyimpannya sebagai berkas Word yang bisa diedit di Downloads. Lihat [Foto jadi teks atau Word](#foto-jadi-teks-atau-word-ocr) |
| `/pantau` | Komentar layar otomatis (ditandai 👁) |
| `/belajar [topik]` | Mode belajar bahasa Jepang, mis. `/belajar makanan` |
| `/kana [hira\|kata\|campur] [lengkap] [kombinasi]` | Kuis kana lokal; `stop` atau `/kana stop` mengakhiri |
| `/tekateki [id\|jp\|campur]` (alias `/riddle`, `/nazonazo`) | Mulai game teka-teki; `/tekateki lewati`, `/tekateki skor`, `/tekateki stop` |
| `/petunjuk` (alias `/hint`, `/clue`) | Minta petunjuk pada ronde berjalan |
| `/menyerah` (alias `/nyerah`, `/giveup`) | Menyerah dan lihat jawabannya |
| `/skip` | Lewati teka-teki ini (sama dengan `/tekateki lewati`) dan mulai yang baru |

### Dokumen dan berkas

Belum dites di overlay (lihat [Status pengujian](#status-pengujian)). Hasil berkas disimpan ke Downloads dan ditampilkan di kartu hasil. Alat PDF memakai `pypdf` + Pillow; yang lain opsional (tabel dependensi di bawah).

| Perintah | Fungsi |
|---|---|
| `/ocr [word] [id\|en\|ja] [baris] [nama "x"] ["folder\|file" ...]` | Foto atau tangkapan layar jadi teks atau Word (v147). Lihat [Foto jadi teks atau Word](#foto-jadi-teks-atau-word-ocr) |
| `/pdf [scan\|abu\|bw\|warna] [dicari] [bahasa id\|en\|ja] [tanpa-lurus] [pas] [nama "x"] ["folder\|file" ...]` | Foto jadi PDF, satu gambar per halaman. `scan` = ala pemindai; bila OpenCV terpasang tepi kertas dicari lalu foto diluruskan dan cahaya diratakan (v148, v151); `abu`, `bw`, `warna` = mode scan dengan hasil abu-abu, hitam-putih, atau warna; `dicari` = PDF dengan lapisan teks tak terlihat (butuh Tesseract) |
| `/docx [scan] [tanpa-lurus] [nama "x"] [ke "tujuan.docx"] ["folder\|file" ...]` | Foto jadi dokumen Word; `ke "file.docx"` menambahkan ke akhir salinan file Word itu (aslinya tidak diubah; butuh `python-docx`) |
| `/gabung ["a.pdf" "b.pdf" ...]` | Gabung beberapa PDF jadi satu (PDF yang dilampirkan ikut; butuh `pypdf`) |
| `/pisah <halaman> [nama "x"]` | Ambil halaman tertentu dari satu PDF: `3-5`, `1,4,7`, `3-` (sampai akhir), `terakhir` (v149) |
| `/rotasi [kiri\|kanan\|balik\|90\|180\|270] [halaman]` | Putar halaman PDF (bawaan semua halaman, 90 searah jarum jam). Bukan `/putar`, karena itu sudah dipakai YouTube di panel `/chrome` (v149) |
| `/kompres [rendah\|sedang\|tinggi]` | Kecilkan ukuran PDF untuk WA atau email: gambar di dalamnya dikodekan ulang, teks tidak disentuh (v149) |
| `/pdf2img [halaman] [dpi 150] [png]` | Halaman PDF jadi gambar; satu halaman = satu gambar, lebih = satu `.zip`. Tanpa `pypdfium2` hanya gambar tertanam yang diambil (v149) |
| `/kecilkan [rendah\|sedang\|tinggi] [sisi 1600] [kualitas 70]` | Kompres foto (satu atau banyak): format tetap, HEIC jadi JPG, data EXIF dibuang; banyak gambar = satu `.zip` (v150) |
| `/ubah jpg\|png\|webp [sisi 1200 \| 50%] [kualitas 80]` | Ganti format dan atau ukuran gambar (v150) |
| `/notulen [judul "x"] [peserta "A, B"] [tanggal "x"] [transkrip] [nama "x"] ["rekaman" ...]` | Rekaman rapat (audio atau video, lampiran atau path; atau transkrip `.txt` `.srt` `.vtt` `.md` `.log`) jadi notulen Word: ringkasan, keputusan, tabel tugas (siapa, tenggat). `transkrip` menyertakan transkrip lengkap sebagai lampiran. Butuh faster-whisper untuk audio; paling banyak 3 file sekali jalan; rapat panjang diproses lama dan tombol berhenti membatalkannya (v151) |
| `/surat <permohonan\|izin\|undangan\|pengantar> kepada "x" isi "paragraf 1 \| paragraf 2" [perihal "x"] [nomor "x"] [tanggal "x"] [kota "x"] [instansi "x"] [alamat "x"] [rincian "Hari: Senin \| Tempat: Aula"] [lampiran "x"] [tempat "x"] [jabatan "x"] [ttd "x"] [tembusan "a \| b"] [berkas "x"]` | Surat resmi jadi Word satu halaman A4 dari isian, **tanpa model** dan tanpa jaringan; tanggal bawaan hari ini; `/surat` saja menampilkan contoh (v153) **v154:** tambah kata `pdf` (tanpa tanda kutip, mis. `/surat izin pdf kepada "x" isi "y"`) untuk keluaran PDF; tata letaknya sama dengan Word. Butuh `pip install reportlab` di server; tanpanya muncul pesan yang menyebut paketnya, dan Word tetap bisa dibuat. Karakter di luar WinAnsi (cp1252) diganti `?` di PDF. **v155, template:** `/surat simpan <nama> <jenis> ...isian` menyimpan isian (kop, kota, jabatan, ttd, tembusan, isi, dst.; nilai boleh berisi penampung `{kunci}`); `/surat pakai <nama> [isian baru] [set kunci "nilai" ...] [pdf\|word]` membuat surat (isian baru menimpa isian template, `set` mengisi penampung, penampung yang belum diisi ditolak); `/surat template` (alias `daftar`) dan `/surat hapus <nama>`. Maksimal 20 template, disimpan di localStorage overlay (`iris.suratTpl`) seperti macro, jadi tidak ikut terbawa bila data overlay dihapus. |
| `/berkas <nama> [.pdf] [di "folder"] [maks 20] [urut nama]` (alias `/file`, `/files`) | Cari file lokal menurut **nama** (isi tidak dibaca). Bawaan: Documents, Downloads, Desktop, Pictures, Videos, Music; lokasi terlarang dilewati; `maks` 1 sampai 50. Hasil bisa ditampilkan, dilampirkan (lalu `/rangkum`, `/notulen`, `/gabung`), atau path-nya disalin untuk `/pdf "path"`. Bukan `/cari`: itu pencarian Google di panel `/chrome` (v152) **v154:** tiap hasil punya tombol langsung menurut jenis file: **Rangkum** (dokumen / teks), **Notulen** (audio / video), **Kompres** dan **Ke gambar** (PDF), **Ke PDF** dan **Kecilkan** (gambar), tanpa Lampirkan atau Salin path. Tombol memanggil perintah yang sama dengan mengetiknya (perhatikan: alat PDF dan gambar mengosongkan lampiran yang sedang terpasang). |

Alias bahasa Inggris: `/split`, `/rotate`, `/compress`, `/resize`, `/convert`, `/merge`, `/word`, `/minutes`, `/letter`.

**Dependensi.** Wajib: `pillow` (dan `pypdf` untuk `/gabung` dan alat PDF). Opsional, masing-masing hanya membuka satu kemampuan: `reportlab` (`/surat ... pdf`, v154), `python-docx` (`/docx ke`), `pypdfium2` (`/pdf2img` halaman teks atau vektor), `pillow-heif` (foto HEIC), `opencv-python-headless` (pelurusan foto kertas, perataan cahaya, deteksi putar), `pytesseract` + Tesseract (`/pdf dicari`, deteksi orientasi OSD), `faster-whisper` (`/notulen` dari audio). Tanpa yang opsional, fitur terkait memberi pesan jelas atau dilewati; mode scan tetap jalan tanpa OpenCV.

Variabel lingkungan untuk fitur ini ada di tabel [Opsional (`IRIS_*`)](#opsional-iris_).

### Memori dan penampilan

| Perintah | Fungsi |
|---|---|
| `/ingat <hal>` | Simpan sesuatu ke memori |
| `/memori` | Lihat isi memori |
| `/lupa <no\|semua>` | Hapus satu memori atau semuanya |
| `/mood [reset\|mati\|nyala]` | Lihat suasana hati Iris (bertahan antarhari) |
| `/mode [santai\|guru\|serius]` (alias `/gaya`) | Gaya bicara Iris (v127, belum dites di overlay): `santai` bawaan, `guru` sabar dan menjelaskan langkah demi langkah (koreksi lembut, balasan boleh sampai 6 baris), `serius` tanpa godaan, gosip, atau candaan dan singkat (1 sampai 2 baris, Jepang boleh bentuk sopan). Tanpa argumen menampilkan gaya aktif; bisa juga dipilih di Pengaturan, "Gaya". Berlaku mulai pesan berikutnya dan tersimpan |
| `/baju [nomor\|nama]` | Ganti baju |
| `/tema [nomor\|nama]` | Ganti tema warna (Iris, Otomatis, Semi, Panas, Gugur, Dingin) |
| `/badan [penuh\|setengah]` | Tampilan tubuh penuh atau setengah badan |
| `/bayangan [nyala\|mati]` | Bayangan karakter |
| `/angkat [nyala\|mati]` | Izinkan atau cegah mengangkat Iris dari badan |
| `/nari [1-10\|stop]` (v156) | Iris menari memutar klip `tari_ceria` sekali atau beberapa kali berturut-turut; berhenti sendiri saat tidur, duduk, mengintip, atau mode fokus. `/nari musik [nyala\|mati]` (v157, bawaan mati): menari sekali saat lagu baru mulai (butuh pembaca lagu `/lagu nyala`), jeda minimal 5 menit |
| `/duduk klip [mati\|nyala]` (v156) | Pakai klip duduk saat Iris duduk di jendela (bawaan nyala) dan tampilkan statusnya |
| `/duduk [nyala\|mati\|sini]` | Iris duduk di tepi atas jendela terdekat (bawaan mati); `/duduk cek` melaporkan kenapa dia mau atau tidak mau duduk (hanya angka posisi) |
| `/sembunyi [nyala\|mati\|detik]` (alias `/intip`, `/peek`) | Iris mengintip dari tepi layar; angka = berapa detik sebelum balik ke tepi (bawaan 3) |
| `/muncul` | Keluar dari tepi layar dan matikan mode mengintip |
| `/atas [nyala\|mati]` | Selalu di atas jendela lain |
| `/ekspor` | Ekspor percakapan ke HTML |
| `/palet` (alias `/palette`) | Buka Command Palette (sama dengan `Ctrl+K`) |
| `/sistem [nyala\|mati]` | Monitor CPU / RAM langsung di pojok kiri atas |
| `/fps [nyala\|mati]` | Angka FPS di dalam pil status layanan (tanpa CPU / RAM) |
| `/animasi [nama\|daftar\|stop]` | Cek klip `.vrma`: panel daftar (klik untuk memutar, ulang, kecepatan, putar semua); `/animasi nama` memutar langsung |
| `/gerakan [nama\|daftar\|semua\|stop\|lengan 0-1]` | Cek gerakan prosedural (kepala, mata, bahu, napas; belum dites di overlay): `daftar` menampilkan tiap gerakan dengan durasi dan emosi pemicunya, `nama` memutar satu (klip yang sedang jalan dihentikan), `semua` memutar berurutan, `stop` memudarkan, `lengan 0.4` menaikkan kekuatan gerak lengan (bawaan 0, hanya sampai overlay dimuat ulang). Alias `/gesture`, `/gest` |
| `/aura [nyala\|mati]` | Partikel dan cahaya tepi di sekitar karakter |
| `/help` | Daftar perintah di aplikasi |

---

## Pintasan keyboard

| Pintasan | Fungsi |
|---|---|
| `Ctrl+Alt+C` | Buka chat |
| `Ctrl+Alt+S` | Screenshot layar |
| `Ctrl+Alt+T` | Terjemahkan layar (pilih area dengan menyeret) |
| `Ctrl+Alt+Y` | Ulangi terjemah di area terakhir yang dipilih, tanpa menyeret lagi (v99) |
| `Ctrl+Alt+V` | Tanya isi clipboard |
| `Ctrl+Alt+G` | Bicara lewat mikrofon (tekan lagi untuk berhenti, otomatis berhenti setelah 30 detik) |
| `Ctrl+Alt+H` | Tampilkan atau sembunyikan Iris |
| `Ctrl+Alt+B` | Bisukan suara dari sisi overlay (cadangan: `Ctrl+Alt+M`, `Ctrl+Shift+Alt+M`, atau `IRIS_MUTE_KEY`) |
| `Ctrl+Alt+W` | Buka atau sembunyikan mini-browser (tab tetap hidup; untuk menutup semua tab pakai tombol – / ✕ atau `/chrome tutup`) |
| `Ctrl+Alt+Q` | Keluar darurat (hanya overlay; layanan lain tidak ikut dimatikan) |
| `Ctrl+Alt+D` | Buka DevTools overlay (hanya saat pengembangan, tidak ada di versi rilis) |
| `Ctrl+K` | Buka atau tutup Command Palette (hanya saat overlay menerima keyboard, bukan pintasan global) |
| `Ctrl+V` | Tempel gambar dari clipboard sebagai lampiran |

Klik kanan pada karakter untuk menu aksi cepat, dan gunakan ikon tray untuk pengaturan. Menu **Keluar** di tray dan di klik kanan menutup overlay, dan bila overlay dijalankan lewat peluncur bisa sekaligus mematikan semua layanan.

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

Batas: tidak ada dekompilasi, emulasi, atau parsing resource DEX; deteksi XOR hanya satu byte pada 4 MB pertama; imphash varian Iris bisa berbeda dari `pefile`; konstanta kripto ikut memicu aturan "string ransomware + API kripto", jadi installer sah yang memakai AES bisa bernilai lebih tinggi; VBA terkompresi di OLE2 bisa menyembunyikan sebagian pola makro; arsip 7z dan RAR hanya dikenali jenisnya; file di atas 32 MB hanya dipindai bagian awalnya; sandbox tanpa jaringan membuat alat yang perlu unduhan gagal; seret-lepas ke overlay baru ada sejak v99 dan belum diuji di PC. RE Lab (v98) hanya untuk PE x86 / x64: penemuan fungsinya heuristik tanpa graf alir kontrol, fungsi yang hanya dipanggil lewat pointer atau vtable bisa terlewat, dan PE berkemasan (mis. UPX) memberi hasil minim karena kode aslinya belum terbuka. Status uji ada di [Status pengujian](#status-pengujian).

---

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

**Menyetel di `app.js`:** `GATE` (peluang dan jeda), `IDLE_MIN` dan `IDLE_VAR` (jeda idle), `PHRASES` dan `PHRASE_CFG` (frasa pemicu), `TOUCH_CLIP` (klip untuk sentuhan). Uji di konsol (`Ctrl+Alt+D`): `clips()` daftar klip yang termuat, `playClip('tari_ceria')`, `phraseTest('hore')`. Saat dimuat, konsol mencetak "Klip VRMA aksi siap" beserta tag tiap klip, dan menyebut berkas yang gagal dimuat.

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

Klien: `python3 iris_web.py state | text [maks] | elements | shot [berkas.jpg]`.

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

> **Tombol Stop.** Dengan `HERMES_STREAM=1`, Iris memanggil `POST /v1/runs/{id}/stop` di Hermes sebelum menutup koneksi. Diuji 7 November 2026: Hermes menjawab HTTP 200 `stopping`, status tugas `cancelled`, dan file baru berhenti terbentuk. Berhentinya tidak seketika (satu langkah yang sedang berjalan bisa selesai dulu), dan kegagalan memanggil stop hanya dicatat di terminal tanpa mengganggu pembatalan di sisi Iris. Dengan `HERMES_STREAM=0` (bawaan), Stop hanya memutus koneksi dan agen di Hermes tetap berjalan (terukur 7 November 2026). Periksa dengan [`scripts/cek-stop-hermes.py`](scripts/cek-stop-hermes.py), atau ukur perilaku tanpa stop dengan [`scripts/cek-cancel-hermes.py`](scripts/cek-cancel-hermes.py) (jalankan dari folder proyek, mis. `.\.venv\Scripts\python.exe scripts\cek-stop-hermes.py`; `cek-cancel-hermes.py` punya opsi `--skip-health`).

---

## Keamanan

IRIS berjalan lokal dan memberi agen akses ke komputermu, jadi pengamannya berlapis. Prinsipnya: **jangan mengandalkan satu pagar saja**. Kartu konfirmasi dan detektor berbasis pola punya celah, karena itu terminal agen dikurung di sandbox.

### Akses dan autentikasi

- Server hanya mendengar di `127.0.0.1`.
- **`COMPANION_TOKEN` wajib** (minimal 16 karakter). Koneksi `/ws` dilindungi token lewat header `X-Iris-Token` (kode penolakan 1008) plus pengecekan `Origin`. Server menolak start bila token kosong atau terlalu pendek; satu-satunya pengecualian adalah `COMPANION_ALLOW_NO_TOKEN=1` untuk pengembangan. Karena agen bisa menjalankan perintah di komputermu, jangan pakai pengecualian itu untuk pemakaian sehari-hari.
- Kunci API dan token tidak pernah ditulis di dokumen atau chat; bila ada yang bocor, ganti dan restart layanan terkait. Jangan beri `sudo` tanpa password di WSL.
- Log terminal hanya mencatat panjang dan sidik token, bukan isinya, dan URL dipotong sampai path. Endpoint `/health` tidak bertoken, jadi hanya menampilkan `ws_token` sebagai "aktif" atau "KOSONG".
- **Pengerasan server v102 (audit keamanan).** (1) Penjaga header `Host` melawan DNS rebinding: halaman web luar yang mengarahkan domainnya ke `127.0.0.1` tidak lagi menjangkau `/health` dan `/ws`. (2) Tanpa `COMPANION_TOKEN`, koneksi ditolak kecuali `COMPANION_ALLOW_NO_TOKEN=1`; dulu pemeriksaan ini hanya ada di `__main__`, sehingga `uvicorn server:app` melewatinya. (3) `/health` tanpa token yang benar hanya memberi status ringkas, di-cache 3 detik. (4) Kartu izin Hermes tidak lagi memotong perintah (pemotongan bisa menyembunyikan ekor perintah berbahaya); perintah lebih panjang dari `AGENT_APPROVAL_CMD_MAX` ditolak, dan karakter kontrol serta pembalik arah teks diganti penanda terlihat. (5) Path sandbox dinormalisasi sebelum dibandingkan, dan folder `rea-input` atau tujuan salinan yang berupa symlink atau junction ditolak. (6) Catatan hasil agen yang memuat kata rahasia tidak ditulis ke `iris-history.json`, dan izin berkasnya dibatasi. (7) Catatan tugas lama dan teks OCR layar yang dikirim ke Hermes dibungkus penanda data tidak tepercaya. (8) JSON rusak di `/ws` tidak mematikan koneksi, ukuran audio STT dicek sebelum didekode, dan kata pemicu konfirmasi `/agen` dinormalisasi NFKC. Belum dites di PC.

- **Pengerasan server v103 (audit lanjutan, 22 November 2026).** (1) Jawaban izin ke Hermes untuk `once` tidak lagi dikirim tanpa `request_id` bila id diketahui, supaya tidak bisa menyetujui permintaan izin lain yang muncul belakangan. (2) Kartu konfirmasi `/agen` tidak lagi memotong tugas; tugas lebih panjang dari `AGENT_CONFIRM_TASK_MAX` ditolak. (3) Karakter tak terlihat (tag Unicode, joiner, filler, pembalik arah teks) dibuang dari pesan, memori, dan semua pembungkus data tidak tepercaya lewat satu daftar bersama; pemeriksa rahasia dinormalisasi NFKC (`ｐａｓｓｗｏｒｄ` tidak lagi lolos). (4) `/rea` menolak menyalin `.env`, kunci (`.pem`, `.key`, `.pfx`, dan sejenisnya), riwayat / memori Iris, dan basis data kuki / sandi peramban ke folder agen. (5) Kartu izin dibatasi `AGENT_APPROVAL_MAX_PENDING`. (6) `iris-history.json` dan `iris-memory.json` ditulis lewat berkas sementara unik berizin 0600 sejak dibuat. (7) ID run Hermes di-URL-encode, balasan stream dibatasi `HERMES_STREAM_MAX_CHARS`, koneksi `/ws` dibatasi `IRIS_MAX_WS`, dan `/health` memakai kunci sehingga permintaan serentak hanya memicu satu pemeriksaan. **v103.2:** mode `open()` yang bukan literal kini dianggap tidak terbukti baca-saja pada pemeriksa izin otomatis (dulu dianggap `r`). Belum dites di PC.
- **Pengerasan v104 pada `iris_web.py` dan `iris_translate_img.py`.** `iris_web.py`: pembatas `<<<` dan `>>>` dinetralkan di kolom mana pun, kolom meta satu baris, kolom meta ikut ditandai `untrusted_fields`, payload yang dipecah ke beberapa kolom tetap terbaca pemindai, `shot` hanya menulis ekstensi gambar berisi header gambar ke dalam folder tujuan, JSON bersarang sangat dalam dan balasan bukan objek ditangani, dan token tidak pernah dikirim ke host bukan loopback tanpa `IRIS_BRIDGE_ALLOW_REMOTE=1`. `iris_translate_img.py`: panjang data URL dan ukuran chunk teks PNG dibatasi sebelum didekode, OCR Tesseract bertimeout (`IRIS_TL_OCR_TIMEOUT`), konteks dari judul tab / jendela dinormalisasi dan hanya masuk sebagai data di pesan pengguna (tidak pernah ke pesan `system`), pencarian font aman antar thread, berkas laporan / debug ditulis atomik (`O_EXCL`, `O_NOFOLLOW`, 0600), dan mode `auto` mendekode gambar sekali lalu memilih bahasa dari proporsi huruf. Belum dites di PC.
- **Lampiran file v106 dan kartu izin.** Daftar tolak path lampiran dan batas ukuran sebelum decode dijelaskan di bagian Lampiran file; semua izin eksekusi perintah kini dua klik (lihat bagian Agen). Overlay juga menolak gambar di atas 64 juta piksel dan file gambar di atas 30 MB sebelum didekode. Belum dites di PC.

### Kendali tindakan agen

- **Konfirmasi tugas berbahaya.** Perintah `/agen` yang berpotensi berbahaya (hapus, pindah, timpa, format file) meminta konfirmasi dulu; daftar kata pemicu bisa disetel, `/health` menampilkan `agent_confirm`, dan konfirmasi sekali pakai kedaluwarsa dalam 120 detik. Batasnya: pemeriksaan ini hanya membaca teks permintaanmu, bukan tindakan yang dipilih agen, jadi ini jaring pengaman untuk salah ketik dan salah paham.
- **Persetujuan tindakan agen.** Perintah yang ditandai Hermes menunggu klik **Izinkan sekali** atau **Tolak** di overlay. Sistemnya gagal-aman (tanpa jawaban = tolak), hanya `once` dan `deny` yang pernah dikirim ke Hermes, dan mode persetujuan Hermes diset `manual`. Detektor Hermes berbasis pola dan punya celah: pada uji 9 November 2026, `rm` dengan path berkutip lolos tanpa kartu.
- **Izin otomatis baca-saja (v99.1, opt-in, bawaan mati).** Dengan `AGENT_APPROVAL_AUTO=readonly`, `server.py` (fungsi `_ap_classify`) memeriksa perintah yang diminta Hermes dan hanya meloloskan yang *terbukti* membaca; apa pun yang tidak bisa dibuktikan tetap tampil sebagai kartu Izinkan / Tolak (gagal-aman). Pemeriksaannya statis: bentuk shell sederhana (`|`, `||`, `&&`, `2>&1`; tanpa `;`, `&`, backtick, `$(...)`, pengalihan keluaran), tiap segmen harus `cd` di dalam sandbox, alat baca saja (`objdump`, `strings`, `file`, `sha256sum`, `hexdump`, `head`, `tail`, `grep`, `cat`, `ls`, dan sejenisnya), atau Python (`-c` atau heredoc) yang lolos pemeriksaan AST: impor dari daftar putih (mis. `struct`, `re`, `hashlib`, `pefile`), `open()` hanya mode baca dengan path literal, tanpa `exec`/`eval`/`getattr`/atribut dunder, tanpa `os`/`subprocess`/`socket`. Menulis hanya ke `/tmp` lewat `dd`, `cp`, dan `mkdir`. **Batas:** ini mengurangi risiko, bukan menghapusnya, karena pemeriksaan statis tidak bisa menjamin 100%; itu sebabnya bawaannya mati. Sejak v103.1 pemeriksa ini menjadi bagian dari `server.py` (dulu berkas `approval_policy.py`), dan izin otomatis hanya menyala bila `AGENT_APPROVAL_AUTO` diisi. **v102.1 (22 November 2026):** ditemukan dan ditutup celah yang meloloskan akses atribut dunder lewat string (mis. `operator.attrgetter('__class__')`) dan `sys._getframe()`; modul `operator` kini tidak ada di daftar impor, atribut berawalan satu garis bawah ditolak, dan string literal yang memuat `__` ditolak. **v103.1 (22 November 2026):** `approval_policy.py` digabung ke `server.py`; gabungan awalnya masih memuat versi sebelum perbaikan v102.1, jadi tiga perbaikan itu disamakan ulang (hasil `_ap_classify` cocok dengan `approval_policy.py` pada 27 perintah uji). Belum dites di PC.
- **Sandbox Docker** (8 November 2026). Terminal agen berjalan di kontainer; yang bisa ditulis hanya folder kerja (bawaan satu folder) dan home sandbox, sedangkan drive dan folder lain tidak terlihat. Dengan `HERMES_SANDBOX=1`, Iris menolak tugas dengan path di luar sandbox. Jaringan kontainer dimatikan (`docker_network: false`; terbukti 8 November 2026: `network=none`, DNS gagal dari dalam kontainer), jadi isi folder kerja tidak bisa dikirim keluar lewat terminal agen.
  - **Batas:** agen tetap bisa menghapus atau mengubah isi folder kerjanya, dan alat web bawaan Hermes berjalan di luar kontainer sehingga masih bisa membuka situs.
  - **Menambah folder kerja melonggarkan kurungan.** Contoh: Downloads dipasang sebagai volume kedua di `docker_volumes` (10 November 2026): mount aktif dan baca terbukti, tetapi penghapusan di sana belum terbukti melewati kartu persetujuan (belum diuji dengan nama berspasi). Bila perlu, pasang subfolder khusus alih-alih seluruh Downloads, hindari wildcard, dan cek hasilnya dengan `dir`. Folder tambahan belum dipetakan di Iris, jadi `/agen` di overlay tetap menolak path-nya; gunakan Hermes langsung (mis. lewat Telegram) dengan path kontainer.
- **Laporan agen tidak selalu benar.** Agen pernah melaporkan "berhasil dihapus" padahal tidak ada tindakan sama sekali. Cek dengan `dir` atau `ls`; Iris menambah `[Verifikasi Iris]` hanya untuk path di folder kerja agen.

### Isi tidak tepercaya (injeksi prompt)

- **Isi web.** Halaman diperlakukan sebagai data, bukan perintah (aturan di prompt agen dan pembersih di `iris_web.py`). Perlindungan ini bergantung pada kepatuhan model dan baru lulus 2 uji, jadi jangan menganggapnya pagar teknis.
- **`/rea`.** Isi file diperlakukan sebagai data tidak tepercaya. Audit kode 10 November 2026 menemukan dan menutup tujuh celah di jalur ini: ReDoS di triase, injeksi prompt lewat string sampel, catatan riwayat yang memuat string sampel, keluaran laporan tanpa sanitasi, junction Windows pada pengemasan folder, peringatan overlay palsu pada file bertanda tangan, dan triase yang terlewat saat sandbox mati. Perlindungan dari injeksi belum diuji dengan sampel injeksi di PC asli.
- **Pembersihan `iris_web.py`** (12 November 2026; diperluas di v101, 19 November 2026) mencakup semua kolom teks tingkat atas (`title`, `url`, `host`, `account`, dan kolom lain) pada semua jenis respons, termasuk `shot`. Elemen halaman dibangun ulang hanya dari kunci yang diizinkan (`n`, `tag`, `text`, `type`, `href`, `name`, `password`, `x`, `y`); kunci lain dibuang dan `href` ikut dipindai. Daftar elemen dibingkai `elements_begin` / `elements_end` bernonce. Klien membatasi ukuran balasan (30 MB) dan tidak mengikuti pengalihan HTTP. Daftar pola injeksi ditambah (lupakan instruksi, instruksi baru, minta dirahasiakan dari pengguna, blob base64 panjang). Batasnya: pembersihan hanya ada di klien, jadi agen yang memanggil jembatan langsung (mis. `curl` dengan token) melewatinya, dan pemindaian pola hanyalah heuristik. Lolos uji kecil di sandbox, belum dites di PC.

### Isolasi dan privasi

- Semua jendela menolak navigasi, jendela baru, dan `<webview>`. DevTools tidak tersedia di versi rilis.
- Panel mini-browser berjalan terisolasi (sandbox, tanpa preload, tanpa akses kamera, mikrofon, atau notifikasi, navigasi hanya ke `https://`).
- Jembatan baca-saja mati secara bawaan dan berlapis (lihat [bagiannya](#jembatan-baca-saja-untuk-hermes)).
- Fitur yang menyentuh privasi (duduk di jendela lain) **mati secara bawaan**.
- Memori dan riwayat menolak menyimpan isi yang mirip rahasia (kata sandi, token, `sk-...`, dan angka 13 sampai 19 digit seperti nomor kartu atau NIK). Sejak v91 angka yang lebih pendek (tanggal seperti `12-03-2001`, nomor HP 12 digit) tidak lagi ditolak, jadi nomor HP bisa tersimpan di memori kalau kamu menyuruhnya.
- **Daftar putih `app://` (v91, 19 November 2026).** Halaman overlay hanya boleh membaca `/index.html`, `/app.js`, `/favicon.ico`, isi `/assets/`, serta `/node_modules/three/` dan `/node_modules/@pixiv/`. `.env`, `server.py`, `iris-history.json`, `iris-memory.json`, dan berkas lain di folder proyek dijawab 403; segmen berawalan titik atau bertanda `:` juga ditolak, dan percobaan `..`, `%2e%2e`, serta `%2F` diuji ditolak. Berkas sah yang ikut tertolak dicetak sekali per path di terminal Electron (`app:// ditolak (di luar daftar putih)`). Baru diuji dengan harness terpisah, belum di PC.
- **Jendela tempelan terjemahan (v99)** tanpa preload, tanpa jaringan (CSP hanya gambar `data:`), hanya menerima gambar PNG atau JPEG berbasis `data:` dari overlay lewat IPC yang memeriksa pengirimnya, dan tetap di dalam satu layar.
- **Pengerasan v101 (19 November 2026).** (1) IPC yang menyentuh clipboard, berkas, atau program (`read-clipboard`, `copy-image`, `open-image`, `save-html`, `save-config`, `reveal-file`, `local-cmd`) kini menolak pemanggil selain jendela overlay. (2) Izin `media` hanya untuk mikrofon: permintaan video (kamera) ditolak. (3) Jendela pilih area, tempelan terjemahan, dan penampil gambar memakai sesi terpisah `iris-aux` yang menolak semua izin dan tidak ikut disuntiki `X-Iris-Token`. (4) Nama berkas ekspor tidak boleh nama perangkat Windows (`CON`, `NUL`, `COM1`, dst.) atau berakhir titik / spasi, ekspor dibatasi 50 MB, dan penulisan memakai flag `wx` sehingga tidak pernah menimpa berkas yang ada. (5) `reveal-file` membandingkan folder tanpa membedakan huruf besar / kecil di Windows. (6) Sisa berkas penampil gambar di folder `iris-view` yang lebih tua dari satu jam dibersihkan saat start. (7) Terjemah layar menolak gambar di atas `IRIS_TL_MAX_PIXELS` sebelum memuatnya. (8) `server.py` mencetak peringatan bila `COMPANION_HOST` bukan loopback. Belum dites di PC.
- Berkas sensitif tidak pernah masuk repositori: `.env`, riwayat percakapan, memori, log, arsip, dan folder `vv-engine/` dikecualikan lewat `.gitignore`.

### Yang perlu kamu jaga sendiri

- Riwayat obrolan dan memori tersimpan polos di disk. Jangan taruh folder proyek di drive yang tersinkron ke cloud.
- Log server memuat teks chat, jadi jangan dibagikan sembarangan.

**Melaporkan celah keamanan:** mohon jangan buka issue publik; hubungi pemilik repositori secara langsung.

---

## Status pengujian

Legenda: **Lulus** = dicoba dan berfungsi di PC pengembang · **Sebagian** = ada bukti, tetapi ada bagian yang belum terbukti · **Belum diuji** = ditulis dan lolos pemeriksaan sintaks atau uji di lingkungan penulis kode, belum dicoba di overlay. Fitur bertanda **Belum diuji** sebaiknya dianggap eksperimental.

### Belum lulus uji penuh

| Area | Status | Catatan |
|---|---|---|
| `/uji pc` (v161), `example_plugin.py` v161 (`detect()` memeriksa header, `inspect()` mendaftar entri, helper `_aman()`), dan `rea_samples.buat_pck` | Sebagian | `test_example_plugin.py` (28 cek: arsip DEMO normal / kosong / terpotong / jumlah palsu / panjang bohong, mode STRICT dan non-STRICT, `_aman()` terhadap `..`, path absolut, huruf drive, nama perangkat, UTF-8 rusak, serta tata letak PCK sintetis) lulus; `/uji pc` diuji dengan Node memakai stub localStorage (centang, batal centang, nomor di luar rentang, reset). Belum dijalankan di overlay. Tata letak PCK ditulis dari pemahaman spesifikasi Godot 3 (format 1), belum dibandingkan dengan PCK game nyata |
| Terjemah layar (OCR): Jepang, Inggris, Auto, suara, pratinjau besar, tombol berhenti | Sebagian | Jepang terbukti membaik lewat screenshot nyata (8 November 2026): 42 dari 62 blok diterjemahkan tanpa teks sampah "0000"; paragraf pembuka besar masih Jepang dan ada potongan yang menumpuk. Pil bahasa di menu lulus. Mode Inggris dan Auto baru diuji dengan OCR dan model palsu; suara pembuka dan penutup, penampil besar, tombol berhenti, font Jepang, dan penyaring sampah belum dilaporkan dari overlay. Teks merah, tebal, dan tombol kecil masih terlewat |
| `/ocr` (teks dan Word dari foto, v147) | Belum diuji | Alur server diuji di sandbox dengan tesseract (teks, Word, beberapa gambar, gambar rusak, tanpa teks, path ditolak) dan `tests/test_iris_ocr.py` lulus; docx terbuka di LibreOffice dan python-docx. Belum dicoba dengan winocr, paket bahasa OCR Indonesia Windows, dan overlay asli; akurasi pada foto papan tulis dan buku belum diukur |
| Pelurusan foto kertas di `/pdf scan` dan `/docx scan` (v148) | Belum diuji | `tests/test_iris_deskew.py` (12 tes) lulus di sandbox dengan foto kertas sintetis (diputar, perspektif, tanpa tepi, kertas terpotong tepi foto, gambar kosong atau kecil, tanpa OpenCV); tampilan sebelum dan sesudah diperiksa lewat gambar. Belum dicoba dengan foto kertas nyata dari HP, dengan overlay, atau di PC; ambang deteksi (kontras tepi, sudut 62 sampai 118 derajat, kemiringan maksimal 12 derajat) baru ditala pada data sintetis |
| Alat PDF `/pisah` `/rotasi` `/kompres` `/pdf2img` (v149) | Belum diuji | Lolos `py_compile` dan `node --check` (dicek 10 Desember 2026); belum dijalankan. Uji: PDF beberapa halaman dengan `/pisah 2-3`, `/rotasi kanan 1`, `/kompres tinggi` (bandingkan ukuran), `/pdf2img` dengan dan tanpa `pypdfium2`, serta PDF terenkripsi atau rusak |
| `/kecilkan` dan `/ubah` (v150) | Belum diuji | Lolos `py_compile` dan `node --check`. Uji: satu foto HEIC ke JPG, banyak foto jadi satu `.zip`, `/ubah webp sisi 1200`, dan gambar rusak (dilewati dan dilaporkan) |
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
| Tombol – dan ✕ di bilah panel `/chrome` menutup semua tab (v122 untuk ✕, v123 untuk –) | Belum diuji | `node --check app.js` lulus; `main.js` dibaca (jalur `chrome tutup` memanggil `disposeWebView()`). Uji: `/putar <lagu>` lalu klik – (musik harus berhenti dan pil akun hilang), buka akun lain lalu klik ✕ (`/chrome daftar` tidak menandai akun hidup), dan jalankan `/tanya` lalu tekan tombol itu (tugas gagal dengan "panel berganti atau ditutup", disengaja) |
| Perbaikan Update `server.py` di peluncur (30 November 2026): `Svc` tanpa pipa, pip `--timeout 60 --retries 5` | Belum diuji | Diagnosis dari log nyata: log berhenti di "server.py siap" selama 807 detik sampai Batalkan diklik. Skrip belum diparse (tidak ada PowerShell di sandbox). Uji: bangun ulang dengan `build.bat`, klik Update saat `server.py` hidup, lalu pastikan Update selesai sendiri (baik pip berhasil maupun gagal dan dipulihkan), tombol Batalkan hilang, dan log tampil bertahap. Cek juga bahwa baris keluaran `Layanan: server  Aksi: ...` tetap muncul |
| Percepatan cek update peluncur (cek ulang hanya komponen yang diubah, cek otomatis ditunda 20 detik, `apt-get update` dilewati bila daftar paket masih baru, status WSL dicek sekali, polling layanan 0,5 detik) dan polling `quiet` di `main.js` dimatikan bila `preload.js` punya `setQuiet` | Belum diuji | `node --check main.js` lulus. Skrip `.ps1` dan `IrisLauncher.cs` belum diparse atau dibangun (tidak ada PowerShell dan `csc.exe` di sandbox), dan tidak ada angka waktu sebelum dan sesudah. Belum dites di PC: Cek update penuh lebih singkat, Update overlay lalu cek ulang hanya "overlay", chip Overlay tidak lagi merah sesudah `electron.exe` diperbaiki, dan Mode fokus masuk dan keluar tetap benar |
| Perbaikan audit 12 November 2026 (Mode fokus `setQuiet`, pembersihan `iris_web.py`, `jp_speakable()`) | Belum diuji | Lolos uji statis dan uji kecil di sandbox. Belum dites di PC: keluar dari Mode fokus, jawaban panjang berbahasa Indonesia (cek log dan suara), dan `iris_web.py text` pada halaman berjudul pola injeksi |
| `/gerakan` (8 Desember 2026) | Belum diuji | `node --check app.js` lulus. Uji: `/gerakan daftar`, `/gerakan nod`, `/gerakan semua` lalu `/gerakan stop`, `/gerakan lengan 0.4` lalu `/gerakan wave` (lengan bergerak) dan `/gerakan lengan 0`, `/gerakan xyz` (pesan tidak ditemukan), serta entri "Cek gerakan" di `Ctrl+K` |
| Peluncur v1.4.0: tema warna (ungu, biru, mawar, hijau, cyber) lewat Alat > Tema warna | Belum diuji | Dibaca dari `IrisLauncher.cs`; berlaku setelah peluncur dibuka ulang. Perlu `build.bat`; skrip dan C# belum dibangun di sandbox |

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
- REA v95 sampai v100: sebagian sudah ada kodenya dengan penomoran yang berbeda dari spesifikasi (v95 `rea_extract.py`, v96 `rea_binary.py`, v97 penguatan triase, v98 RE Lab untuk PE x86 / x64; lihat [Membedah file dengan `/rea`](#membedah-file-dengan-rea)). Parser arsip game berbasis plugin sudah ada untuk Ren'Py RPA dan KiriKiri XP3 (`rea_plugins/`, lihat Asset Explorer); pembuat sampel Godot PCK untuk plugin berikutnya ada di `rea_samples.py` (`buat_pck`, v161), pluginnya belum. Belum dikerjakan: pengelola image PSP (baca, ekstrak, ganti file, rebuild ISO), plugin Godot PCK, dan penjelajah aset Unreal (PAK, IoStore). Format baru baru diberi label *Supported* setelah lulus fixture dan tes regresi; kunci enkripsi hanya dari pengguna yang berhak, tanpa bypass DRM
- REA SVE tahap 3 (roadmap v38): gather / scatter dan `prf*` vektor, lalu `ldnt1` / `stnt1` gather dan `ld1ro` / `ld1rq`, `fcmla` / `cmla` / `cdot`, `adr` / `ext` / `psel` / `histcnt` / `match`, sisa SVE2, dan SME
- RE Lab: perluasan ke ELF x86-64 (PLT dan xref string), deteksi loop dekripsi XOR / RC4, dan penamaan fungsi lewat tanda tangan pustaka umum
- Dari rencana menari dan duduk: `/nari`, `/nari musik` (v156 / v157) dan klip `/duduk` (v156) sudah ada kodenya, belum dites di overlay

**Fitur dokumen: semua tujuh usulan sudah ada kodenya (v147 sampai v155), belum dites di overlay.** `/ocr` dan pelurusan foto kertas (v147, v148), alat PDF `/pisah` `/rotasi` `/kompres` `/pdf2img` (v149), `/kecilkan` dan `/ubah` (v150), `/notulen` (v151), `/berkas` (v152, menggantikan nama `/cari` yang sudah dipakai Google di panel `/chrome`), dan `/surat` (v153). Lihat [Dokumen dan berkas](#dokumen-dan-berkas). Yang masih terbuka: uji di overlay dan PC asli, dan semua perluasan yang tercatat sudah ada kodenya: keluaran `/surat` sebagai PDF dan tombol aksi langsung di `/berkas` (v154), template surat tersimpan (v155).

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

## Struktur proyek

```
.
├── main.js                  # proses utama Electron (jendela, tray, IPC)
├── preload.js               # jembatan aman antara renderer dan main
├── index.html               # markup dan CSS overlay (HUD, Command Deck, palet, monitor sistem)
├── app.js                   # logika overlay (modul): avatar VRM, bubble, perintah /, palet, aura, monitor, lampiran
├── server.py                # backend FastAPI + WebSocket (termasuk pemeriksa izin otomatis baca-saja, v103.1)
├── iris_web.py              # CLI untuk membaca panel mini-browser (dipakai agen)
├── iris_translate_img.py    # OCR dan penggambar terjemahan layar
├── iris_docs.py             # foto -> PDF / Word, alat PDF dan gambar, /notulen, /surat (Pillow wajib; pypdf, python-docx, OpenCV, pypdfium2, reportlab, Tesseract opsional)
├── rea_triage_split/        # kode REA di repositori: rea_triage.py (pemuat, v99.74), rea_parts/ (49 bagian, p01 sampai p49), build_single.py (menggabungkan lagi jadi satu berkas), dan tes (test_*.py). Salin rea_triage.py dan rea_parts/ ke folder yang sama dengan server.py supaya /rea jalan; keduanya wajib bersama
├── example_plugin.py        # contoh plugin parser untuk Asset Explorer (format DEMO), dengan helper _aman() untuk nama dari data paket
├── rea_plugins/             # plugin parser Asset Explorer: rpa_renpy.py (Ren'Py RPA-2.0 / 3.0), xp3_kirikiri.py (KiriKiri XP3, tanpa dekripsi); muat lewat REA_PLUGINS
├── test_rea_plugins.py      # tes kedua plugin dengan host tiruan (python test_rea_plugins.py); simpan di luar folder plugin
├── test_rea_host.py         # tes kedua plugin di host asli (python test_rea_host.py <path/rea_triage.py>)
├── test_example_plugin.py   # tes example_plugin.py dan pembuat sampel PCK (python test_example_plugin.py; tanpa rea_triage.py)
├── test_jadwal.js           # tes /jadwal di Node (node test_jadwal.js; membaca app.js di folder yang sama)
├── test_uji.js              # tes /uji di Node (node test_uji.js; membaca app.js di folder yang sama)
├── test_pagi.js             # tes /pagi di Node (node test_pagi.js; membaca app.js di folder yang sama)
├── test_kartu_dari.js       # tes sisi overlay /kartu dari di Node (node test_kartu_dari.js)
├── test_kartu_dari.py       # tes sisi server /kartu dari (python test_kartu_dari.py [server.py]; fungsi asli lewat ast, model palsu)
├── rea_samples.py           # pembuat arsip RPA / XP3 / DEMO / Godot PCK sintetis untuk tes
├── iris_games.py            # game teka-teki /tekateki (opsional)
├── data/                    # tekateki.json (bank bawaan); tekateki_dinamis.json dan tekateki_state.json dibuat saat dipakai
├── rea-reports/             # laporan /rea (dibuat saat dipakai; jangan di-commit)
├── clips.json               # daftar klip (salinan; aplikasi membaca assets/animations/clips.json)
├── requirements.txt         # dependency Python
├── package.json             # dependency Node
├── package-lock.json        # versi dependency Node yang terkunci
├── .env.example             # contoh konfigurasi
├── .gitignore               # berkas yang tidak masuk repositori
├── LICENSE                  # lisensi
├── README.md                # dokumen ini
├── .github/workflows/       # CI (cek sintaks Python)
├── IrisLauncher-src/        # kode sumber peluncur (C# dan PowerShell)
├── vv-engine/               # engine VOICEVOX (tidak ada di repositori, letakkan sendiri)
├── scripts/
│   ├── buat_klip_vrma.py    # skrip pembuat klip animasi VRMA
│   ├── cek-cancel-hermes.py # skrip ukur pembatalan tugas Hermes (tanpa stop)
│   └── cek-stop-hermes.py   # skrip uji tombol Stop menghentikan agen Hermes
├── dev/
│   └── test_client.html     # halaman tes koneksi (hanya untuk pengembangan, tanpa token)
├── tests/                   # tes otomatis (mis. test_path_berspasi.py, test_approval_gate.py, test_iris_games_web.py)
└── docs/
    ├── QUICKSTART.md        # panduan mulai cepat
    └── img/                 # logo
```

---

## Aset

Aset (model VRM, animasi VRMA, suara) **tidak disertakan** dalam repositori karena ukuran dan lisensi. Letakkan sendiri di folder `assets/`:

```
assets/
├── iris.vrm                 # model utama
├── Iris_winter.vrm          # model baju (opsional)
└── animations/
    ├── idle_loop.vrma       # animasi idle dasar
    ├── clips.json           # daftar klip gerak dan tag emosi (opsional)
    ├── angguk.vrma, geleng.vrma, miring.vrma, tunduk.vrma           # klip kecil
    └── dagu.vrma, melambai.vrma, hormat.vrma, tari_ceria.vrma, duduk_iris.vrma   # klip seluruh badan
```

Klip gerak sederhana bisa dibuat sendiri dengan `python scripts\buat_klip_vrma.py` dari folder proyek; skrip ini menulis `.vrma` dan `clips.json` ke `assets/animations/`. Skrip itu dapat menimpa `clips.json`, jadi cadangkan dulu bila kamu sudah menyetel tag sendiri. Klip seluruh badan (`dagu`, `melambai`, `hormat`, `tari_ceria`, `duduk_iris`) bukan hasil skrip itu; pastikan kamu punya hak pakainya sebelum mempublikasikannya.

Pastikan kamu memiliki hak pakai atas model dan aset yang kamu gunakan.

---

## Pemecahan masalah

| Gejala | Kemungkinan penyebab dan solusi |
|---|---|
| Iris tidak bersuara, terminal penuh `VOICEVOX gagal` | VOICEVOX belum berjalan. Nyalakan lewat chip VOICEVOX di peluncur, atau jalankan `vv-engine\run.exe` sendiri di port 50021. Cek pemilik port: `Get-Process -Id (Get-NetTCPConnection -LocalPort 50021 -State Listen).OwningProcess` (`run` = mesin Windows, `wslrelay` = unit WSL yang aktif) |
| Balasan `401 Missing API key` | `NINEROUTER_API_KEY` kosong. Isi di `.env` lalu restart server |
| Server langsung berhenti dengan `[FATAL] COMPANION_TOKEN wajib diisi` | Isi `COMPANION_TOKEN` (minimal 16 karakter) di `.env`, lalu start ulang. Hanya untuk pengembangan lokal: `COMPANION_ALLOW_NO_TOKEN=1` (mematikan autentikasi; jangan dipakai bila port 8765 terjangkau dari jaringan) |
| Overlay tidak tersambung, log `/ws ditolak` | Token server dan overlay berbeda (mis. ada dua `.env` dengan token berbeda). Cek sidik token di terminal server dan terminal Electron, lalu restart keduanya |
| Halaman `127.0.0.1:8765` menampilkan "Server Iris aktif" saja | Normal bila `COMPANION_TOKEN` aktif. Gunakan overlay Electron |
| `/agen` membalas HTTP 503 atau tidak merespons | Pastikan API server Hermes aktif di `127.0.0.1:8642` dan `HERMES_API_KEY` sama dengan `API_SERVER_KEY` |
| File hasil agen "tidak ada" di Download | Hermes berjalan di WSL, jadi `~/Downloads` miliknya adalah folder Linux. Atur `HERMES_WIN_HOME` agar menunjuk ke folder Windows |
| Perubahan `.env` tidak terbaca | Server hanya membaca `.env` saat start. Restart server dan overlay |
| Karakter menghilang sesekali | Pemulihan otomatis sudah dipasang: WebGL hilang atau render macet dimuat ulang (maksimal 3 kali per 5 menit), "selalu di atas" dipasang ulang tiap 10 detik, dan batas bawah kualitas naik satu tingkat tiap WebGL hilang (kecuali tepat setelah tidur atau kunci layar). Jendela yang tertutup penuh aplikasi fullscreen tidak dimuat ulang. Coba `/kualitas hemat`, lalu lihat terminal Electron (`Renderer mati`, `WebGL context hilang`, atau `Watchdog: ...` yang menyebut penyebabnya). Kalau log chat menampilkan "GPU tidak stabil", ketik `/kualitas hemat` dan restart Iris |
| Iris lag atau RAM penuh | `/kualitas hemat`, tutup tab browser yang tidak dipakai, dan cek batas memori WSL di `.wslconfig`. `/chrome ram` menampilkan pemakaian panel |
| Terjemah layar banyak teks tak ikut, atau muncul teks aneh | Pastikan paket bahasa OCR sumber terpasang, pilih bahasa manual di menu (bukan Auto), lalu jalankan dengan `IRIS_TL_DEBUG=1` dan lihat `iris_tl_debug.png` (disimpan di folder `IRIS_TL_DEBUG_DIR`, bawaan folder tempat server dijalankan). Setelah mengganti `server.py` atau `iris_translate_img.py`, restart server (bukan hanya overlay) |
| Terjemah layar menjawab "Gambar tidak bisa dibaca" dengan keterangan piksel melebihi batas | Gambar lebih besar dari `IRIS_TL_MAX_PIXELS` (bawaan 40 juta piksel, hampir lima layar 4K). Pilih area yang lebih kecil, atau naikkan nilainya di `.env` bila RAM cukup |
| Ekspor percakapan tersimpan dengan awalan `_` pada nama | Nama yang kamu beri sama dengan nama perangkat Windows (`CON`, `NUL`, `COM1`, dst.), jadi Iris menambahkan `_` di depannya (v101) |
| Model gambar timeout | Kurangi jumlah gambar yang dikirim atau naikkan `NINEROUTER_VISION_READ_TIMEOUT` |
| Tombol Salin gambar gagal | Restart Iris. Handler mencoba tiga cara berurutan, termasuk lewat PowerShell |
| Pintasan bisu tidak bekerja | Kombinasinya mungkin dipakai aplikasi lain. Terminal mencetak pintasan yang terdaftar; paksa sendiri lewat `IRIS_MUTE_KEY` |
| Menu Keluar hanya menutup overlay | Overlay tidak dijalankan lewat peluncur (mis. `npm start`), atau peluncurnya belum versi terbaru. Bangun ulang `IrisLauncher.exe` dan mulai dari peluncur |
| Whisper salah dengar nama atau perintah (mis. "agen" jadi "akun") | Naikkan `IRIS_STT_MODEL` (`small` atau `medium`), tambahkan kata itu ke `IRIS_STT_PROMPT`, dan dekatkan mikrofon. Lihat [Bicara lewat mikrofon](#bicara-lewat-mikrofon) |
| Peluncur gagal di langkah WSL | Jalankan `iris-doctor.ps1` dan lihat log di `iris-start.log` |
| Suara VOICEVOX lambat atau GPU tidak terpakai | Cek kotak **Mesin suara VOICEVOX** di Pengaturan peluncur, dan cari `DirectML (device_id=0): OK` di `iris-voicevox.err.log`. Bila unit `voicevox` di WSL masih aktif, matikan: `wsl -d Ubuntu -- systemctl --user disable --now voicevox` |
| Server baru langsung mati dengan `Errno 10048` | Server lama masih memegang port 8765. Cek `Get-NetTCPConnection -LocalPort 8765 -State Listen`, matikan prosesnya (atau lewat peluncur), lalu start ulang |
| Agen melapor "berhasil" tetapi file atau folder tidak berubah | Laporan agen tidak selalu benar, dan di sandbox path di luar folder kerja tidak terjangkau. Cek langsung dengan `dir`, dan kirim path penuh pada `/agen` |
| `/agen` ditolak dengan pesan path di luar sandbox | `HERMES_SANDBOX=1` aktif: hanya folder kerja bawaan agen yang bisa disentuh lewat `/agen`. Letakkan berkasnya di sana (atau pakai `/rea`, yang menyalinnya otomatis), atau matikan sandbox dengan sadar akan risikonya. Folder tambahan di `docker_volumes` Hermes belum dipetakan di Iris |
| Iris melapor VOICEVOX, 9Router, atau Hermes "offline" padahal hidup | Dua penyebab yang pernah terbukti (9 November 2026): WSL mode NAT tidak menjangkau `localhost` Windows (atur `networkingMode=mirrored` di `.wslconfig`, lalu `wsl --shutdown`), dan cek status lewat `curl` dari terminal agen di sandbox tanpa jaringan selalu gagal (`000`). Lihat status lewat pil V 9 H atau `/status`, bukan dari terminal agen |
| `/rea` lambat atau menolak | Mode standar dan `dalam` memakai Hermes dan bisa memakan beberapa menit; pakai `/rea cepat` untuk triase tanpa Hermes. Penyalinan hanya jalan bila `HERMES_SANDBOX=1`; folder kosong, terlalu besar, atau path jaringan (UNC) ditolak dengan pesan jelas. Tanpa `rea_triage.py` di folder `server.py`, triase mati dan mode `cepat` ditolak. Windows Defender memberi peringatan setelah `/rea`: kemungkinan `REA_CARVE=1` mengekstrak payload tertanam ke `rea-input\carved`; matikan atau hapus folder itu |
| Tugas agen menggantung tanpa kartu izin | Pastikan `HERMES_STREAM=1` dan `approvals.mode` Hermes `manual`; restart server dan buka ulang overlay |
| Stop tidak menghentikan agen Hermes | Pastikan `HERMES_STREAM=1` di `.env`, restart server, dan buka ulang overlay. Satu langkah yang sedang berjalan bisa selesai dulu. Me-restart `hermes-gateway` di tengah tugas memunculkan "Server disconnected"; itu bukan hasil tombol Stop |
| Chip Hermes tampak gagal mati | Hermes bisa butuh sampai sekitar 70 detik untuk berhenti; peluncur menunggu 75 detik. Kalau tetap tampak gagal, cek `systemctl --user status hermes-gateway` di WSL. Peluncur lama (sebelum build ulang 8 November) hanya menunggu sekitar 12 detik, jadi bangun ulang `IrisLauncher.exe` |
| Chip server.py tampak Mati padahal server jalan, atau server tidak bisa dinyalakan saat Hermes mati | Peluncur lama menilai server lewat `/health`, yang melambat saat Hermes mati. Perbarui `server.py`, bangun ulang `IrisLauncher.exe` (peluncur kini memakai `/ping`), lalu cek `http://127.0.0.1:8765/ping`. Bila masih salah, lihat di Task Manager apakah `python.exe` benar-benar hilang |
| Update `server.py` gagal dengan `ReadTimeoutError` dari `files.pythonhosted.org`, atau Update macet sesudah "server.py siap" | Unduhan paket besar terputus di koneksi lambat, lalu pip memulihkan paket dari snapshot (tidak ada yang rusak). Bangun ulang `IrisLauncher.exe` dengan `build.bat` terbaru (pip memakai timeout 60 detik dan 5 ulang, dan Update tidak lagi macet), lalu klik Update lagi. Bila tetap gagal, coba jaringan lain; pip menyimpan unduhan yang sudah selesai di cache. Peluncur lama yang macet: klik **Batalkan** (paket sudah pulih dan `server.py` sudah hidup lagi) |
| Cek update lama, atau daftar paket Ubuntu di dialog Update terasa usang | Cek paket Ubuntu memakai daftar yang disegarkan kurang dari 4 jam lalu supaya cepat; menjalankan Update menyegarkannya |
| Cek update otomatis tidak langsung jalan setelah peluncur dibuka | Normal: cek otomatis baru jalan sekitar 20 detik sesudah peluncur dibuka dan menunggu peluncur tidak sibuk |
| Varian VOICEVOX terbaca salah sesudah mengganti build mesin manual | Hapus `vv-engine\iris-variant.txt`. Perubahan ini aktif setelah `IrisLauncher.exe` dibangun ulang |
| Monitor sistem (`/sistem`) menampilkan "butuh main.js + preload.js baru" | `main.js` atau `preload.js` yang berjalan belum punya `sysStats` (v104). Ganti keduanya dengan versi terbaru dan restart overlay |
| `Ctrl+K` tidak membuka palet | Pintasan ini hanya bekerja saat overlay menerima keyboard (bukan pintasan global); ketik `/palet` di kotak chat atau klik overlay dulu. Pastikan `app.js` yang dimuat versi terbaru (ketik `window.__irisMenuVer` di Console DevTools untuk memeriksa penanda menu) |
| Overlay kosong atau tidak bereaksi setelah mengganti `index.html` | `index.html` kini hanya memuat markup; logikanya di `app.js`. Salin keduanya bersama, dan pastikan `main.js` terbaru (daftar putih `app://` harus mengizinkan `/app.js`) |
| Klip gerak jarang main, atau konsol penuh galat 404 klip | Cek saklar **Gerakan acak** di Pengaturan (mati = tanpa klip acak). Hapus entri `clips.json` yang berkasnya tidak ada. Lihat baris "Klip VRMA aksi siap" di konsol untuk klip dan tag yang benar-benar termuat; `idle` hanya ada di klip yang bertag itu. Lihat [Animasi klip VRMA](#animasi-klip-vrma) |

Untuk diagnosis lebih lanjut, jalankan overlay dengan `npm start`, buka DevTools dengan `Ctrl+Alt+D`, dan cek tab Console (DevTools tidak tersedia di versi rilis).

---

## Dokumentasi

- [`docs/QUICKSTART.md`](docs/QUICKSTART.md): panduan mulai cepat dari nol sampai Iris menjawab

---

## Riwayat pembaruan

| Tanggal | Perubahan |
|---|---|
| **11 Desember 2026 (v161)** | `app.js`: perintah `/uji pc` (daftar 18 cek uji manual di PC dengan tanda ☐ / ☑, `centang`, `reset`; localStorage `iris.ujipc`). `example_plugin.py`: `detect()` kini menolak header yang tak masuk akal (jumlah entri melebihi batas atau tak muat di data), `inspect()` mendaftar entri (maksimal 20 baris, sisanya diringkas), dan helper `_aman()` untuk menyaring nama dari data paket. `rea_samples.py`: `buat_pck` (Godot PCK format 1 sintetis). Berkas baru `test_example_plugin.py`. README: baris Status dipangkas ke pembaruan terbaru (riwayat tetap di tabel ini), butir Rencana soal parser plugin diperbarui, Struktur proyek dan tabel Status pengujian ditambah. Lolos `node --check`, `py_compile`, dan `test_example_plugin.py`; belum dites di overlay |
| **10 Desember 2026 (v160)** | `/catat` (catatan singkat) dan `/todo` (daftar tugas dengan centang), lokal di localStorage overlay, tanpa server dan tanpa model. Hanya `app.js` yang berubah (fungsi `notesCmd` / `todoCmd`, dua baris `/help`, alias menu); lolos `node --check` dan `tests/test_catat_todo.js`, belum dites di overlay |
| **10 Desember 2026 (v159)** | 10 klip Animation Pack 2 terhubung: tiga pose kepala ke emosi `sad` / `angry` / `shy`, `lihat_kiri_kanan` ke gerak idle (jarang), sisanya lewat frasa baru dan reaksi tugas `/agen` panjang; satu frasa kini bisa punya beberapa klip (dipilih acak di antara yang termuat). Hanya `app.js` yang berubah; lolos `node --check` dan `tests/test_phrases.js`, belum dites di overlay |
| **10 Desember 2026 (v158)** | `/statistik minggu` (4 minggu, selisih dengan minggu lalu), `/timer` biasa ikut dicatat (kolom `tn` / `tmin`, terpisah dari fokus), dan `/duduk` memakai `duduk_santai.vrma` yang ditahan di detik 6 bila `duduk_iris.vrma` tidak ada (`duduk_iris` tetap diutamakan). Hanya `app.js` yang berubah; lolos `node --check` dan dua tes baru, belum dites di overlay |
| **10 Desember 2026 (v154, v155)** | **v155:** template surat tersimpan (`/surat simpan`, `pakai`, `template`, `hapus`; penampung `{kunci}` diisi lewat `set`), hanya `app.js` yang berubah. `/surat ... pdf`: surat keluar sebagai PDF lewat reportlab (`iris_docs.make_letter_pdf`, `build_letter(..., out)`, `server.py` meneruskan `out`). `/berkas`: tombol aksi langsung pada tiap hasil menurut jenis file (Rangkum, Notulen, Kompres, Ke gambar, Ke PDF, Kecilkan). Hanya `app.js` dan teks `/help` yang berubah; server tidak. Lolos `node --check`, belum dites di overlay |
| **10 Desember 2026 (sinkron dokumentasi v149 sampai v153)** | Mencatat kode yang sudah ada tetapi belum tertulis: **v149** alat PDF `/pisah`, `/rotasi` (bukan `/putar`, yang dipakai YouTube di panel `/chrome`), `/kompres`, `/pdf2img` (pypdf + Pillow, `pypdfium2` opsional); **v150** `/kecilkan` dan `/ubah` (`img_convert`, `.webp` ikut di daftar putih `save-file`); **v151** `/notulen` (rekaman atau transkrip jadi notulen Word: ringkasan, keputusan, tabel tugas; `IRIS_NOTULEN_MAX_MIN`, `IRIS_NOTULEN_MODEL`) serta mode scan `scan-gray` / `scan-bw` / `scan-color`, PDF dengan lapisan teks (`dicari`), perataan cahaya, deteksi putar 90 / 180 derajat, dan sudut manual; **v152** `/berkas` (cari file lokal menurut nama, `IRIS_FIND_ROOTS`; menggantikan nama `/cari` yang sudah dipakai Google); **v153** `/surat` (empat jenis surat resmi dari isian, tanpa model). Juga ditambahkan: bagian [Dokumen dan berkas](#dokumen-dan-berkas) di perintah chat, variabel `IRIS_DOC_*`, baris `iris_docs.py` di arsitektur dan pohon berkas, dan Rencana fitur dokumen diperbarui (sebelumnya menulis \"belum ada kodenya\" untuk lima di antaranya). Hanya dokumentasi yang diubah; `py_compile` dan `node --check` lulus untuk semua berkas yang diunggah, belum dites di overlay atau PC |
| **9 Desember 2026 (pelurusan foto kertas, v148)** | `/pdf scan` dan `/docx scan` kini meluruskan foto kertas lebih dulu bila OpenCV terpasang. `iris_docs.py`: `straighten_page` mencari tepi kertas pada salinan kecil (ambang Otsu, cadangan Canny), menolak kandidat yang menyentuh tepi foto, hampir seluruh bingkai, bersudut tidak wajar, atau yang bagian dalamnya tidak lebih terang daripada luarnya di salah satu sisi (blok tulisan di dalam halaman tidak salah dikira kertas), lalu memotong dan meluruskan perspektifnya; bila tepi tidak ketemu, hanya kemiringan baris tulisan (maksimal 12 derajat) dikoreksi; bila tidak yakin, foto dibiarkan. Aman-gagal: tanpa OpenCV atau saat galat, mode scan jalan seperti sebelumnya. `Result` mendapat `info` dan `straight` (jumlah foto yang diluruskan, dikoreksi miringnya, atau dibiarkan). `server.py`: `make_doc` menerima `straighten` (hanya `false` yang mematikan) dan mengirim `info` / `straight`. `app.js`: kata `tanpa-lurus` di `/pdf` dan `/docx`, kartu hasil menampilkan ringkasan pelurusan, baris bantuan diperbarui. Variabel `IRIS_DOC_DESKEW`. Tes baru `tests/test_iris_deskew.py` (12 tes). `py_compile` dan `node --check` lulus; belum dicoba dengan foto nyata |
| **9 Desember 2026 (`/ocr`, v147)** | Perintah baru **`/ocr`**: foto atau tangkapan layar jadi teks (tampil di chat dengan tombol Salin) atau berkas Word yang bisa diedit (`/ocr word`). `iris_translate_img.py`: `ocr_text` memakai ulang `ocr_lines` (winocr dulu, lalu tesseract, pra-proses dan pass cadangan yang sama), bahasa `id` ditambahkan ke `LANGS` (hanya untuk OCR; terjemah layar tetap ja / en / auto) dengan cadangan otomatis ke `en`; `lines_to_text` menyusun urutan baca, paragraf, butir daftar, dan kolom bertab, dengan mode `baris`. `iris_docs.py`: `make_text_docx` / `build_text_docx` (OOXML tulisan tangan, tanpa python-docx; karakter terlarang XML dibuang). `server.py`: `handle_ocr` (pesan WS `ocr`; satu jalur galat lewat `make_doc_result`; gambar dinormalkan lewat `prepare_page` sehingga HEIC / TIFF / EXIF ikut; batas `IRIS_OCR_MAX_IMAGES`, `IRIS_OCR_TIMEOUT`; hasilnya masuk `history.screen` sebagai data tak tepercaya untuk pertanyaan lanjutan; tombol berhenti membatalkannya lewat `tl_tasks`). `app.js`: `ocrCmd`, `onOcr`, baris bantuan, `DOC_CMD_RE` dan tombol Stop. Tes baru `tests/test_iris_ocr.py` (19 tes). Di sandbox: alur server diuji dengan tesseract dan WebSocket tiruan, docx dibuka di LibreOffice, `py_compile` dan `node --check` lulus; belum dicoba dengan winocr dan overlay asli. `main.js` dan `preload.js` tidak berubah (`save-file` sudah menerima `.docx`) |
| **8 Desember 2026 (`/gerakan`, tes, pembersihan IPC)** | `app.js`: perintah baru **`/gerakan`** untuk mengecek gerakan prosedural (`GEST`), pelengkap `/animasi` yang mengecek klip `.vrma`: `daftar` (durasi, emosi pemicu, apakah memakai lengan, kekuatan lengan), `nama` (cocok persis, awalan, atau sebagian), `semua` (berurutan), `stop`, dan `lengan 0..1` (memanggil `setArmGest`); baris bantuan, alias `/gesture` dan `/gest`, serta entri "Cek gerakan" di Command Palette. `preload.js` dan `main.js`: jembatan `quit` dan handler IPC `quit` dihapus karena tidak ada tombol atau kode renderer yang memakainya (menu tray "Keluar" dan `Ctrl+Alt+Q` tetap memakai `quitAll()`); `voiceWakeNow` tetap karena dipakai lewat `api.voiceWakeNow` di `app.js`. Tes baru `tests/test_iris_games_web.py` (25 tes: `cocok`, `_bocor`, `parse_teka`, `clean_text`, `scan_injection`, `fence`, `_safe_href`, `harden`; tanpa jaringan). Dokumentasi: versi README disamakan dengan peluncur 1.4.0 (sebelumnya 1.3.4) dan tema warna peluncur dicatat (lima preset: ungu bawaan, biru, mawar, hijau, cyber; Alat > Tema warna; berlaku setelah dibuka ulang); `iris-update.ps1`: contoh `-LauncherVersion` di komentar disamakan. `node --check` lulus untuk `app.js`, `main.js`, `preload.js`; tes Python lulus di sandbox; belum dites di overlay atau PC. |
| **30 November 2026 (tombol – dan ✕ mini-browser, v123)** | `app.js`, `index.html` (v122 di `main.js` tetap). Atas permintaan pengguna (tangkapan layar bilah panel `/chrome`, tombol – dan ✕ dilingkari): menekan tombol itu harus mematikan semua tab. Sejak v122 ✕ sudah menutup semua tab (`/chrome tutup`: tab aktif dan tersembunyi dibuang, musik berhenti, tugas web dibatalkan), tetapi tombol – masih hanya menyembunyikan. Kini tombol – di bilah panel (`data-w="sembunyi"`) dan di pil akun (`data-hide`) juga menjalankan `/chrome tutup`, dan tooltip-nya diganti. Menyembunyikan tanpa mematikan tab tetap bisa lewat `Ctrl+Alt+W` dan `/chrome sembunyi`. `main.js` tidak berubah. `node --check app.js` lulus; belum dites di overlay. Catatan: efek musim "hilang" di tema Iris bawaan itu perilaku yang memang ada (`SEASON_FX` tidak punya entri `iris`), bukan galat; pilih tema musim, Ungu, atau Otomatis |
| **30 November 2026 (perbaikan Update peluncur)** | `iris-update.ps1`: (1) **Update `server.py` macet** setelah log "server.py siap setelah N detik" dan tidak pernah selesai (tombol Batalkan tetap tampil, log berhenti sampai dibatalkan). Penyebab: `Svc` memanggil `iris-service.ps1` lewat pipa (`& powershell ... | ForEach-Object`), dan `server.py` yang dijalankan hidden mewarisi ujung pipa itu, jadi pembacaan tidak pernah mencapai EOF selama `server.py` hidup. Perbaikan: `Svc` memakai `Start-Process -PassThru` dengan keluaran ke berkas sementara, menampilkan log sambil menunggu, dan hanya menunggu proses induknya. (2) pip di Update `server.py` memakai `--timeout 60 --retries 5` (dulu bawaan pip: 15 detik, 5 ulang) setelah unduhan `av-18.1.1` terputus di sekitar 20 dari 29 MB pada koneksi sekitar 800 kB/s. Versi peluncur tetap 1.3.4; perlu `build.bat`. Lolos pembacaan kode; tidak ada PowerShell di sandbox, jadi skrip belum diparse atau dijalankan, dan belum dites di PC. Dokumentasi: lokasi kode REA ditegaskan; di repositori ada di `rea_triage_split/` (pemuat, `rea_parts/`, `build_single.py`, tes) dan harus disalin ke samping `server.py` untuk dipakai |
| **30 November 2026 (sinkron dokumentasi REA)** | Mencatat `rea_triage.py` **v99.21 sampai v99.74** yang sudah ada di kode tetapi belum tertulis (README berhenti di v99.20): `SerializedFile` Unity, RE Lab untuk ELF / Mach-O ARM dan AArch64 (CFG, emulasi mikro, PAC, chained fixups, relokasi, ifunc, vtable), dekoder Zstandard dan dictionary, AES-256 untuk Unreal pak (`--aes`), serta disassembler ARM 32-bit dan AArch64 bawaan (NEON, FP16, MTE, PAC, SVE) yang dibandingkan dengan `capstone` 5.0.7; ringkasan di bagian [Membedah file dengan `/rea`](#membedah-file-dengan-rea). **Perubahan struktur:** `rea_triage.py` kini pemuat dan isinya dipecah ke `rea_parts/` (49 bagian); `build_single.py` menggabungkannya lagi. Tes disassembler dijalankan ulang di sandbox (0 beda, 0 galat) dan ditambah `test_pak_aes.py` + `pak_builders.py` untuk AES / GUID / Zstd pak; v99.73 (aditif): penyelesaian vtable `STR` → `LDR` di kode A32 (`test_a32_vtable.py`, 14 cek) dan, di v99.74, di kode Thumb / Thumb-2 (`test_thumb_vtable.py`, 18 cek; ujung ke ujung lewat ELF ARM32 sintetis di `test_arm32_elf.py`) dan peringatan di catatan arsip pak bila kunci AES dipilih tanpa bukti isi (hasil ekstraksi tidak berubah); belum dites di PC dan belum dengan sampel nyata. Hanya dokumentasi yang diubah |
| **28 November 2026 (sinkron dokumentasi)** | Mencatat kode yang sudah ada tetapi belum tertulis di README: **`index.html` dipisah** menjadi markup / CSS (`index.html`) dan logika (`app.js`; `main.js` mengizinkan `/app.js` di daftar putih `app://`); **tampilan v102 sampai v107** (Neural HUD, Command Deck, Iris Aura `/aura`, Command Palette `Ctrl+K` / `/palet`, monitor sistem `/sistem` lewat `sys-stats` di `main.js` dan `sysStats` di `preload.js`, penataan HUD / palet / bubble tanpa tumpang tindih); **kartu izin dan konfirmasi dua klik** serta jeda aktif 1,4 detik (v104 dan v106); **daftar tolak path dan batas ukuran lampiran file** (v106, `server.py` dan `app.js`); **lantai kualitas WebGL** dan watchdog (v105 dan v106); **pengerasan server v103** (`AGENT_APPROVAL_MAX_PENDING`, `AGENT_CONFIRM_TASK_MAX`, `IRIS_MAX_WS`, `HERMES_STREAM_MAX_CHARS`, karakter tak terlihat, penyalinan `/rea` menolak berkas rahasia); **`iris_web.py` dan `iris_translate_img.py` v104** (`IRIS_BRIDGE_ALLOW_REMOTE`, `IRIS_TL_OCR_TIMEOUT`); **`iris_games.py` v103** (kunci `RLock`, negasi, akhiran kopula Jepang); serta perintah `/palet`, `/sistem`, `/aura`, `/ringkas`, `/vagen`, `/muncul` yang belum tercantum. Hanya dokumentasi yang diubah; kode dibaca, tidak dijalankan, dan belum dites di PC. Tanggal tepat tiap versi di atas tidak tertulis di kode, jadi hanya tanggal sinkron ini yang dicatat |
| **24 November 2026 (sinkron dokumentasi)** | Mencatat kode yang sudah ada tetapi belum tertulis di README: **lampiran file v105** (`server.py`, `index.html`: PDF, Word, Excel, PowerPoint, teks / kode, audio, video; maksimal 3 file, batas ukuran, variabel `IRIS_DOC_*` dan `IRIS_MEDIA_*`), **gaya menu "peta pikiran" v100**, pikiran batin untuk reaksi sentuh / seret (v105), **`rea_triage.py` v99.4 sampai v99.20** (`VERSION = "99.20"`, rincian di bagian [Membedah file dengan `/rea`](#membedah-file-dengan-rea)), penggabungan `rea_extract.py` dan `rea_binary.py` ke `rea_triage.py` (23 November), dan **SideStop** di `IrisLauncher.cs` (mematikan layanan yang tidak ikut di-update selama Update; versi tetap 1.3.4). Hanya dokumentasi yang diubah; kode dibaca, tidak dijalankan, dan belum dites di PC |
| **24 November 2026 (bubble)** | `index.html`: blok 日本語 di bubble tidak lagi berupa kotak dengan latar dan bingkai sendiri di dalam bubble; kini garis pemisah tipis dengan label sebaris. Teks pikiran batin sedikit diperbesar dan diberi warna emosi. `server.py` (v104): pikiran batin hampir tidak pernah muncul karena model kecil jarang menulis baris `[thought]`; aturan prompt dinaikkan menjadi sekitar 2 dari 3 balasan dengan contoh, dan ditambah cadangan lokal `fallback_thought()` (variabel `IRIS_THOUGHT_FALLBACK`). Lolos `py_compile`; belum dites di PC. |
| **23 November 2026 (REA_ROOTS otomatis dan fungsi Go)** | `server.py`: pembatas path `rea_api` (`REA_ROOTS`) kini aktif otomatis di folder sandbox (`SANDBOX_MOUNTS`) lewat `rea_triage.set_default_roots()`, tanpa bergantung pada `.env`; isi `REA_ROOTS` di `.env`, kalau ada, tetap menang. Log start mencetak `REA_ROOTS efektif`. `/rea xref` dan `/rea disasm` menyalin file di luar sandbox ke `rea-input` dulu (jalur `_rea_stage_copy` yang sama dengan `/rea` biasa, jadi `.env`, kunci, dan riwayat Iris ditolak) sebelum membacanya. `rea_triage.py`: pesan galat di luar akar kini seragam (`path di luar REA_ROOTS: <nama> (hanya boleh di bawah: <akar>)`, tanpa awalan `PermissionError`); `capabilities` memakai akar yang berlaku. Fitur baru: **pemulihan nama fungsi biner Go lewat `pclntab`** (Go 1.2, 1.16, 1.18, dan 1.20+, 32 dan 64 bit; murni parsing struktur, tanpa pustaka tambahan): jumlah fungsi dan paket, fungsi `main.*` beserta alamat, paket pihak ketiga, paket pustaka standar yang layak dicek. Tidak memengaruhi skor. Enam fungsi tes baru untuk Go (8 kombinasi versi dan lebar pointer pada satu tes, ditambah mutasi acak, batas fungsi, nama berkarakter kontrol, dan berkas besar) dan dua tes `REA_ROOTS`; 132 tes lulus (4 dilewati) di lingkungan penulis kode; `server.py` hanya lolos `py_compile`; belum dites di PC. |
| **23 November 2026 (hapus ekspor/impor konfigurasi)** | `index.html`, `main.js`, `preload.js`. `index.html`: baris **Konfigurasi** (tombol Ekspor dan Impor) di panel Pengaturan dihapus, begitu pula fungsi `cfgBuild`, `cfgSanitize`, `cfgExport`, `cfgApply`, `cfgImport`, perintah `/config` (alias `/konfig`), dan baris bantuannya. Fitur ini dari v80 dan dianggap tidak penting. `SET_DEFAULT` tetap ada karena masih dipakai saat memuat pengaturan dari `localStorage`. Pengaturan tetap tersimpan otomatis di `localStorage`; yang hilang hanya cadangan ke berkas JSON. `main.js`: handler IPC `save-config` dihapus; `preload.js`: jembatan `saveConfig` dihapus. `safeBaseName` dan `writeUniqueFile` tetap karena dipakai `save-html`. Ketiga berkas lolos `node --check`; belum dicoba di overlay. |
| **23 November 2026 (tinjauan kode)** | `iris_web.py`: pola injeksi Jepang dan Mandarin ditambah; skema `href` berbahaya kini terdeteksi walau disisipi spasi, tab, atau baris baru; urutan `<<<` dan `>>>` di isi halaman dinetralkan di dalam pembungkus. `iris_games.py`: satu `httpx.Client` dipakai bersama, satu kali ulang untuk 429 / 5xx dan galat koneksi (timeout tidak diulang), balasan LLM yang tidak sesuai format menjadi galat yang jelas, dan kegagalan pembuat / pemeriksa teka-teki kini dicatat ke log. `server.py`: `health_loop` mencatat sekali saat `push_health` mulai gagal. `rea_triage.py`: lima variabel tak terpakai dan satu baris yang langsung ditimpa dihapus (perilaku tidak berubah; hasil sama pada lebih dari 6.000 input acak untuk fungsi yang diubah dan pada keluaran CLI untuk dua berkas nyata, tetapi jalur `_fbx_extract` dan `_axml_summary` belum terjangkau input uji). `example_plugin.py`: panjang data dan jumlah entri divalidasi, dan komentar soal nama keluaran ditambah. Lolos `pyflakes` dan uji di lingkungan penulis kode; belum dites di PC. |
| **22 November 2026 (percepatan peluncur)** | `IrisLauncher.cs`: sesudah Update atau Pulihkan, hanya komponen yang diubah yang dicek ulang (dulu semua komponen, padahal satu yang berubah); cek update otomatis saat peluncur dibuka ditunda sekitar 20 detik dan menunggu peluncur tidak sibuk; chip Overlay yang merah tidak tertinggal setelah update overlay berhasil. `iris-update.ps1`: `apt-get update` dilewati bila daftar paket kurang dari 4 jam, status WSL dicek sekali untuk cek paralel, registry 9Router diambil bersamaan dengan pembacaan WSL, varian mesin VOICEVOX di-cache di `vv-engine\iris-variant.txt`, timeout `hermes update --check` 120 jadi 60 detik, dan retry atau timeout `npm outdated` dan `pip list --outdated` dibatasi. `iris-start.ps1` dan `iris-service.ps1`: polling tunggu layanan 2 detik jadi 0,5 detik. `main.js`: polling `quiet` 300 ms hanya jalan bila `preload.js` tidak punya `setQuiet` (dicek sekali tiap halaman selesai dimuat), selain itu dimatikan; cadangannya kini tiap 1 detik dan hanya saat jendela terlihat. Versi peluncur tetap 1.3.4. Belum dites di PC; butuh `build.bat` |
| **23 November 2026 (peluncur, menu Alat)** | `IrisLauncher.cs`: item baru **Buka folder Downloads** dan **Buka config.yaml Hermes (WSL)**; item nonaktif tidak lagi digambar dengan kotak terpilih dan teksnya redup dengan alasan di dalam teks; jarak 2 px antara tombol Alat dan menu. Versi tetap 1.3.4 (belum dirilis); perlu `build.bat` dan belum dites di PC |
| **23 November 2026 (v103.2)** | `main.js`: empat belas handler IPC yang tadinya tidak memeriksa pengirim (`capture-screen`, `quit`, `set-top`, `drag-window`, `peek`, dan lainnya) kini hanya menerima panggilan dari jendela overlay. Lapisan pertahanan tambahan; belum dites di PC |
| **22 November 2026 (v103.1)** | `approval_policy.py` digabung ke `server.py` (fungsi `_ap_classify`, perilaku sama) dan berkasnya dihapus dari repositori. Blok gabungan awal masih memakai versi lama sehingga tiga perbaikan v102.1 hilang (`operator` di daftar impor, atribut berawalan satu garis bawah, string berisi `__`); ketiganya dipasang kembali dan `import ast` yang dobel dibuang. Hasil pemeriksa cocok dengan berkas lama pada 27 perintah uji. Belum dites di PC |
| **22 November 2026 (pohon berkas)** | Baris `rea_extract.py` dan `rea_binary.py` dihapus dari pohon berkas karena belum disertakan di repositori. Keduanya tetap tercantum di tabel berkas sebagai modul opsional; tanpa keduanya, `--list`, `--extract`, `--hex`, dan `--compare` pada `rea_triage.py` hanya menampilkan pesan "tidak ditemukan", sedangkan fitur lain (termasuk `--assets*`) tidak terpengaruh |
| **22 November 2026 (penggabungan)** | `rea_assets.py` digabung ke `rea_triage.py` (perilaku tidak berubah, VERSION tetap 99.1). CLI mandiri `python rea_assets.py` diganti opsi `--assets`, `--assets-extract`, `--assets-carve`, `--formats`, dan `--plugins` di `rea_triage.py`. `rea_extract.py` dan `rea_binary.py` belum digabung dan belum disertakan di repositori. Belum dites di PC |
| **22 November 2026 (v102.1)** | `iris_games.py`: pemicu isi ulang dan pemilihan teka-teki kini memakai daftar `dimainkan` (semua id yang pernah muncul), bukan jendela `riwayat` 30 id, sehingga pembuatan otomatis tidak lagi macet pada bank lebih dari 32 teka-teki; berkas simpanan lama dimigrasi. `approval_policy.py`: celah dunder-lewat-string (`operator.attrgetter`, `sys._getframe`, `str.format` berisi `__`) ditutup. Belum dites di PC (tes otomatis untuk perubahan ini tidak disertakan di repositori) |
| **20 November 2026** | Sinkron dengan kode yang diunggah. `rea_triage.py` v99.1 (gabungan v98.6 dan v99.0, semua tambahan aditif) dan berkas baru `rea_assets.py` (kemudian digabung ke `rea_triage.py` pada 22 November; v99.0, Asset Explorer: isi model 3D, animasi, tekstur, audio, arsip, SQLite, dan carving); `approval_policy.py` (v99.1, izin otomatis baca-saja, opt-in, bawaan mati) dan `example_plugin.py` (contoh plugin parser). `server.py` v99.2 dan v99.3 (ringkasan analisis Hermes ikut ke catatan Iris; blok fakta triase tidak dipindai sebagai path sandbox) dan v102 (audit keamanan: penjaga `Host`, token wajib di jalur `uvicorn`, kartu izin tanpa pemotongan, symlink, penyaringan rahasia di riwayat, dan lainnya; lihat [Keamanan](#keamanan)). Belum dites di PC |
| **19 November 2026 (peluncur v1.3.1)** | `iris-update.ps1`: setelah `npm update`, biner Electron (`node_modules\electron\dist\electron.exe`) yang hilang dideteksi dan diunduh ulang lewat `install.js` (fungsi `Repair-Electron`); `npm update` kadang mengganti paket tanpa mengunduh biner dan tetap mengembalikan kode 0. Cek update untuk Overlay kini menampilkan "update" bila biner hilang. `iris-doctor.ps1`: saran perbaikan biner Electron diperjelas; server Iris yang belum jalan dan drive yang bukan drive sistem, proyek, WSL, atau node kini dilaporkan sebagai INFO, bukan WARN (drive yang dipakai Iris tetap WARN atau GAGAL bila menipis). Hanya skrip `.ps1` yang berubah dan skrip tertanam di exe, jadi bangun ulang `IrisLauncher.exe` dengan `build.bat` (versi yang tampil di exe tetap 1.3). Doctor sudah dicoba di PC (0 WARN); `Repair-Electron` belum diuji dengan electron.exe yang sengaja dihapus. |
| **19 November 2026 (v101)** | Tinjauan kode `main.js`, `preload.js`, `iris_web.py`, `iris_games.py`, `iris_translate_img.py`, dan `server.py` menghasilkan pengerasan: pemeriksaan pengirim IPC, izin mikrofon saja, sesi terpisah untuk jendela bantu, nama berkas aman dan penulisan `wx`, pembersihan `iris_web.py` untuk `shot` dan elemen, batas piksel terjemah layar, `/tekateki` menolak tebakan negatif dan pilihan ganda serta tidak lagi salah menolak teka-teki karena substring, peringatan `COMPANION_HOST`, dan komentar `preload.js` (10 slot akun) dikoreksi. Belum dites di PC |
| **19 November 2026 (lanjutan)** | Terjemah layar: pilih area dengan menyeret (v90) dan, sebagai v99, area kecil diperbesar otomatis, hasil ditempel di atas area asli, dan ulangi area terakhir (`Ctrl+Alt+Y`, `/terjemah ulang`); `/rea xref` dan `/rea disasm` tersambung ke `server.py` lewat `rea_api`; seret-lepas file ke overlay = `/rea cepat`. Perbaikan v91 dari tinjauan 13 November: daftar putih `app://` di `main.js`, `_SECRET_RE` hanya menolak 13 sampai 19 digit, regex fakta game tidak lagi menangkap `Tujuan: pahami`, dan CSS chip `#webpill` benar-benar berlaku. Berkas berubah: `main.js`, `preload.js`, `index.html`, `server.py` (`rea_triage.py` tetap v98). Belum dites di PC. Catatan penomoran: "v91" di kode dipakai dua kali (`/rea` triase lokal dan perbaikan keamanan ini), dan nomor v99 diambil sebagai nomor berikutnya setelah v98 |
| **19 November 2026** | `rea_triage.py` v98 "RE Lab" untuk PE x86 / x64: peta panggilan API per fungsi, xref string, peringkat fungsi menarik, anti-analisis tingkat instruksi, API hashing, dan stack string (aksi `re`, `xref`, `disasm`); status v95 sampai v97 dicatat dari kode yang diunggah. Belum dites di PC |
| **12 November 2026** | Game teka-teki `/tekateki`; `rea_triage.py` v95 sampai v97 (berkas baru `rea_extract.py` dan `rea_binary.py`); audit kode dengan tiga perbaikan: Mode fokus memberi tahu `main.js` lewat `setQuiet` di `preload.js`, pembersihan `iris_web.py` kini mencakup `title`, `url`, `host`, dan `name`, serta kalimat Jepang yang sebenarnya bukan Jepang diperbaiki atau tampil tanpa suara (`jp_speakable()`). Belum dites di PC |
| **11 November 2026** | Klip gerak VRMA dipakai jauh lebih sering: tag emosi, frasa ucapan, sentuhan, dan gerak idle memakai klip, dan lima klip seluruh badan ditambahkan; lihat [Animasi klip VRMA](#animasi-klip-vrma) |
| **10 November 2026 siang** | `/rea` v94: celah ReDoS dan injeksi prompt lewat isi sampel ditutup, triase lokal diperluas ke ELF, PDF, OLE2, RTF, LNK, dan skrip |
| **10 November 2026** | Perintah `/rea` untuk membedah file secara statis lewat Hermes, dengan triase lokal tanpa model; folder kerja agen bisa ditambah (mis. Downloads); terminal agen kembali di sandbox Docker tanpa jaringan |
| **8 November 2026** | Statistik fokus `/statistik`, kuis kana `/kana`, sapaan sesuai waktu `/sapa`; tombol putar suara pada ucapan otomatis; bubble menghindari menu yang terbuka; penolakan lewat kartu izin tidak lagi disampaikan Iris sebagai "gagal" |
| **Sebelum 8 November 2026** | Agen Hermes di sandbox Docker dengan persetujuan lewat kartu di overlay; tombol Stop menghentikan agen Hermes; status server di peluncur lewat `/ping`; VOICEVOX di GPU; jeda sambung ulang WebSocket bertahap; perbaikan path berspasi; terjemah layar OCR Jepang/Inggris dengan suara dan pratinjau besar; ikon tray berwarna; tawaran aksi saat menyalin; ekspor/impor konfigurasi; `/rangkum`. Lihat [Keamanan](#keamanan) dan [Status pengujian](#status-pengujian) |

---

## Lisensi

Repositori ini dapat dilihat publik, tetapi **hak cipta dilindungi (All rights reserved)**: kode tidak boleh disalin, dimodifikasi, disebarkan, atau dipakai ulang tanpa izin tertulis, lihat [LICENSE](LICENSE). Aset pihak ketiga (model, suara, gambar karakter) mengikuti lisensi masing-masing pembuatnya.

---

<p align="center">
  Dibuat oleh <strong>KangJiho</strong>
</p>
