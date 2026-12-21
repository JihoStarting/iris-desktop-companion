<p align="center"><img src="img/hdr/arsitektur.svg" width="100%" alt="IRIS dokumentasi, Arsitektur"></p>

# Arsitektur dan teknologi

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <a href="PERINTAH.md">03 Perintah</a> &nbsp;·&nbsp;
  <a href="PANDUAN.md">04 Panduan</a> &nbsp;·&nbsp;
  <a href="KONFIGURASI.md">05 Konfigurasi</a> &nbsp;·&nbsp;
  <a href="PELUNCUR.md">06 Peluncur</a> &nbsp;·&nbsp;
  <b>07 Arsitektur</b> &nbsp;·&nbsp;
  <a href="STRUKTUR.md">08 Struktur</a> &nbsp;·&nbsp;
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
| Electron (`electron/main.js`, `renderer/index.html`, `renderer/app.js`, `electron/preload.js`, `renderer/ctx.js`, `electron/ctx-main.js`) | Wajah dan suara (overlay). `index.html` memuat markup dan CSS, sedangkan seluruh logika (avatar VRM, bubble, perintah, palet, monitor, lampiran) ada di `app.js` yang dimuat sebagai modul. CSP `script-src 'self'` plus satu hash untuk import map. `ctx.js` (renderer) dan `ctx-main.js` (sisi main, handler `ctx-*`) menjalankan widget HUD: jam, cuaca, agenda `.ics`, tugas, lagu, penyimpanan, dan jaringan |
| `backend/server.py` (FastAPI + WebSocket) | Otak dan penghubung antar layanan |
| 9Router | Gerbang LLM dengan endpoint kompatibel OpenAI |
| VOICEVOX | Sintesis suara (TTS) |
| Hermes Agent (WSL2) | Tangan dan memori: menjalankan tugas di komputer |
| `backend/iris_web.py` | CLI untuk membaca panel mini-browser (dipakai agen) |
| `backend/iris_translate_img.py` | OCR dan penggambar ulang terjemahan layar (winocr atau Tesseract) |
| `backend/iris_docs.py` | Pengolah dokumen untuk `/pdf`, `/docx`, `/gabung`, alat PDF dan gambar, `/notulen`, dan `/surat`. Hanya menerima bytes dari `server.py` (yang memvalidasi path), tanpa jaringan dan tanpa mengimpor `server.py`. Juga memuat konversi format (dulu `iris_convert.py`) untuk `/konversi` |
| `electron/cctv/cctv-main.js` | Sisi main fitur [CCTV](CCTV.md): menjalankan `ffmpeg`, katalog dan peta, serta hitung kendaraan di jendela tersembunyi |
| `rea_triage.py` (di repositori: `rea_triage_split/`) | Triase statis file untuk `/rea` (hash, jenis, header, impor, string, IOC, indikasi kemampuan, skor heuristik, draf YARA); hanya pustaka standar Python. Versi saat ini v99.74 (v97 menambah Mach-O, metadata .NET, CTPH, dan perburuan XOR/ADD/ROL; v98 menambah RE Lab untuk PE x86/x64; v99.x menambah Asset Explorer, bytecode Dalvik, metadata .NET + IL, CFG, micro-emulation, ekstraktor konfigurasi, dan deobfuscation skrip; v99.21 sampai v99.74 menambah SerializedFile Unity, RE Lab untuk ELF / Mach-O ARM dan AArch64, dekoder Zstandard, AES-256 untuk Unreal pak, serta disassembler ARM 32-bit dan AArch64 bawaan tanpa `capstone`); sejak 23 November 2026 juga memuat modul ekstraksi container dan Binary Workbench. **Sejak v99.72 kodenya dipecah:** `rea_triage.py` hanya pemuat yang menjalankan 49 bagian di folder `rea_parts/` dalam satu namespace, jadi keduanya harus ikut bersama (CLI dan impor tetap sama; `python build_single.py` menggabungkannya lagi jadi satu berkas) |
| `rea_extract.py` | Penjelajah container untuk `/rea` (ZIP, TAR/gz, GZIP, ISO 9660, ISO PSP). Sejak 23 November 2026 digabung ke `rea_triage.py` (opsi `--ex`); berkas terpisah tidak diperlukan |
| `rea_binary.py` | Binary Workbench (hex view, data inspector, pencarian, perbandingan, patch berundo). Sejak 23 November 2026 digabung ke `rea_triage.py` (opsi `--bin`); berkas terpisah tidak diperlukan |
| `backend/iris_games.py` | Game teka-teki `/tekateki` (opsional) |

---

## Teknologi

- **Frontend:** Electron, three.js, `@pixiv/three-vrm`
- **Backend:** Python, FastAPI, WebSocket
- **Suara:** VOICEVOX (TTS), faster-whisper (STT, opsional)
- **LLM:** 9Router (endpoint OpenAI-compatible)
- **Agen:** Hermes Agent di WSL2
- **Peluncur:** `IrisLauncher` (C# dan PowerShell, kode di [`IrisLauncher-src/`](../IrisLauncher-src/))

### Alur satu pesan

<p align="center"><img src="img/flow.svg" width="100%" alt="Alur satu pesan dari pengguna sampai avatar, dengan cabang /agen"></p>

Jalur atas adalah obrolan biasa. Awalan `/agen` membelokkan pesan ke cabang bawah: konfirmasi Iris bila tugasnya mengandung kata berbahaya, lalu Hermes bekerja di sandbox Docker tanpa jaringan, dan tindakan berisiko berhenti di kartu izin sampai kamu menjawab. Format pesan dan saluran IPC-nya ada di [Referensi API](API.md).

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="PELUNCUR.md">← Peluncur</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="STRUKTUR.md">Struktur →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
