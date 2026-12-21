<p align="center"><img src="img/hdr/pemecahan-masalah.svg" width="100%" alt="IRIS dokumentasi, Pemecahan masalah"></p>

# Pemecahan masalah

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
  <a href="STATUS.md">10 Status</a> &nbsp;·&nbsp;
  <b>11 Pemecahan masalah</b> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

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
| Whisper salah dengar nama atau perintah (mis. "agen" jadi "akun") | Naikkan `IRIS_STT_MODEL` (`small` atau `medium`), tambahkan kata itu ke `IRIS_STT_PROMPT`, dan dekatkan mikrofon. Lihat [Bicara lewat mikrofon](PANDUAN.md#bicara-lewat-mikrofon) |
| Peluncur gagal di langkah WSL | Jalankan `iris-doctor.ps1` dan lihat log di `storage/logs/iris-start.log` |
| Suara VOICEVOX lambat atau GPU tidak terpakai | Cek kotak **Mesin suara VOICEVOX** di Pengaturan peluncur, dan cari `DirectML (device_id=0): OK` di `storage/logs/iris-voicevox.err.log`. Bila unit `voicevox` di WSL masih aktif, matikan: `wsl -d Ubuntu -- systemctl --user disable --now voicevox` |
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
| Overlay kosong atau tidak bereaksi setelah mengganti `index.html` | `index.html` kini hanya memuat markup; logikanya di `app.js`. Salin keduanya bersama ke `renderer/`, dan pastikan `main.js` terbaru (daftar putih `app://` harus mengizinkan `/app.js`) |
| Klip gerak jarang main, atau konsol penuh galat 404 klip | Cek saklar **Gerakan acak** di Pengaturan (mati = tanpa klip acak). Hapus entri `clips.json` yang berkasnya tidak ada. Lihat baris "Klip VRMA aksi siap" di konsol untuk klip dan tag yang benar-benar termuat; `idle` hanya ada di klip yang bertag itu. Lihat [Animasi klip VRMA](PANDUAN.md#animasi-klip-vrma) |
| `/konversi` menjawab "butuh python-docx / openpyxl / pypdf / reportlab" | Paket itu belum terpasang di Python yang menjalankan `server.py`. Pasang ke Python yang sama: `python -m pip install python-docx openpyxl pypdf reportlab` (atau `pip install -r requirements.txt`). Tiap jalur konversi hanya butuh paketnya sendiri, jadi fitur lain tidak terganggu. Cek dengan `python -c "import docx, openpyxl, pypdf, reportlab; print('ok')"` |
| `pip install` berhenti dengan `externally-managed-environment` (WSL / Debian / Ubuntu) | Python sistem dikunci Debian (PEP 668). Pasang di dalam virtual environment (`python3 -m venv ~/iris-venv`, lalu `source ~/iris-venv/bin/activate`), atau di Python Windows bila server berjalan di Windows. Hindari `--break-system-packages` kecuali kamu paham risikonya |
| `python` tidak ditemukan di WSL, tetapi `python3` ada | Di Debian / Ubuntu, nama perintahnya `python3`. Di PowerShell Windows, `python` dan `python3` biasanya menunjuk ke Python Windows yang berbeda dari Python WSL. Paket harus dipasang di Python yang benar-benar menjalankan `server.py`; cek dengan `python -c "import sys; print(sys.executable)"` dari terminal yang sama |
| `/konversi` membuat PDF tanpa gambar dan tata letak asli, atau menolak `.doc` / `.xls` lama | Fitur itu butuh LibreOffice. Pasang dari libreoffice.org lalu restart server. Bila server berjalan di WSL, pasang versi Linux-nya di WSL (`soffice.exe` milik Windows tidak bisa membaca folder sementara Linux), atau jalankan server di Windows dan isi `IRIS_SOFFICE` |
| `/konversi` mengubah PDF jadi Word tetapi isinya kosong atau ditolak | PDF hasil pindai atau foto tidak punya lapisan teks. Ubah halamannya jadi gambar dengan `/pdf2img`, lalu baca dengan `/ocr word` |
| PDF hasil `/konversi` menulis `?` untuk huruf Jepang atau non-Latin | Tidak ada font Unicode yang ditemukan. Isi `IRIS_CONV_FONT` dengan path file `.ttf` yang memuat hurufnya |
| Excel menampilkan CSV hasil `/konversi` dengan angka dan huruf rusak | Berkas ditulis UTF-8 dengan BOM, yang dikenali Excel Windows. Buka lewat Data, Dari Teks / CSV, dan pilih UTF-8; pemisah kolom mengikuti pengaturan regional Excel (titik koma di Indonesia) |
| `/statistik llm` menjawab "Belum ada catatan pemakaian" | Belum ada panggilan model sejak pencatatan ada, atau `IRIS_USAGE=0`. Agen Hermes dan teka-teki memang tidak dihitung. Cek `storage/data/iris-usage.json` |
| Model cadangan tidak pernah dipakai | `NINEROUTER_FALLBACK_MODEL` kosong atau sama dengan model utama, galatnya bukan sementara (hanya timeout, 429, 5xx yang memicunya; 429 dan 5xx diulang sekali di model utama dulu), atau balasan sudah mulai keluar; komentar layar otomatis (`/pantau`) juga tidak memakainya. Cek log server: `pindah ke model cadangan` |
| `/tekateki harian` bilang sudah selesai | Tantangan harian hanya bisa diselesaikan sekali per hari; besok ada yang baru. `/tekateki skor` menampilkan status hari ini |
| Riwayat atau pemakaian "hilang" setelah update | Berkas kini di `storage/data/`; berkas lama di root dipindahkan otomatis saat server start. Log ada di `storage/logs/` |

Untuk diagnosis lebih lanjut, jalankan overlay dengan `npm start`, buka DevTools dengan `Ctrl+Alt+D`, dan cek tab Console (DevTools tidak tersedia di versi rilis).

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="STATUS.md">← Status</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="CHANGELOG.md">Changelog →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
