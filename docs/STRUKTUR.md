<p align="center"><img src="img/hdr/struktur.svg" width="100%" alt="IRIS dokumentasi, Struktur"></p>

# Struktur proyek dan aset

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
  <b>08 Struktur</b> &nbsp;·&nbsp;
  <a href="KEAMANAN.md">09 Keamanan</a> &nbsp;·&nbsp;
  <a href="STATUS.md">10 Status</a> &nbsp;·&nbsp;
  <a href="PEMECAHAN-MASALAH.md">11 Pemecahan masalah</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

---

## Struktur proyek

```
.
├── electron/                # proses utama Electron dan CCTV
│   ├── main.js              # proses utama Electron (jendela, tray, IPC)
│   ├── preload.js           # jembatan aman antara renderer dan main
│   ├── ctx-main.js          # sisi main untuk widget HUD: cuaca Open-Meteo (plus nama tempat dari koordinat lewat Nominatim), pembaca NAMA program depan dan lagu (PowerShell), kalender .ics, kartu penyimpanan dan jaringan, cuaca per jam (v252); dimuat main.js lewat require
│   ├── cctv/cctv-main.js    # CCTV: ffmpeg, katalog, peta, dinding, dan hitung kendaraan
│   ├── cctv/cctv-core.js    # pengurai alamat, portal, dan argumen ffmpeg
│   ├── cctv/cctv-preload.js # jembatan sempit jendela CCTV
│   ├── cctv/cctv.html       # tampilan jendela CCTV
│   └── cctv/cctv-alat.js    # node electron/cctv/cctv-alat.js cek | siapkan
├── renderer/                # antarmuka layar yang dimuat overlay
│   ├── index.html           # markup dan CSS overlay (HUD, Command Deck, palet, monitor sistem)
│   ├── app.js               # logika overlay (modul): avatar VRM, bubble, perintah /, palet, aura, monitor, lampiran
│   └── ctx.js               # Konteks dan widget HUD di renderer (jam, cuaca, agenda, tugas, timer, lagu, aplikasi, status Iris, penyimpanan); dimuat dari ujung app.js lewat import('/ctx.js')
├── backend/                 # kode Python
│   ├── server.py            # backend FastAPI + WebSocket (termasuk pemeriksa izin otomatis baca-saja, v103.1)
│   ├── iris_web.py          # CLI untuk membaca panel mini-browser (dipakai agen)
│   ├── iris_translate_img.py # OCR dan penggambar terjemahan layar
│   ├── iris_docs.py         # foto -> PDF / Word, alat PDF dan gambar, /notulen, /surat, konversi format (Pillow wajib; pypdf, python-docx, OpenCV, pypdfium2, reportlab, Tesseract opsional)
│   ├── iris_http.py         # klien HTTP bersama: preset timeout dan retry aman (v257)
│   ├── iris_log.py          # logging terstruktur: log_print, berkas berotasi storage/logs/iris-server-app.log, rahasia disamarkan (v257)
│   └── iris_games.py        # game teka-teki /tekateki (opsional)
├── rea_triage_split/        # kode REA di repositori: rea_triage.py (pemuat, v99.74), rea_parts/ (49 bagian, p01 sampai p49), build_single.py (menggabungkan lagi jadi satu berkas), dan tes (test_*.py). Folder ini dibaca langsung oleh backend/server.py dari folder proyek (salinan di samping server.py juga dikenali); rea_triage.py dan rea_parts/ wajib bersama
├── example_plugin.py        # contoh plugin parser untuk Asset Explorer (format DEMO), dengan helper `_aman()` (menyaring nama dari data paket) dan `_unik()` (mencegah dua entri jatuh ke path yang sama), serta saklar `STRICT` (paket rusak: tulis semua atau tidak sama sekali)
├── rea_plugins/             # plugin parser Asset Explorer: rpa_renpy.py (Ren'Py RPA-2.0 / 3.0), xp3_kirikiri.py (KiriKiri XP3, tanpa dekripsi); muat lewat REA_PLUGINS
├── test_rea_plugins.py      # tes kedua plugin dengan host tiruan (python test_rea_plugins.py); simpan di luar folder plugin
├── test_rea_host.py         # tes kedua plugin di host asli (python test_rea_host.py <path/rea_triage.py>)
├── test_example_plugin.py   # tes example_plugin.py dan pembuat sampel PCK (python test_example_plugin.py; tanpa rea_triage.py)
├── test_jadwal.js           # tes /jadwal di Node (node test_jadwal.js; membaca app.js di folder yang sama)
├── test_uji.js              # tes /uji di Node (node test_uji.js; membaca app.js di folder yang sama)
├── test_pagi.js             # tes /pagi di Node (node test_pagi.js; membaca app.js di folder yang sama)
├── test_kartu_dari.js       # tes sisi overlay /kartu dari di Node (node test_kartu_dari.js)
├── test_kartu_dari.py       # tes sisi server /kartu dari (python test_kartu_dari.py [backend/server.py]; fungsi asli lewat ast, model palsu)
├── rea_samples.py           # pembuat arsip RPA / XP3 / DEMO / Godot PCK sintetis untuk tes
├── storage/                 # data dan keluaran runtime: data/ (iris-history.json, iris-usage.json), logs/ (log peluncur dan server); tidak masuk repositori
├── data/                    # tekateki.json (bank bawaan); tekateki_dinamis.json dan tekateki_state.json dibuat saat dipakai
├── rea-reports/             # laporan /rea (dibuat saat dipakai; jangan di-commit)
├── requirements.txt         # dependency Python
├── package.json             # dependency Node; "private": true, engines.node >=22.12, versi 1.4.2 (sama dengan lencana README)
├── package-lock.json        # versi dependency Node yang terkunci (termasuk eslint, @eslint/js, globals)
├── eslint.config.js         # eslint (flat config): aturan sempit, galat nyata saja (termasuk no-unused-vars); mengabaikan _cadangan/, vv-engine*/, models/, screens/, dst.
├── ruff.toml                # ruff: pilihan E9, F (F841 aktif), S110, dan B904; rea_triage_split dikecualikan (potongan yang digabung saat dibangun)
├── pytest.ini               # testpaths = tests, pythonpath = backend, dan pengecualian dua skrip mandiri
├── requirements-dev.txt     # dependency tes dan linter Python (pytest, ruff, dan pendukung); server memakai requirements.txt
├── .env.example             # contoh konfigurasi
├── .gitignore               # berkas yang tidak masuk repositori
├── LICENSE                  # lisensi
├── README.md                # dokumen ini
├── .github/workflows/       # CI: ruff, pytest, dua skrip tes mandiri (Python 3.11 dan 3.12 di Ubuntu, 3.11 di Windows), eslint dan node --test (Ubuntu dan Windows, npm ci), tautan dokumentasi, audit npm + pip-audit
├── IrisLauncher-src/        # kode sumber peluncur: IrisLauncher.cs dan skrip iris-start, iris-stop, iris-service, iris-hermes, iris-doctor, iris-update, iris-backup, iris-sign (.ps1)
├── vv-engine/               # engine VOICEVOX (tidak ada di repositori, letakkan sendiri)
├── scripts/
│   ├── buat_klip_vrma.py    # skrip pembuat klip animasi VRMA
│   ├── cek-cancel-hermes.py # skrip ukur pembatalan tugas Hermes (tanpa stop)
│   ├── cek_docs.py          # pemeriksa tautan, gambar, dan jangkar di README dan docs/ (dipakai CI)
│   └── cek-stop-hermes.py   # skrip uji tombol Stop menghentikan agen Hermes
├── tools/dev/               # skrip dan patch sementara: bench_strings.py, bench_rs.py, patch_data_dir.py, patch_logdir.py, dan *.patch (restruktur-penuh, cctv-ke-electron, pemakaian-llm, model-cadangan, tekateki-harian, rapiin-kode)
├── dev/
│   └── test_client.html     # halaman tes koneksi (hanya untuk pengembangan, tanpa token)
├── tests/                   # tes otomatis: test_approval_gate.py, test_envreader.py, test_iris_http.py, test_iris_log.py, test_path_berspasi.py, test_ws_hermes_palsu.py (pytest); backup_restore.test.js, main_security.test.js, dan ctx_placement.test.js (node --test); test_sandbox.py dan test_web_injection.py (skrip mandiri); iris_fakes.py (layanan palsu bersama)
└── docs/
    ├── QUICKSTART.md        # 01 panduan mulai cepat
    ├── FITUR.md             # 02 daftar fitur
    ├── PERINTAH.md          # 03 perintah chat, alias, dan pintasan keyboard
    ├── PANDUAN.md           # 04 panduan per fitur
    ├── KONFIGURASI.md       # 05 variabel .env dan opsi IRIS_*
    ├── PELUNCUR.md          # 06 IrisLauncher.exe
    ├── ARSITEKTUR.md        # 07 komponen dan sambungannya
    ├── STRUKTUR.md          # 08 dokumen ini
    ├── KEAMANAN.md          # 09 pengaman berlapis
    ├── STATUS.md            # 10 status pengujian dan rencana
    ├── PEMECAHAN-MASALAH.md # 11 gejala umum
    ├── CHANGELOG.md         # 12 riwayat pembaruan
    ├── API.md               # 13 HTTP, WebSocket /ws, dan IPC Electron
    ├── CCTV.md              # 14 CCTV God Eye
    ├── TESTING.md           # 15 tes dan CI
    └── img/                 # banner, diagram (architecture, flow, codemap, security, ...), ikon, header per dokumen
```

---

## Peta kode

<p align="center"><img src="img/codemap.svg" width="100%" alt="Ukuran dua belas modul utama IRIS dalam baris kode, dikelompokkan menurut Electron, renderer, dan Python"></p>

Pembagian kerjanya: **renderer** (`renderer/app.js`, `renderer/index.html`, `renderer/ctx.js`) menggambar avatar dan menjalankan perintah `/`; **Electron** (`electron/main.js`, `electron/preload.js`, `electron/ctx-main.js`) memegang jendela, tray, hotkey, dan semua hal yang menyentuh sistem; **Python** (`backend/server.py` dan modul `backend/iris_*.py`) menjadi otak yang menghubungi model, suara, dan Hermes. Antarmuka antar lapisan dirinci di [Referensi API](API.md).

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
    ├── pose_sedih.vrma, pose_kesal.vrma, pose_miring_malu.vrma, lihat_kiri_kanan.vrma   # pose kepala (Animation Pack 2, v159)
    ├── dagu.vrma, melambai.vrma, hormat.vrma, tari_ceria.vrma, duduk_iris.vrma   # klip seluruh badan
    └── lompat_gembira.vrma, pose_kemenangan.vrma, mengantuk.vrma, menunjuk_depan.vrma, pose_melambaikan_kecil.vrma, membungkuk_sopan.vrma, duduk_santai.vrma   # Animation Pack 2 (v159) dan cadangan klip duduk
```

Klip gerak sederhana bisa dibuat sendiri dengan `python scripts\buat_klip_vrma.py` dari folder proyek; skrip ini menulis `.vrma` dan `clips.json` ke `assets/animations/`. Skrip itu dapat menimpa `clips.json`, jadi cadangkan dulu bila kamu sudah menyetel tag sendiri. Klip seluruh badan (`dagu`, `melambai`, `hormat`, `tari_ceria`, `duduk_iris`) bukan hasil skrip itu; pastikan kamu punya hak pakainya sebelum mempublikasikannya.

Pastikan kamu memiliki hak pakai atas model dan aset yang kamu gunakan.

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="ARSITEKTUR.md">← Arsitektur</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="KEAMANAN.md">Keamanan →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
