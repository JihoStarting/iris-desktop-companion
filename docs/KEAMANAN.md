<p align="center"><img src="img/hdr/keamanan.svg" width="100%" alt="IRIS dokumentasi, Keamanan"></p>

# Keamanan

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
  <b>09 Keamanan</b> &nbsp;·&nbsp;
  <a href="STATUS.md">10 Status</a> &nbsp;·&nbsp;
  <a href="PEMECAHAN-MASALAH.md">11 Pemecahan masalah</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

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
- Jembatan baca-saja mati secara bawaan dan berlapis (lihat [bagiannya](PANDUAN.md#jembatan-baca-saja-untuk-hermes)).
- Fitur yang menyentuh privasi (duduk di jendela lain) **mati secara bawaan**.
- Catatan pemakaian LLM (`storage/data/iris-usage.json`, v240) hanya berisi angka per hari, fitur, dan model; tidak ada isi pesan atau balasan. Model cadangan bawaan mati, jadi teks tidak terkirim ke model lain kecuali kamu mengisinya sendiri. Berkas riwayat dan pemakaian tersimpan polos di disk: jangan taruh folder proyek di drive yang tersinkron ke cloud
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

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="STRUKTUR.md">← Struktur</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="STATUS.md">Status →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
