# Arsitektur dan teknologi

[← Kembali ke README](../README.md)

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
| Electron (`main.js`, `index.html`, `app.js`, `preload.js`, `ctx.js`, `ctx-main.js`) | Wajah dan suara (overlay). `index.html` memuat markup dan CSS, sedangkan seluruh logika (avatar VRM, bubble, perintah, palet, monitor, lampiran) ada di `app.js` yang dimuat sebagai modul. CSP `script-src 'self'` plus satu hash untuk import map. `ctx.js` (renderer) dan `ctx-main.js` (sisi main, handler `ctx-*`) menjalankan widget HUD: jam, cuaca, agenda `.ics`, tugas, lagu, penyimpanan, dan jaringan |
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
- **Peluncur:** `IrisLauncher` (C# dan PowerShell, kode di [`IrisLauncher-src/`](../IrisLauncher-src/))

---
