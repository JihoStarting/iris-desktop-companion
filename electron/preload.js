// by: KangJiho
const { contextBridge, ipcRenderer, webUtils } = require('electron');

// Semua onXxx memakai pembantu ini: mengembalikan fungsi pelepas, jadi listener bisa dicabut
// (mis. saat handler didaftarkan ulang). Pemanggil lama yang mengabaikan nilai balik tetap jalan.
function listen(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const h = (_e, ...args) => cb(...args);
  ipcRenderer.on(channel, h);
  return () => { ipcRenderer.removeListener(channel, h); };
}

contextBridge.exposeInMainWorld('companion', {
  setIgnoreMouse: (ignore) => ipcRenderer.send('set-ignore-mouse', ignore),
  // Panel chat dibuka / ditutup: main.js memanjangkan / memendekkan jendela
  setChatOpen: (open) => ipcRenderer.send('chat-open', !!open),
  // v63: mode fokus nyala / mati -> main.js melonggarkan batas atas jendela selama mode fokus (handler 'set-quiet' di main.js)
  setQuiet: (on) => ipcRenderer.send('set-quiet', !!on),
  // v47: jendela menempel di tepi kiri layar? -> {left}. Dipakai index.html untuk memindah menu / popover ke kanan karakter
  winSide: () => ipcRenderer.invoke('win-side'),
  // palet Ctrl+K: bagian jendela yang terlihat di area kerja layar -> {left, top, right, bottom} (px jendela)
  winVis: () => ipcRenderer.invoke('win-vis'),
  // v48: panel /chrome pindah ke kanan karakter ('right') atau kembali ke kiri ('left'); renderer mengunci / melepas lebar #root supaya karakter tidak melompat
  onWebSide: (cb) => listen('web-side', cb),
  // v32: kotak chat dipanjangkan / dipendekkan (tombol di kepala panel). Mengembalikan tambahan tinggi (px) yang berhasil dipakai; 0 = tidak ada ruang
  setChatBig: (on) => ipcRenderer.invoke('chat-big', !!on),
  // Kursor global dari main.js: {x, y} relatif terhadap pojok kiri atas jendela (px)
  onCursor: (cb) => listen('cursor', cb),
  // Hotkey global / menu tray "Buka chat"
  onOpenChat: (cb) => listen('open-chat', cb),
  // Screenshot layar: tombol kamera memanggil captureScreen(); hotkey / tray mengirim event 'screenshot'
  // v23: captureScreen({quiet, maxSide, quality}) untuk pemotretan otomatis (/pantau); getIdle() = detik sejak input terakhir
  captureScreen: (opts) => ipcRenderer.invoke('capture-screen', opts),
  getIdle: () => ipcRenderer.invoke('idle-time'),
  // v104: monitor sistem (CPU %, RAM %, uptime) untuk kartu /sistem
  sysStats: () => ipcRenderer.invoke('sys-stats'),
  // v121: tidurkan / bangunkan VOICEVOX sekarang (tawaran saat RAM penuh, /vv). Mengembalikan {ok, error?}
  voiceSleepNow: () => ipcRenderer.invoke('voice-sleep-now'),
  voiceWakeNow: () => ipcRenderer.invoke('voice-wake-now'),
  // v108: daftar file .vrma di assets/animations (hanya nama file) supaya semua klip ikut dimuat dan bisa dicek lewat /animasi
  listAnims: () => ipcRenderer.invoke('list-anims'),
  listLive2d: () => ipcRenderer.invoke('list-live2d'),
  listVrm: () => ipcRenderer.invoke('list-vrm'),
  deleteModel: (kind, name) => ipcRenderer.invoke('delete-model', String(kind), String(name || '')),
  importModel: (kind) => ipcRenderer.invoke('import-model', String(kind)),
  // v90: Terjemah layar ala Snipping Tool: jendela pilih area, mengembalikan {ok, url, w, h} atau {ok:false, cancelled} / {ok:false, error}
  // v99: snipRegion(lang, true) = ulangi area terakhir tanpa memilih lagi
  // v124: opts = {quick, changeOnly} untuk mode pantau: quick = jangan sembunyikan overlay / tempelan, changeOnly = balas {ok:true, unchanged:true} bila area tidak berubah
  snipRegion: (lang, repeat, opts) => ipcRenderer.invoke('snip-region', String(lang || 'auto'), !!repeat, opts && typeof opts === 'object' ? { quick: !!opts.quick, changeOnly: !!opts.changeOnly } : null),
  // v124: mode pantau terjemah layar nyala / mati. Nyala = overlay dan tempelan tidak ikut terfoto. Mengembalikan {ok, protect}
  watchMode: (on) => ipcRenderer.invoke('watch-mode', !!on),
  // v99: tempel gambar hasil terjemah di atas area aslinya di layar (jendela kecil tembus-pandang; klik = tutup). rect = {x, y, width, height} dalam piksel layar (DIP). Mengembalikan true / false
  pinImage: (url, rect) => ipcRenderer.invoke('pin-image', { url, rect }),
  pinClose: () => ipcRenderer.send('pin-close'),
  // v99: path file yang diseret ke overlay (File.path sudah dihapus di Electron baru; webUtils.getPathForFile penggantinya). '' kalau tidak terbaca
  pathForFile: (f) => { try { if (webUtils && typeof webUtils.getPathForFile === 'function') return String(webUtils.getPathForFile(f) || ''); } catch { /* lanjut */ } return String((f && f.path) || ''); },
  onScreenshot: (cb) => listen('screenshot', cb),
  // tema warna berganti: main.js mewarnai ulang latar halaman di panel /chrome
  themeChanged: () => ipcRenderer.send('theme-changed'),
  // v6: isi clipboard (teks / gambar) dan aksi global ('clipboard', 'mute', 'menu') dari hotkey atau tray
  readClipboard: () => ipcRenderer.invoke('read-clipboard'),
  // v16: salin gambar ke clipboard lewat main.js
  copyImage: (url) => ipcRenderer.invoke('copy-image', url),
  // salin teks lewat main.js (navigator.clipboard sering ditolak di overlay). Mengembalikan true / false
  copyText: (t) => ipcRenderer.invoke('copy-text', String(t == null ? '' : t)),
  // v24: buka gambar di jendela besar terpisah (bisa zoom dan geser)
  openImage: (url) => ipcRenderer.invoke('open-image', url),
  onAction: (cb) => listen('action', cb),
  // v15: menit aktif terus-menerus (dari waktu diam sistem; tidak membaca isi layar atau judul jendela), dikirim main.js tiap menit
  onActivity: (cb) => listen('activity', cb),
  // v9: simpan ekspor percakapan (HTML) ke Downloads dan tampilkan di Explorer
  saveHtml: (name, html) => ipcRenderer.invoke('save-html', { name, html }),
  revealFile: (p) => ipcRenderer.invoke('reveal-file', p),
  // v135 (by: KangJiho): simpan berkas biner hasil /pdf /docx /gabung ke Downloads. ext hanya '.pdf' atau '.docx'; b64 = isi berkas. Mengembalikan {ok, path} atau {ok:false, error}
  saveFile: (name, ext, b64) => ipcRenderer.invoke('save-file', { name, ext, b64 }),
  // v216: /pulihkan: dialog pilih berkas cadangan .json, dibaca di main.js. Mengembalikan {ok, name, text} atau {ok:false, cancelled|error}
  pickBackup: () => ipcRenderer.invoke('pick-backup'),
  // v35: perintah suara lokal tanpa LLM (handler 'local-cmd' ada di main.js)
  localCmd: (c) => ipcRenderer.invoke('local-cmd', c),
  // v19: seret karakter langsung (main.js menggerakkan jendela mengikuti kursor sampai dimatikan) dan saklar selalu-di-atas
  dragWindow: (on) => ipcRenderer.send('drag-window', !!on),
  setAlwaysOnTop: (on) => ipcRenderer.send('set-top', !!on),
  // v21: sembunyi di tepi layar. peek(true) = sembunyi, peek(false) = muncul; onPeek menerima {out, edge, error}
  peek: (on) => ipcRenderer.send('peek', !!on),
  onPeek: (cb) => listen('peek-state', cb),
  // v22: duduk di tepi atas jendela lain. setSit(true) = izinkan membaca POSISI dan UKURAN jendela (bukan judul atau isinya); onSit menerima {on}
  setSit: (on, now) => ipcRenderer.send('set-sit', !!on, !!now),
  sitDebug: () => ipcRenderer.invoke('sit-debug'),   // /duduk cek: laporan kenapa Iris mau atau tidak mau duduk
  onSit: (cb) => listen('sit-state', cb),
  // v22: kecepatan jendela saat diseret (-1..1, kanan positif) untuk ayunan badan
  onDragVel: (cb) => listen('drag-vel', cb),
  // v23: diseret keras ke pojok layar: {corner: 'tl'|'tr'|'bl'|'br', power: 0..1}
  onHit: (cb) => listen('corner-hit', cb),
  onDownload: (cb) => listen('download-new', cb),
  // v43: denyut render tiap sekitar 5 detik; main.js memuat ulang halaman kalau denyut berhenti (render macet)
  pulse: () => ipcRenderer.send('render-pulse'),
  // /chrome: mini-browser multi-akun. Satu pintu: main.js yang mengurai perintah ('chrome 2', 'akun tambah ...') dan mengembalikan {ok, msg}
  webPanel: (line) => ipcRenderer.invoke('web-panel', String(line || '')),
  // Fase 4: pil akun. onWebState menerima {open, slot, nama, akun:[{slot,nama}|null x10], reason}; webState() = keadaan sekarang (setelah halaman dimuat ulang);
  // webQuality(nama) memberi tahu main.js tingkat kualitas gambar, 'hemat' menutup panel web
  onWebState: (cb) => listen('web-state', cb),
  webState: () => ipcRenderer.invoke('web-state'),
  webQuality: (name) => ipcRenderer.send('web-quality', String(name || '')),
  // pegangan ubah ukuran panel /chrome: true = mulai (main.js membaca kursor), false = selesai
  webGrip: (on) => ipcRenderer.send('web-grip', !!on),
  // v80: status layanan -> main.js mewarnai ikon tray. s = {worst: 'ok'|'warn'|'down'|'off', svc: {voicevox, ninerouter, hermes}}
  setHealth: (s) => ipcRenderer.send('health-state', s),
  // v120: VOICEVOX sengaja tidur (hemat RAM) / bangun. onVoiceSleep menerima {on}; selama on, pil status tidak melaporkan VOICEVOX mati
  onVoiceSleep: (cb) => listen('voice-sleep', cb),
  // v80: tawaran aksi saat teks disalin (bawaan mati). setClipWatch(true) = main.js memeriksa teks clipboard tiap ~1,5 dtk; onClipOffer menerima teksnya
  setClipWatch: (on, hist) => ipcRenderer.send('clip-watch', !!on, !!hist),   // hist = riwayat clipboard lokal (opt-in terpisah dari tawaran aksi)
  onClipOffer: (cb) => listen('clip-offer', cb),
  // riwayat clipboard: teks yang lolos penyaring rahasia ketat di main.js (hanya dikirim bila hist nyala)
  onClipHist: (cb) => listen('clip-hist', cb),
  // v81: teks halaman yang sedang terbuka di panel /chrome (untuk /rangkum halaman); hanya atas perintah pengguna. {ok, url, host, title, text, truncated} atau {ok:false, error}
  webPageText: () => ipcRenderer.invoke('web-page-text'),
  // v134: Konteks & Widget HUD (handler 'ctx-*' ada di ctx-main.js). ctxWeather({name|lat,lon,place,force}) -> {ok, place, lat, lon, data}; ctxProbe({app, media}) menyalakan pembaca NAMA program jendela depan / lagu; onCtxProbe menerima {app} | {media, mediaSeen} | {error} | {ended}
  ctxWeather: (q) => ipcRenderer.invoke('ctx-weather', q && typeof q === 'object' ? { name: q.name ? String(q.name) : undefined, lat: Number(q.lat), lon: Number(q.lon), place: q.place ? String(q.place) : undefined, force: !!q.force, rev: q.rev === true } : {}),   // v239: rev = cari nama tempat dari koordinat
  ctxProbe: (f) => ipcRenderer.send('ctx-probe-set', { app: !!(f && f.app), media: !!(f && f.media), resync: !!(f && f.resync) }),   // resync = kirim ulang status lagu pada pembacaan berikutnya
  onCtxProbe: (cb) => listen('ctx-probe', cb),   // juga menerima {pos:{p,d,u}}: posisi lagu, panjang, umur data (ms)
  // lirik: ctxLyrics({t, a, d, b, s, k, f}) -> {ok, found, synced, instrumental, lines:[{t(ms, -1 bila tanpa waktu), s}], src, meta:{n, a, d}, alt:{i, n}} atau {ok:false, error}; s = pencarian manual, k = nomor versi lain, f = paksa cari ulang
  // v249: romaji / terjemah Indonesia untuk lirik: ctxLyricsTr({mode:'romaji'|'indo', lines:[teks]}) -> {ok, lines:[teks, sejajar dengan masukan]} atau {ok:false, error}
  cardRoom: (on) => ipcRenderer.send('card-room', !!on),
  ctxLyricsTr: (q) => ipcRenderer.invoke('ctx-lyrics-tr', { mode: q && q.mode === 'indo' ? 'indo' : 'romaji', lines: (q && Array.isArray(q.lines) ? q.lines : []).slice(0, 200).map((x) => String(x == null ? '' : x).slice(0, 200)) }),
  ctxLyrics: (q) => ipcRenderer.invoke('ctx-lyrics', q && typeof q === 'object' ? { t: String(q.t || '').slice(0, 160), a: String(q.a || '').slice(0, 160), d: Number(q.d) || 0, b: q.b ? 1 : 0, s: String(q.s || '').slice(0, 120), k: Number(q.k) || 0, f: q.f ? 1 : 0 } : {}),
  // kalender .ics: ctxPickIcs() = dialog pilih file; ctxIcs() = baca ulang file yang sama; ctxIcs(true) = lepas
  ctxPickIcs: () => ipcRenderer.invoke('ctx-pick-ics'),
  ctxIcs: (clear) => ipcRenderer.invoke('ctx-ics', clear === true),
  // v215: kartu Penyimpanan & jaringan (handler 'ctx-sys' ada di ctx-main.js). q = {drives: ['C','Z'], target: 'cf'|'google'|'quad9'} atau kosong. Mengembalikan {ok, disks:[{d, free, total}], net:{server, internet, target}} (ms atau null)
  ctxSys: (q) => ipcRenderer.invoke('ctx-sys', { drives: q && Array.isArray(q.drives) ? q.drives.map((x) => String(x).slice(0, 1)).slice(0, 6) : [], target: q && typeof q.target === 'string' ? q.target.slice(0, 8) : 'cf' }),   // v242: maks 6 drive, target = kunci server ping
  // by: KangJiho: CCTV Iris. Satu pintu: cctv-main.js mengurai perintah ('tambah depan rtsp://...', 'depan', 'daftar', 'tutup', ...) dan mengembalikan {ok, msg}
  cctv: (line) => ipcRenderer.invoke('cctv', String(line || '').slice(0, 700)),
  // saran kamera saat mengetik '/cctv <kota>' -> {ok, items:[{label, sub, tag, run}]}
  cctvSuggest: (q) => ipcRenderer.invoke('cctv-suggest', String(q || '').slice(0, 60)),
  // v246: AI perintah. Kalimat bebas -> usul perintah dari model (handler 'nl-intent' di main.js; hanya teks, daftar perintah, dan jam yang dikirim). {ok, plan:{kind, commands, conf}} atau {ok:false, error}
  nlIntent: (p) => ipcRenderer.invoke('nl-intent', p && typeof p === 'object' ? { text: String(p.text || '').slice(0, 300), catalog: String(p.catalog || '').slice(0, 16000), now: String(p.now || '').slice(0, 80), agent: p.agent !== false } : {}),
});
