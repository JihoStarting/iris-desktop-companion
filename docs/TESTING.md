<p align="center"><img src="img/hdr/tes.svg" width="100%" alt="IRIS dokumentasi, Tes dan CI"></p>

# Tes dan CI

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
  <a href="PEMECAHAN-MASALAH.md">11 Pemecahan masalah</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <b>15 Tes dan CI</b>
</sub></p>
<!-- iris-docs-nav:end -->

---

Dokumen ini menjelaskan pemeriksaan otomatis di repositori: apa yang dijalankan, apa yang dijaganya, bagaimana menjalankannya di komputermu, dan **apa yang tidak dibuktikannya**. Hasil uji manual di overlay sungguhan ada di [Status pengujian](STATUS.md).

## Lapisan pemeriksaan

| Lapisan | Perintah | Yang dijaga |
|---|---|---|
| Linter Python | `python -m ruff check` | Galat nyata (`E9`, `F` termasuk variabel tak terpakai), `except: pass` tanpa alasan (`S110`), dan `raise` di dalam `except` tanpa `from` (`B904`) |
| Linter JavaScript | `npm run lint` | `eslint.config.js`: `no-unused-vars` dan aturan galat nyata lain; folder aset dan pihak ketiga diabaikan |
| Tes Python | `python -m pytest tests -q` | 78 tes: gerbang izin agen (termasuk ujung ke ujung `/ws`), pembaca `.env`, kebijakan HTTP bersama, log terstruktur, path berspasi, dan `/ws` melawan Hermes palsu |
| Skrip mandiri | `python tests\test_sandbox.py`, `python tests\test_web_injection.py` | Sandbox agen (26 cek) dan pagar injeksi isi web |
| Tes Node | `npm test` | 40 tes: `/cadangan` dan `/pulihkan` (11), penjaga keamanan `main.js` (19), penempatan kartu di tepi layar (10) |
| Tautan dokumentasi | `python scripts/cek_docs.py` | Tautan berkas, gambar, dan jangkar judul di README dan `docs/` tidak rusak |
| Audit dependensi | `npm audit --omit=dev`, `pip-audit -r requirements.lock.txt --no-deps` | Kerentanan yang sudah diketahui di dependensi produksi |

## Menjalankan di komputermu

```powershell
pip install -r requirements-dev.txt          # sekali saja
python -m ruff check
python -m pytest tests -q                    # butuh pytest.ini (pythonpath = backend)

$env:PYTHONPATH = "backend"
python tests\test_sandbox.py
python tests\test_web_injection.py
Remove-Item Env:PYTHONPATH

npm ci                                       # atau npm install
npm run lint
npm test
python scripts/cek_docs.py
```

Satu berkas saja: `python -m pytest tests\test_approval_gate.py -q` atau `node --test tests/main_security.test.js`.

## CI (GitHub Actions)

Berkasnya `.github/workflows/ci.yml`. Berjalan pada push ke `main` dan pada pull request; hanya `audit` yang juga berjalan tiap Senin 03.00 UTC.

```mermaid
flowchart LR
  P["push ke main / pull request"] --> PY["python<br>ruff, pytest, 2 skrip mandiri<br>Ubuntu 3.11 + 3.12, Windows 3.11"]
  P --> ND["node<br>npm ci, eslint, node --test<br>Ubuntu + Windows, Node 22.12"]
  P --> DK["dokumentasi<br>cek_docs.py"]
  P --> AU["audit<br>npm audit + pip-audit"]
  J["Senin 03.00 UTC"] --> AU
```

- `audit` sengaja terpisah supaya advisori baru tidak menggagalkan job tes.
- `concurrency` membatalkan jalannya CI lama di cabang yang sama saat ada push baru.
- Job Windows ada karena proyeknya berjalan di Windows (path `D:\`, PowerShell, pemetaan sandbox); tes yang hanya lulus di Linux tidak cukup.
- Status terbaru: lencana CI di README atau tab *Actions* repositori. Hasil run yang sudah dilihat dicatat di [Status pengujian](STATUS.md).

## Yang tidak dibuktikan tes

Hampir semua tes memakai stub dan layanan palsu. Tes yang lulus berarti **logikanya benar menurut tiruan**, bukan bahwa fitur berjalan di overlay.

| Tes | Yang belum dibuktikan |
|---|---|
| `main_security.test.js` | Penangan benar-benar terpasang dan terpanggil di Electron sungguhan |
| `ctx_placement.test.js` | Tampilan akhir kartu di layar dengan skala 125% atau 150% dan banyak monitor |
| `backup_restore.test.js` | Dialog berkas asli dan penulisan ke Downloads |
| `test_ws_hermes_palsu.py` | Hermes, 9Router, dan VOICEVOX yang asli |
| Semua | Peluncur (`IrisLauncher.exe`) dan skrip PowerShell |

## Menulis tes baru

### Tes JavaScript yang memotong kode dari sumber

`app.js`, `ctx.js`, dan `main.js` bukan modul, jadi tidak bisa di-`require`. Pola yang dipakai: baca berkas sumber, potong fungsi atau blok yang dibutuhkan, lalu jalankan di `vm` dengan objek tiruan (`localStorage`, `window.companion`, Electron `app` dan `shell`). Contoh pemotong fungsi ada di `tests/main_security.test.js` (`fnSrc`, `lineSrc`) dan `tests/ctx_placement.test.js`. Keuntungannya: yang diuji adalah kode asli, bukan salinan, sehingga tes ikut gagal kalau kodenya diubah.

Jebakan yang sudah pernah kena:

- **`deepEqual` antar-realm gagal.** Objek yang dibuat di dalam `vm` punya prototipe lain, jadi `assert.deepEqual` menolak yang secara isi sama. Ubah dulu lewat `JSON.parse(JSON.stringify(x))`.
- **Tiruan yang tidak pernah selesai membuat tes *dibatalkan*, bukan gagal.** Contoh: `spawn` palsu yang tidak memanggil handler `exit`. Hitungan `# fail` tetap 0 padahal ada yang salah; cek juga `# cancelled`.
- **Akhir baris.** `main.js` dan `ctx.js` memakai CRLF (bahkan campuran CR). Normalkan dengan `.replace(/\r\n/g, '\n')` sebelum mencari penanda.

### Uji tesnya sendiri (kerusakan sengaja)

Tes yang tidak pernah gagal tidak membuktikan apa pun. Sebelum menganggap selesai, rusak kodenya di salinan sementara (mis. izinkan `http` di mana saja, hapus satu kata dari daftar terlarang) dan pastikan tes menjadi merah. `main_security.test.js` diuji dengan delapan kerusakan seperti itu.

### Tes Python untuk `/ws`

Server menolak koneksi tanpa token dan dengan `Host` yang tidak dikenal (kode 1008, sejak v102). Tes ujung ke ujung harus menimpa ketiganya:

```python
with patched(COMPANION_TOKEN="", ALLOW_NO_TOKEN=True,
             ALLOWED_HOSTS=server.ALLOWED_HOSTS | {"testserver"}):
    ...
```

Nilai lain yang memengaruhi hasil (mis. `AGENT_APPROVAL_CMD_MAX`) sebaiknya dipatok sendiri di tes. Server membaca `~/.env` lebih dulu, jadi `.env` pribadi bisa mengubah hasil tes yang tidak mematoknya.

### Daftar periksa sebelum membuka pull request

1. `python -m ruff check`, `npm run lint`, `python -m pytest tests -q`, `npm test`, dan `python scripts/cek_docs.py` bersih.
2. Tes baru gagal bila kode yang dijaganya dirusak.
3. [Status pengujian](STATUS.md) dan [Riwayat pembaruan](CHANGELOG.md) disesuaikan; fitur yang belum dicoba di overlay ditandai *Belum diuji*.

## Pemeriksa tautan dokumentasi

`scripts/cek_docs.py` (hanya pustaka standar) memeriksa `README.md` dan `docs/*.md`:

- tautan relatif ke berkas dan folder, serta gambar (`![](...)` dan `<img src>`);
- tautan ke judul bagian (`#jangkar`), di berkas yang sama maupun berkas lain, dengan aturan jangkar ala GitHub (judul kembar mendapat `-1`, `-2`).

Tautan `http(s)`, tautan di dalam blok kode, dan isi komentar HTML tidak diperiksa. Berkas hilang membuat kode keluar 1; jangkar rusak hanya peringatan kecuali memakai `--strict`.

## Masalah yang sudah dikenal

- **`pytest.ini` wajib ada.** Tanpanya pytest tidak menemukan `server` dan ikut memuat dua skrip mandiri yang memanggil `sys.exit`, lalu gagal saat pengumpulan.
- **`ruff` tidak dikenali di PowerShell.** Pakai `python -m ruff`.
- **Perbedaan akhir baris (CRLF dan LF)** bisa membuat satu berkas tampak berubah seluruhnya di `git diff`. Samakan dengan yang ada di `main` sebelum commit.

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="CCTV.md">← CCTV</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"></td>
</tr></table>
<!-- iris-docs-nav:end -->
