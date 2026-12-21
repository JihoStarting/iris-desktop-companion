<p align="center"><img src="img/hdr/api.svg" width="100%" alt="IRIS dokumentasi, Referensi API"></p>

# Referensi API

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
  <b>13 API</b> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

---

## Referensi API

Dokumen ini untuk orang yang ingin membaca, menguji, atau menyambungkan sesuatu ke IRIS: tiga permukaan yang ada di kode, yaitu **HTTP** dan **WebSocket** milik `server.py`, serta **IPC** antara halaman overlay dan `main.js` lewat `preload.js`. Isinya dicocokkan dengan kode pada 14 Desember 2026 (lihat [Status](STATUS.md) untuk batasnya: kode dibaca, tidak dijalankan).

<p align="center"><img src="img/flow.svg" width="100%" alt="Alur satu pesan dari pengguna sampai avatar, dengan cabang /agen lewat kartu izin ke Hermes dan sandbox Docker"></p>

| Permukaan | Pihak | Pengaman utama |
|---|---|---|
| [HTTP](#http) | `server.py` di `127.0.0.1:8765` | Hanya loopback untuk rute `/internal/*`; `COMPANION_TOKEN` untuk detail `/health` |
| [WebSocket `/ws`](#websocket-ws) | Overlay ke `server.py` | Pemeriksaan `Origin`, header `X-Iris-Token` (dibandingkan konstan-waktu), batas koneksi |
| [IPC Electron](#ipc-electron) | `app.js` ke `main.js` | `contextBridge`; handler yang sensitif memeriksa pengirimnya (hanya jendela overlay) |

---

### HTTP

Server mendengar di `COMPANION_HOST:COMPANION_PORT` (bawaan `127.0.0.1:8765`).

| Rute | Metode | Fungsi |
|---|---|---|
| `/` | GET | Halaman info singkat dengan tautan ke `/health`. Bukan antarmuka chat: browser tidak bisa mengirim header token |
| `/ping` | GET | `{"ok": true}`. Murni untuk memastikan proses hidup; tidak memeriksa layanan lain, jadi tetap cepat walau Hermes mati |
| `/health` | GET | Status VOICEVOX, 9Router, dan Hermes. Hasil di-cache 3 detik dan pemeriksaan serentak digabung jadi satu. **Tanpa** header `X-Iris-Token` yang benar hanya `state` dan status ringkas per layanan yang keluar; dengan token, detail lengkap |
| `/internal/identity?nonce=<hex>` | GET | Bukti identitas server untuk klien lokal (peluncur, overlay) **sebelum** mereka mengirim token. Klien memilih `nonce` (32 sampai 128 karakter heksadesimal huruf kecil); server membalas `{"proof": HMAC-SHA256(COMPANION_TOKEN, "iris-identity:" + nonce)}`. Proses lain yang menduduki port tidak tahu token, jadi tidak bisa menghitung bukti ini, dan nonce pilihan klien mencegah pemutaran ulang. Hanya loopback |
| `/internal/service-state` | POST | Dipanggil peluncur sebelum mematikan layanan: `{"service": "hermes\|9router\|voicevox\|all", "state": "on\|off"}`. Status `off` dipercaya selama `IRIS_SVC_OFF_TTL` (bawaan 600 detik) supaya `/health` tidak menunggu timeout ke layanan yang sengaja dimatikan. Wajib loopback **dan** token; balasan 403 / 401 / 400 untuk klien asing / token salah / isi tidak valid |

Contoh:

```powershell
curl http://127.0.0.1:8765/ping
curl -H "X-Iris-Token: $env:COMPANION_TOKEN" http://127.0.0.1:8765/health
```

---

### WebSocket `/ws`

Satu koneksi = satu sesi percakapan. Riwayat dipulihkan dari disk saat koneksi dibuka. Pesan berupa JSON teks; ukuran maksimum satu bingkai 32 MB (empat gambar JPEG base64 muat dengan lega).

#### Jabat tangan

1. `Origin` diperiksa dulu. Asal yang tidak diizinkan ditutup dengan kode **1008**.
2. Header **`X-Iris-Token`** harus sama persis dengan `COMPANION_TOKEN`. Salah atau kosong: ditutup dengan **1008**, dan terminal server mencetak alasannya (jumlah karakter dan sidik token, dibatasi sekali per 30 detik per Origin supaya log tidak banjir). Token tidak pernah ditampilkan.
3. Bila koneksi aktif sudah mencapai `IRIS_MAX_WS` (bawaan 8): ditutup dengan **1013**.
4. Setelah diterima, `persona` dan `mood` boleh menyertai tiap pesan; nilainya dibersihkan server.

JSON yang rusak, bukan objek, atau bersarang terlalu dalam tidak mematikan koneksi; server membalas `{"type": "error", ...}` atau mengabaikannya. Bila terlalu banyak tugas pendamping masih berjalan (`IRIS_MAX_AUX_TASKS`, bawaan 64), permintaan baru ditolak dengan pesan `error`.

#### Pesan dari overlay ke server

| `type` | Field utama | Fungsi |
|---|---|---|
| `user` | `text`, `images[]`, `files[]`, `mood`, `auto` | Pesan chat. Awalan `/agen`, `/agent`, atau `/h` dialihkan ke Hermes (lewat kartu konfirmasi bila mengandung kata berbahaya). Dengan `auto: true` + satu gambar = komentar layar otomatis (`/pantau`); tidak pernah menyela balasan yang sedang jalan |
| `stt` | `audio`, `lang` | Rekaman mikrofon untuk faster-whisper |
| `speak` | `jp`, `id`, `emotion`, `prefetch`, `error` | Minta suara VOICEVOX untuk satu kalimat; `prefetch` = pemanasan cache, galatnya diam |
| `local_say` | `text` | Memberi tahu server apa yang baru diucapkan Iris secara lokal (tanpa lewat server), supaya pertanyaan lanjutan nyambung |
| `translate_image` | `images[]`, `lang` (`ja` / `en` / `auto`), `quiet` | Terjemah layar: balasannya gambar dengan teks yang sudah diganti |
| `make_doc` | menurut format | `/pdf`, `/docx`, `/gabung`, `/konversi`, dan alat dokumen lain |
| `ocr` | `images[]`, opsi | `/ocr`: foto atau tangkapan layar jadi teks atau Word |
| `usage` | `days` (1, 7, atau 30) | `/statistik llm`: minta laporan pemakaian model bahasa (v240) |
| `surat` | isian surat | `/surat`: surat resmi dari isian, tanpa model |
| `notulen` | rekaman atau transkrip | `/notulen`: notulen `.docx` |
| `find_files` | `query`, opsi | `/berkas`: cari file lokal menurut nama |
| `cards_extract` | `files[]`, `n` | `/kartu dari <file>`: kartu belajar dari berkas |
| `cards_terms` | `text`, `n` | Kartu istilah-definisi dari teks OCR |
| `funfact` | `topic`, `seen[]` | `/funfact` tanpa mengulang yang sudah tampil |
| `confirm` | `id`, `ok` | Jawaban kartu konfirmasi `/agen` (Jalankan / Batal). Hanya `id` yang sedang tertunda, sekali pakai, dan belum kedaluwarsa (`AGENT_CONFIRM_TTL`) |
| `approval` | `id`, `choice` | Jawaban kartu izin Hermes. **Hanya** `"once"` berarti izin; nilai lain apa pun = tolak |
| `health` | tanpa | Minta status layanan terbaru sekarang (`/status`, klik pil) |
| `cancel` | tanpa | Tombol Stop: batalkan konfirmasi tertunda, tugas yang berjalan, dan terjemah / OCR / notulen |
| `reset` | tanpa | Mulai percakapan baru: semua di atas **plus** riwayat, catatan, fakta sesi, pelajaran, dan teks layar dihapus (termasuk berkas riwayat di disk) |

#### Pesan dari server ke overlay

| `type` | Isi | Keterangan |
|---|---|---|
| `segment` | `text`, `jp`, dan metadata | Satu potong balasan; overlay menampilkannya dan meminta suaranya |
| `voice_cache` | `jp`, `audio` (base64), `moras` | Audio VOICEVOX beserta mora untuk lip-sync |
| `status` | `busy`, `state`, `text`, `elapsed` | Kemajuan tugas panjang (mis. "Masih memproses..." tiap 30 detik saat menunggu Hermes) |
| `done` | `interrupted` | Satu giliran selesai |
| `error` | `message` | Galat yang aman ditampilkan |
| `agent_result` | `text` | Kartu hasil `/agen` dan `/rea` (mentah, tidak diceritakan ulang model) |
| `confirm` / `confirm_end` | `id`, `task` / `state` (`approved`, `cancelled`, `expired`) | Kartu konfirmasi dan penutupnya |
| `approval` / `approval_end` | `id`, rincian perintah / `state` | Kartu izin Hermes dan penutupnya; tanpa jawaban sampai batas waktu = ditolak |
| `stt_result` | `text` | Hasil transkripsi |
| `translate_image_result` | `ok`, `image`, `blocks`, `code`, `message` | Hasil terjemah layar |
| `make_doc_result` | `ok`, `fmt`, `ext`, `pages`, `size`, data berkas | Hasil dokumen; overlay menyimpannya lewat IPC `save-file` |
| `ocr_result` | `ok`, `text`, `chars`, `images` | Hasil `/ocr` |
| `usage_result` | `text` | Laporan pemakaian untuk `/statistik llm` (v240) |
| `find_files_result` | `ok`, `query`, `exts`, `roots`, hasil | Hasil `/berkas` |
| `funfact`, `cards_extract`, `cards_terms` | `ok`, isi | Balasan untuk permintaan sejenis di atas |
| `health` | `state` per layanan | Didorong tiap `IRIS_HEALTH_SEC` detik (bawaan 45, minimum 15) dan saat diminta |

> [!NOTE]
> Bentuk pesan ini adalah kontrak internal antara overlay dan server yang dikembangkan bersama; **bukan API publik yang dijamin stabil**. Field bisa bertambah antarversi. Untuk menguji tanpa overlay, jalankan server dengan `COMPANION_ALLOW_NO_TOKEN=1` dan token kosong **hanya di PC pengembangan**, lalu pakai `dev/test_client.html`.

---

### IPC Electron

`preload.js` mengekspos satu objek, `window.companion`, lewat `contextBridge`. Halaman tidak punya akses Node. Kecocokan tiap saluran dengan `main.js` dan `ctx-main.js` dicek pada 20 Desember 2026: **34 `invoke`**, **15 `send`**, dan **15 pendengar**, tanpa handler yatim. Semua pendengar (`onXxx`) mengembalikan fungsi pelepas sehingga bisa dicabut saat didaftarkan ulang.

#### Minta dan terima balasan (`invoke`, 34)

| Saluran | Pembungkus di `window.companion` | Fungsi |
|---|---|---|
| `capture-screen` | `captureScreen({quiet, maxSide, quality})` | Foto layar (tombol kamera, `Ctrl+Alt+S`, `/pantau`) |
| `idle-time` | `getIdle()` | Detik sejak input terakhir |
| `sys-stats` | `sysStats()` | CPU %, RAM %, uptime untuk `/sistem` |
| `voice-sleep-now`, `voice-wake-now` | `voiceSleepNow()`, `voiceWakeNow()` | Tidurkan / bangunkan VOICEVOX; `{ok, error?}` |
| `list-anims` | `listAnims()` | Nama berkas `.vrma` di `assets/animations` |
| `snip-region` | `snipRegion(lang, repeat, opts)` | Pilih area layar; `{ok, url, w, h}` atau `{ok:false, cancelled\|error}`. `opts.quick` dan `opts.changeOnly` untuk mode pantau |
| `watch-mode` | `watchMode(on)` | Mode pantau terjemah layar; `{ok, protect}` |
| `pin-image` | `pinImage(url, rect)` | Tempel gambar terjemah di atas area aslinya; `true` / `false` |
| `win-side`, `win-vis` | `winSide()`, `winVis()` | Sisi layar yang ditempel jendela; bagian jendela yang terlihat (palet `Ctrl+K`) |
| `chat-big` | `setChatBig(on)` | Panjangkan kotak chat; mengembalikan tambahan tinggi px (0 = tak ada ruang) |
| `read-clipboard`, `copy-image`, `open-image` | `readClipboard()`, `copyImage(url)`, `openImage(url)` | Clipboard dan penampil gambar besar |
| `save-html`, `save-file`, `reveal-file` | `saveHtml(name, html)`, `saveFile(name, ext, b64)`, `revealFile(path)` | Simpan ke Downloads (daftar ekstensi diperiksa di `main.js`) dan tampilkan di Explorer |
| `pick-backup` | `pickBackup()` | Dialog berkas cadangan `.json` untuk `/pulihkan` |
| `local-cmd` | `localCmd(c)` | Perintah suara lokal tanpa model |
| `web-panel`, `web-state`, `web-page-text` | `webPanel(line)`, `webState()`, `webPageText()` | Mini-browser `/chrome`: satu pintu perintah, keadaan sekarang, teks halaman (hanya atas perintah pengguna) |
| `sit-debug` | `sitDebug()` | Laporan kenapa Iris mau atau tidak mau duduk (`/duduk cek`) |
| `ctx-weather`, `ctx-pick-ics`, `ctx-ics`, `ctx-sys` | `ctxWeather(q)`, `ctxPickIcs()`, `ctxIcs(clear)`, `ctxSys(q)` | Widget HUD: cuaca (nama atau koordinat), kalender `.ics`, penyimpanan dan jaringan |
| `ctx-lyrics`, `ctx-lyrics-tr` | `ctxLyrics({t,a,d,b,s,k,f})`, `ctxLyricsTr({mode,lines})` | Lirik kartu Lagu (v247 sampai v249b): cari di LRCLIB (`lrclib.net`; hanya judul dan artis), dan romaji / terjemah Indonesia lewat 9Router lokal (opt-in; hanya teks lirik, hasil hanya di memori) |
| `copy-text` | `copyText(t)` | Salin teks ke clipboard (`/lagu salin`, `/salin`) |
| `nl-intent` | `nlIntent({text, catalog, now, agent})` | AI perintah (v246): kalimat bebas jadi `{ok, plan:{kind, commands, conf}}`; hanya kalimat, daftar perintah, dan tanggal-jam yang dikirim ke 9Router lokal |
| `cctv`, `cctv-suggest` | `cctv(line)`, `cctvSuggest(q)` | Perintah `/cctv` dari overlay dan saran nama lokasi (lihat [CCTV](CCTV.md)) |

#### Kirim tanpa balasan (`send`, 15)

`chat-open` (`setChatOpen`), `set-ignore-mouse` (`setIgnoreMouse`), `set-quiet` (`setQuiet`), `drag-window` (`dragWindow`), `set-top` (`setAlwaysOnTop`), `peek` (`peek`), `set-sit` (`setSit`), `render-pulse` (`pulse`), `theme-changed` (`themeChanged`), `web-quality` (`webQuality`), `web-grip` (`webGrip`), `health-state` (`setHealth`), `clip-watch` (`setClipWatch`), `ctx-probe-set` (`ctxProbe`), `pin-close` (`pinClose`).

`render-pulse` dikirim sekitar tiap 5 detik; `main.js` memuat ulang halaman bila denyut berhenti (render macet).

#### Dari `main.js` ke halaman (pendengar, 15)

| Saluran | Pembungkus | Muatan |
|---|---|---|
| `cursor` | `onCursor` | `{x, y}` relatif ke pojok kiri atas jendela |
| `open-chat` | `onOpenChat` | Hotkey `Ctrl+Alt+C` atau menu tray |
| `screenshot` | `onScreenshot` | Hotkey atau tray meminta screenshot |
| `action` | `onAction` | `talk`, `translate`, `translate-repeat`, `clipboard`, `mute`, `menu` |
| `activity` | `onActivity` | Menit aktif terus-menerus, dikirim tiap menit (dari waktu diam sistem) |
| `peek-state`, `sit-state` | `onPeek`, `onSit` | `{out, edge, error}` dan `{on}` |
| `drag-vel`, `corner-hit` | `onDragVel`, `onHit` | Kecepatan seret (-1..1) dan `{corner, power}` |
| `web-side`, `web-state` | `onWebSide`, `onWebState` | Panel `/chrome` pindah sisi; `{open, slot, nama, akun[], reason}` |
| `voice-sleep` | `onVoiceSleep` | `{on}`; selama `on`, pil status tidak melaporkan VOICEVOX mati |
| `clip-offer`, `clip-hist` | `onClipOffer`, `onClipHist` | Teks clipboard (dua saklar opt-in terpisah; riwayat lolos penyaring rahasia) |
| `ctx-probe` | `onCtxProbe` | `{app}`, `{media, mediaSeen}`, `{error}`, atau `{ended}` |

#### Aturan keamanan IPC

- Tidak ada `ipcRenderer` mentah yang terbuka ke halaman; hanya fungsi di atas.
- Handler yang menyentuh clipboard, berkas, layar, atau program memeriksa pengirimnya dan hanya menerima panggilan dari jendela overlay (v101 dan v103.2).
- Halaman dilayani lewat `app://local/` dengan daftar putih berkas (`index.html`, `app.js`, `ctx.js` dari `renderer/`, serta `favicon.ico`, folder `assets/`, serta modul `three` dan `@pixiv`); jendela baru, navigasi, dan `<webview>` diblokir.
- Rincian dan batasnya ada di [Keamanan](KEAMANAN.md).

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="CHANGELOG.md">← Changelog</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="CCTV.md">CCTV →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
