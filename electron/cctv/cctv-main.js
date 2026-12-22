// by: KangJiho
// CCTV Iris: lihat kamera IP / RTSP (live) di jendela sendiri. Dipasang dari main.js lewat
//   require('./electron/cctv/cctv-main.js')({ ipcMain, fromOverlay, spawn })
//
// Cara kerja: satu proses ffmpeg membaca RTSP (atau MJPEG / HLS lewat http) dan mengeluarkan JPEG berurutan ke stdout; main.js memecahnya jadi bingkai
// dan mengirimnya ke jendela CCTV (canvas). Tanpa server, tanpa port, tanpa kunci API. ffmpeg hanya jalan selama jendela CCTV terbuka dan tidak
// diminimalkan; ditutup / diminimalkan = proses dimatikan (nol beban).
//
// Perintah (dari overlay, IPC 'cctv', satu baris teks): /cctv | /cctv <nama> | tambah <nama> <url> | hapus <nama> | daftar | tutup | ffmpeg <jalur> | kualitas hemat|normal|tajam
// Alamat kamera (berisi sandi) disimpan di userData/cctv.json, dienkripsi safeStorage (DPAPI Windows) bila tersedia, dan tidak pernah dikirim balik
// ke overlay tanpa disamarkan. Jendela CCTV tanpa akses jaringan / berkas (CSP ketat, sandbox, preload sempit).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');   // folder proyek (modul ini ada di electron/cctv/)
const { app, BrowserWindow, ipcMain: _ipc, safeStorage, shell, net, session, powerSaveBlocker } = require('electron');
const core = require('./cctv-core.js');

// Hitung kendaraan dari beberapa foto CCTV (dulu cctv-hitung.js). Jendela tersembunyi, model lokal (folder models/), gambar tidak dikirim ke mana pun.
const hitung = (() => {
let win = null, ready = null, idle = null, queue = Promise.resolve();

// dijalankan DI DALAM halaman tersembunyi
async function pageInit(wasmB64, modelB64, size) {
  const bytes = async (b) => new Uint8Array(await (await fetch('data:application/octet-stream;base64,' + b)).arrayBuffer());
  const wasm = URL.createObjectURL(new Blob([await bytes(wasmB64)], { type: 'application/wasm' }));
  ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': wasm, 'ort-wasm.wasm': wasm }; ort.env.wasm.numThreads = 1;
  window.sess = await ort.InferenceSession.create(await bytes(modelB64), { executionProviders: ['wasm'] });
  window.S = size;
}
async function pageCount(frames) {
  const shots = [];
  for (const b of frames) {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b; await img.decode();
    const W = img.width, H = img.height, S = window.S;
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
    // gambar utuh + 4 bagian bertumpang tindih (diperbesar), supaya motor yang jauh ikut terhitung
    const found = [];
    for (const [x, y, k] of [[0, 0, 1], [0, 0, 0.6], [0.4, 0, 0.6], [0, 0.4, 0.6], [0.4, 0.4, 0.6]]) {
      const ox = Math.round(x * W), oy = Math.round(y * H), w = Math.round(k * W), h = Math.round(k * H), r = Math.min(S / w, S / h);
      g.fillStyle = 'rgb(114,114,114)'; g.fillRect(0, 0, S, S); g.drawImage(img, ox, oy, w, h, 0, 0, Math.round(w * r), Math.round(h * r));
      const buf = DETC.toTensor(g.getImageData(0, 0, S, S).data, S, new Float32Array(3 * S * S));
      const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', buf, [1, 3, S, S]) });
      for (const d of DETC.decode(out[sess.outputNames[0]].data, S, 0.25, w, h, DETC.CLS)) {
        // kotak yang terpotong tepi bagian dibuang: objek itu utuh di bagian lain atau di gambar penuh
        if (k < 1 && ((d.x1 < 3 && ox > 0) || (d.y1 < 3 && oy > 0) || (d.x2 > w - 3 && ox + w < W - 1) || (d.y2 > h - 3 && oy + h < H - 1))) continue;
        if (d.c !== 0) found.push({ c: d.c, s: d.s, x1: d.x1 + ox, y1: d.y1 + oy, x2: d.x2 + ox, y2: d.y2 + oy });   // orang tidak dihitung
      }
    }
    // gabungkan temuan ganda antar bagian
    const list = [], area = (d) => (d.x2 - d.x1) * (d.y2 - d.y1);
    for (const d of found.sort((a, b) => b.s - a.s)) {
      if (!list.some((q) => { const i = Math.max(0, Math.min(q.x2, d.x2) - Math.max(q.x1, d.x1)) * Math.max(0, Math.min(q.y2, d.y2) - Math.max(q.y1, d.y1)); return i / (area(q) + area(d) - i) > 0.45 || i / Math.min(area(q), area(d)) > 0.8; })) list.push(d);
    }
    shots.push({ img, list });
  }
  const mid = shots.slice().sort((a, b) => a.list.length - b.list.length)[shots.length >> 1];   // ambil foto dengan jumlah tengah
  const c = document.createElement('canvas'); c.width = mid.img.width; c.height = mid.img.height; const g = c.getContext('2d');
  g.drawImage(mid.img, 0, 0); g.lineWidth = 2;
  const n = {};
  for (const d of mid.list) { const [name, col] = DETC.CLS[d.c]; n[name] = (n[name] || 0) + 1; g.strokeStyle = col; g.strokeRect(d.x1, d.y1, d.x2 - d.x1, d.y2 - d.y1); }
  // terang rata-rata (0-255) dari versi kecil foto: di bawah 55 hitungan kendaraan sering terlalu rendah
  const k = document.createElement('canvas'); k.width = 32; k.height = 18; const kg = k.getContext('2d', { willReadFrequently: true });
  kg.drawImage(mid.img, 0, 0, 32, 18);
  const px = kg.getImageData(0, 0, 32, 18).data;
  let lum = 0; for (let i = 0; i < px.length; i += 4) lum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  return { total: mid.list.length, n, gelap: lum / (px.length / 4) < 55, img: c.toDataURL('image/jpeg', 0.75) };
}

// berkas yang dibutuhkan, urutan model sama dengan jendela CCTV
function files() {
  const dirs = [path.join(ROOT, 'models'), ROOT];
  const find = (re) => { for (const d of dirs) { try { const f = fs.readdirSync(d).find((x) => re.test(x)); if (f) return path.join(d, f); } catch { /* tidak ada */ } } return null; };
  const ort = find(/^ort\.min\.js$/i), wasm = find(/^ort-wasm-simd\.wasm$/i);
  const model = find(/^yolox_s.*\.onnx$/i) || find(/^yolox_tiny.*\.onnx$/i) || find(/^yolox_nano.*\.onnx$/i);
  if (!ort || !wasm || !model) throw new Error('berkas deteksi belum ada. Jalankan di folder proyek: node electron/cctv/cctv-alat.js siapkan');
  const core = /\/\/ <det-core>([\s\S]*?)\/\/ <\/det-core>/.exec(fs.readFileSync(path.join(__dirname, 'cctv.html'), 'utf8'));
  if (!core) throw new Error('inti deteksi tidak ditemukan di cctv.html');
  return { ort, wasm, model, core: core[1], size: /nano|tiny/i.test(path.basename(model)) ? 416 : 640 };
}
function close() { clearTimeout(idle); const w = win; win = null; ready = null; if (w && !w.isDestroyed()) w.destroy(); }
async function prepare() {
  if (ready && win && !win.isDestroyed()) return ready;
  const f = files(), page = path.join(app.getPath('userData'), 'cctv-hitung.html');
  fs.writeFileSync(page, '<!doctype html><meta charset="utf-8">');
  win = new BrowserWindow({ show: false, webPreferences: { partition: 'iris-aux', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  const run = (code) => win.webContents.executeJavaScript(code);
  ready = (async () => {
    await win.loadFile(page);
    await run(fs.readFileSync(f.ort, 'utf8') + '\n;void 0');
    await run(f.core.replace('const DETC =', 'window.DETC =') + '\n;void 0');
    await run('window.pageCount = ' + pageCount.toString() + ';void 0');
    const b64 = (p) => JSON.stringify(fs.readFileSync(p).toString('base64'));
    await run('(' + pageInit.toString() + ')(' + b64(f.wasm) + ',' + b64(f.model) + ',' + f.size + ')');
  })();
  ready.catch(close);
  return ready;
}
// frames: array Buffer JPEG
function count(frames) {
  const job = queue.then(async () => {
    clearTimeout(idle);
    await prepare();
    const r = await win.webContents.executeJavaScript('pageCount(' + JSON.stringify(frames.map((x) => x.toString('base64'))) + ')');
    idle = setTimeout(close, 300000);   // lepas memori setelah 5 menit tidak dipakai
    return r;
  });
  queue = job.catch(() => {});
  return job;
}
return { count, close };
})();

module.exports = function setupCctv({ ipcMain, fromOverlay, spawn }) {
  ipcMain = ipcMain || _ipc;
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
  let cfg = { cams: [], ffmpeg: '', quality: 'normal', last: '', sources: [], portals: [], lastCity: '', pos: {}, marks: [], favs: [], mprefs: {} };
  let win = null, proc = null, gen = 0, cur = '', lastFrame = null, lastFrameAt = 0, startedAt = 0, frames = 0, retry = 0, retryTimer = null, dog = null, errTail = '', stalled = false;

  // ---------- penyimpanan ----------
  const cfgFile = () => path.join(app.getPath('userData'), 'cctv.json');
  // Tulis ke berkas sementara lalu ganti nama, supaya berkas lama tidak terpotong bila proses mati di tengah penulisan.
  function writeAtomic(file, data) {
    const tmp = file + '.' + process.pid + '.tmp';
    try { fs.writeFileSync(tmp, data, 'utf8'); fs.renameSync(tmp, file); }
    catch (e) { try { fs.unlinkSync(tmp); } catch { /* abaikan */ } throw e; }
  }
  // Berkas JSON yang rusak disalin dulu (.rusak) sebelum sempat tertimpa data kosong.
  function keepBroken(file) {
    try { JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (e) {
      if (!(e instanceof SyntaxError)) return;
      try { fs.copyFileSync(file, file + '.' + Date.now() + '.rusak'); console.warn('JSON rusak, disalin ke .rusak:', file); } catch { /* abaikan */ }
    }
  }
  const canEnc = async () => { try { return !!(safeStorage && await safeStorage.isAsyncEncryptionAvailable()); } catch { return false; } };
  let locked = [];   // sandi yang belum bisa didekripsi: ditulis kembali apa adanya supaya tidak hilang
  let loading = null, saving = Promise.resolve();
  const load = () => (loading || (loading = readCfg()));   // semua pemanggil menunggu pembacaan yang sama
  async function readCfg() {
    try {
      const o = JSON.parse(fs.readFileSync(cfgFile(), 'utf8'));
      const enc = await canEnc();
      if (o && typeof o === 'object') {
        if (typeof o.ffmpeg === 'string') cfg.ffmpeg = o.ffmpeg.slice(0, 400);
        if (core.QUALITY[o.quality]) cfg.quality = o.quality;
        if (typeof o.last === 'string') cfg.last = o.last;
        if (Array.isArray(o.portals)) cfg.portals = o.portals.filter((p) => p && typeof p.city === 'string' && core.parseCamUrl(p.url).ok).map((p) => ({ city: p.city.slice(0, 40), url: String(p.url) })).slice(0, 40);
        if (typeof o.lastCity === 'string') cfg.lastCity = o.lastCity.slice(0, 40);
        if (o.pos && typeof o.pos === 'object') for (const [k, v] of Object.entries(o.pos).slice(0, 3000)) {   // lokasi manual kamera (peta): id katalog atau s:<nama>
          if (/^(?:[0-9a-f]{8}|s:[\p{L}\p{N}_.\-]{1,24})$/u.test(k) && Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180) cfg.pos[k] = [v[0], v[1]];
        }
        if (Array.isArray(o.marks)) cfg.marks = o.marks.map(cleanMark).filter(Boolean).slice(0, 500);   // penanda buatan sendiri di peta
        if (Array.isArray(o.favs)) cfg.favs = o.favs.filter((s) => typeof s === 'string' && /^(?:[0-9a-f]{8}|s:[\p{L}\p{N}_.\-]{1,24})$/u.test(s)).slice(0, 200);
        if (o.mprefs && typeof o.mprefs === 'object') { if (['dark', 'osm', 'sat', 'hyb', 'topo'].includes(o.mprefs.style)) cfg.mprefs.style = o.mprefs.style; if (typeof o.mprefs.lite === 'boolean') cfg.mprefs.lite = o.mprefs.lite; }
        if (Array.isArray(o.sources)) cfg.sources = o.sources.filter((u) => typeof u === 'string' && /^https:\/\//i.test(u)).slice(0, 5);
        for (const c of Array.isArray(o.cams) ? o.cams : []) {
          if (!c || !core.validName(c.name) || cfg.cams.length >= core.MAX_CAMS) continue;
          let url = '';
          if (typeof c.url === 'string') url = c.url;   // boleh ditulis tangan di cctv.json; disimpan terenkripsi pada penyimpanan berikutnya
          else if (typeof c.enc === 'string') {
            try { if (!enc) throw new Error('enkripsi tidak tersedia'); url = (await safeStorage.decryptStringAsync(Buffer.from(c.enc, 'base64'))).result; }
            catch { locked.push({ name: c.name, enc: c.enc }); continue; }
          }
          if (core.parseCamUrl(url).ok) cfg.cams.push({ name: c.name, url });
        }
      }
    } catch { keepBroken(cfgFile()); /* belum ada berkas, atau rusak */ }
    if (cfg.cams.length && await canEnc()) await save();   // ubah sandi teks polos (kalau ada) jadi terenkripsi
  }
  // Penulisan diantrekan: dua save() beruntun tidak boleh selesai terbalik urutan.
  const save = () => (saving = saving.then(writeCfg));
  async function writeCfg() {
    try {
      const enc = await canEnc();
      const cams = await Promise.all(cfg.cams.map(async ({ name, url }) => { if (enc) { try { return { name, enc: (await safeStorage.encryptStringAsync(url)).toString('base64') }; } catch { /* jatuh ke teks polos */ } } return { name, url }; }));
      const used = new Set(cams.map((c) => c.name.toLowerCase()));
      cams.push(...locked.filter((c) => !used.has(c.name.toLowerCase())));
      writeAtomic(cfgFile(), JSON.stringify({ cams, ffmpeg: cfg.ffmpeg, quality: cfg.quality, last: cfg.last, sources: cfg.sources, portals: cfg.portals, lastCity: cfg.lastCity, pos: cfg.pos, marks: cfg.marks, favs: cfg.favs, mprefs: cfg.mprefs }, null, 2));
    } catch (e) { console.warn('cctv.json gagal ditulis:', e && e.message); }
  }
  function cleanMark(m) {
    if (!m || typeof m !== 'object' || !/^m[0-9a-z]{4,10}$/.test(String(m.id))) return null;
    const lat = Number(m.lat), lng = Number(m.lng);
    if (!(Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return null;
    return { id: String(m.id), name: String(m.name || '').slice(0, 40) || 'Tanda', note: String(m.note || '').slice(0, 200), col: /^#[0-9a-fA-F]{6}$/.test(String(m.col)) ? String(m.col) : '#ffb347', lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
  }
  const findSaved = (n) => { const q = String(n || '').toLowerCase(); return cfg.cams.find((c) => c.name.toLowerCase() === q) || null; };
  const find = (n) => { const q = String(n || '').toLowerCase(); return cfg.cams.concat(tmp).find((c) => c.name.toLowerCase() === q) || null; };
  const findLoose = (n) => { const q = String(n || '').toLowerCase(); if (!q) return null; const ex = find(q); if (ex) return ex; const p = cfg.cams.concat(tmp).filter((c) => c.name.toLowerCase().startsWith(q)); return p.length === 1 ? p[0] : null; };


  // ---------- katalog kamera per kota ----------
  // Sumber: cctv-katalog.json di folder overlay, userData/cctv-katalog.json, dan sumber https (/cctv sumber tambah <alamat>; di-cache 24 jam).
  // Hanya untuk aliran yang memang disiarkan publik / resmi (mis. CCTV lalu lintas milik pemda) atau kamera milik sendiri. Kamera katalog dibuka
  // sementara (tidak memakan jatah 8 kamera tersimpan dan tidak disimpan ke cctv.json); /cctv simpan <nama> tidak perlu, cukup /cctv tambah.
  const TMP_MAX = 120, CAT_TTL = 24 * 3600 * 1000;
  let tmp = [], catLocal = [], catRemote = [], catLoaded = false, catFetching = false, catAt = 0;
  const all = () => cfg.cams.concat(tmp);
  const cacheFile = () => path.join(app.getPath('userData'), 'cctv-katalog-cache.json');
  const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  function rebuildRemote(data) { catRemote = []; for (const u of cfg.sources) if (data && data[u]) catRemote.push(...core.parseCatalog(data[u], { remote: true })); }
  function loadCatalog() {
    if (catLoaded) return; catLoaded = true;
    catLocal = [];
    for (const f of [path.join(ROOT, 'cctv-katalog.json'), path.join(app.getPath('userData'), 'cctv-katalog.json')]) { const o = readJson(f); if (o) catLocal.push(...core.parseCatalog(o, {})); }
    const c = readJson(cacheFile());
    if (c && c.data && typeof c.data === 'object') { catAt = Number(c.at) || 0; rebuildRemote(c.data); }
  }
  function catAll() {
    loadCatalog();
    const seen = new Set();
    return catLocal.concat(catRemote).filter((e) => !seen.has(e.id) && seen.add(e.id));
  }
  async function fetchText(u, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 15000);
    try {
      const f = (net && typeof net.fetch === 'function') ? net.fetch.bind(net) : fetch;
      const r = await f(u, { signal: ac.signal, redirect: 'follow', headers: { 'User-Agent': UA, Accept: '*/*' } });
      if (r.url && /^https?:/i.test(r.url)) { try { if (core.isPrivateHost(new URL(r.url).hostname)) throw new Error('dialihkan ke alamat lokal (ditolak)'); } catch (e) { if (/ditolak/.test(String(e && e.message))) throw e; } }   // portal publik tidak boleh mengalihkan ke LAN
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      if (txt.length > 3 * 1024 * 1024) throw new Error('berkas terlalu besar (maks 3 MB)');
      return txt;
    } finally { clearTimeout(t); }
  }
  const fetchSource = async (u) => JSON.parse(await fetchText(u));

  const why = (err) => (err && err.name === 'AbortError') || /aborted/i.test(String((err && err.message) || err))
    ? 'terlalu lama merespons (timeout)' : core.maskUrl(String((err && err.message) || err)).replace(/^net::/, '').slice(0, 60);
  // portal pemda sering lambat: batas lebih longgar, dan diulang sekali bila kehabisan waktu
  async function fetchPage(u, ms) {
    try { return await fetchText(u, ms); }
    catch (e) { if (!(e && (e.name === 'AbortError' || /aborted|timed?.?out|reset/i.test(String(e.message))))) throw e; return fetchText(u, ms); }
  }

  // ---------- pemindaian dengan halaman sungguhan ----------
  // Cadangan untuk portal yang daftar kameranya baru muncul setelah JavaScript jalan. Jendela tersembunyi, sandbox, tanpa preload, sesi di memori,
  // alamat lokal diblokir. Yang dicatat: permintaan .m3u8, permintaan data (XHR) untuk dibaca ulang, dan isi halaman setelah dirender.
  let scanSes = null, scanHit = null, scanChain = Promise.resolve();
  const isLocal = (u) => { try { return core.isPrivateHost(new URL(u).hostname); } catch { return true; } };
  function scanSession() {
    if (scanSes) return scanSes;
    scanSes = session.fromPartition('cctv-scan');
    scanSes.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    scanSes.setPermissionCheckHandler(() => false);
    scanSes.on('will-download', (e) => e.preventDefault());
    scanSes.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => {
      if (isLocal(d.url)) return cb({ cancel: true });
      if (scanHit) scanHit(d);
      cb({});
    });
    return scanSes;
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Fungsi-fungsi ini dijalankan DI DALAM halaman pemindai (lewat toString): portal seperti Surakarta baru memuat stream saat kartu kamera diklik
  function pageCards() {
    const out = [], add = (e) => { const c = e && e.closest && e.closest('[onclick],a,button,[role=button],[class*=card],[class*=item]'); if (c && !out.includes(c)) out.push(c); };
    document.querySelectorAll('img[src*="/stream/"],img[data-src*="/stream/"]').forEach(add);
    Array.from(document.querySelectorAll('*')).filter((e) => !e.children.length && /^\s*live\s*$/i.test(e.textContent)).forEach((e) => add(e.parentElement));
    window.__irisCards = out.slice(0, 8); return window.__irisCards.length;
  }
  // tabel / daftar bertombol per kamera (mis. Karanganyar: <button data-idcctv>): tampilkan semua baris, klik satu per satu
  function pageButtons() {
    document.querySelectorAll('select[name$="_length"]').forEach((s) => {
      const o = Array.from(s.options).find((x) => x.value === '-1') || s.options[s.options.length - 1];
      if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    return new Promise((done) => setTimeout(() => {
      window.__irisBtns = Array.from(document.querySelectorAll('[data-idcctv]')).slice(0, 40);
      done(window.__irisBtns.map((b) => {
        const row = b.closest('tr'), cell = row && row.cells[1];
        return String((cell && cell.textContent) || b.getAttribute('data-original-title') || b.title || '').replace(/^\s*CCTV\s+/i, '').replace(/\s+/g, ' ').trim().slice(0, 60);
      }));
    }, 1500));
  }
  function pageButtonClick(i) {
    document.querySelectorAll('.modal.show [data-dismiss="modal"],.modal.show [data-bs-dismiss="modal"],.modal.in [data-dismiss="modal"]').forEach((x) => x.click());
    return new Promise((done) => setTimeout(() => { const b = window.__irisBtns && window.__irisBtns[i]; if (b) b.click(); done(!!b); }, 600));
  }
  function pageMedia() { return Array.from(document.querySelectorAll('iframe[src],video[src],source[src]')).map((e) => e.src).filter(Boolean); }
  async function clickEachCamera(wc, streams) {
    const out = [], names = await wc.executeJavaScript('(' + pageButtons + ')()', true).catch(() => []);
    const deadline = Date.now() + 90000;
    for (let i = 0; i < names.length && Date.now() < deadline; i++) {
      const before = new Set(streams);
      await wc.executeJavaScript('(' + pageButtonClick + ')(' + i + ')', true).catch(() => false);
      let url = '';
      for (let t = 0; t < 12 && !url; t++) {
        await sleep(500);
        url = Array.from(streams).find((s) => !before.has(s)) || '';
        if (!url) for (const m of await wc.executeJavaScript('(' + pageMedia + ')()', true).catch(() => [])) { const h = core.antHls(m) || (/\.m3u8(?:$|[?#])/i.test(m) ? m : ''); if (h && !isLocal(h) && !out.some((o) => o.url === h)) { url = h; break; } }
      }
      if (url && !out.some((o) => o.url === url)) out.push({ url, name: names[i] || core.deriveName(url) });
    }
    return out;
  }
  // siaran atas permintaan: fetch halaman disadap supaya ID tiap kartu tercatat TANPA menyalakan siaran di server
  function pageOnDemand() {
    const got = new Map(), real = window.fetch;
    let cur = '';
    window.fetch = function (u, o) {
      if (String((u && u.url) || u).includes('/api/cctv/start-stream')) {
        try { const k = JSON.stringify(JSON.parse(o.body).id); if (cur && !got.has(k)) got.set(k, cur); } catch { /* abaikan */ }
        return new Promise(() => {});
      }
      return real.apply(this, arguments);
    };
    const nameOf = (e) => String(e.textContent || '').replace(/\bLIVE\b/gi, '').replace(/\s+/g, ' ').trim();
    for (const leaf of Array.from(document.querySelectorAll('body *')).filter((e) => !e.children.length && /^\s*live\s*$/i.test(e.textContent))) {
      let c = leaf;
      while (c.parentElement && !nameOf(c)) c = c.parentElement;
      const img = c.querySelector && c.querySelector('img[alt]');
      cur = ((img && img.alt) || nameOf(c)).slice(0, 61);
      if (cur.length > 60) { cur = ''; continue; }
      try { leaf.click(); } catch { /* abaikan */ }
    }
    window.fetch = real;
    return Array.from(got, ([id, name]) => ({ id, name }));
  }
  function pageClick(i) { const c = window.__irisCards && window.__irisCards[i]; if (!c) return false; c.click(); return true; }
  function pageLines() { return String(document.body.innerText || '').split('\n').map((s) => s.trim()).filter((s) => s.length > 1 && s.length <= 40); }
  // pola alamat stream yang terlihat (mis. .../stream/AGAS/index.m3u8) dipasang ke nama-nama kamera di halaman; hanya yang benar-benar playlist HLS dipertahankan
  async function expandStreamPattern(u, lines, ref) {
    let x; try { x = new URL(u); } catch { return []; }
    const segs = x.pathname.split('/'), dec = segs.map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
    const set = new Set(lines), i = dec.findIndex((s) => s.length > 1 && set.has(s)); if (i < 0) return [];
    const cand = [];
    for (const nm of set) {
      if (/^(?:live|tutup|layar penuh|coba lagi|memuat)/i.test(nm) || /^(?:✕|⛶)/.test(nm)) continue;
      const s2 = segs.slice(); s2[i] = encodeURIComponent(nm); cand.push({ url: x.origin + s2.join('/') + x.search, name: nm });
      if (cand.length >= 300) break;
    }
    const ok = [], f = (net && typeof net.fetch === 'function') ? net.fetch.bind(net) : fetch;
    await pool(cand, 12, async (e) => {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 6000);
      try {
        const r = await f(e.url, { signal: ac.signal, headers: { 'User-Agent': UA, Referer: ref, Origin: new URL(ref).origin } });
        if (r.ok && /#EXTM3U/.test((await r.text()).slice(0, 300))) ok.push(e);
      } finally { clearTimeout(t); }
    });
    return ok;
  }
  async function renderOnce(u) {
    const streams = new Set(), apis = new Set();
    let w = null, html = '', lines = [], clicked = [];
    try {
      w = new BrowserWindow({ show: false, width: 1280, height: 800, webPreferences: { session: scanSession(), sandbox: true, contextIsolation: true, nodeIntegration: false, images: false, backgroundThrottling: false } });
      const wc = w.webContents;
      wc.setAudioMuted(true);
      wc.setUserAgent(UA);
      // main.js memblokir semua pengalihan; di jendela pemindai pengalihan ke situs publik harus boleh
      wc.removeAllListeners('will-redirect');
      wc.on('will-redirect', (e, to) => { if (isLocal(to)) e.preventDefault(); });
      scanHit = (d) => {
        if (/\.m3u8(?:$|[?#])/i.test(d.url)) streams.add(d.url);
        else if (d.resourceType === 'xhr' && d.method === 'GET' && apis.size < 15) apis.add(d.url);
      };
      await Promise.race([wc.loadURL(u).catch(() => { /* sebagian halaman tetap bisa dibaca */ }), sleep(30000)]);
      await sleep(8000);   // beri waktu peta / daftar memuat datanya
      html = String(await Promise.race([wc.executeJavaScript('document.documentElement.outerHTML.slice(0, 3000000)'), sleep(5000).then(() => '')]).catch(() => ''));
      if (html.includes('/api/cctv/start-stream')) {
        const cams = await wc.executeJavaScript('(' + pageOnDemand + ')()', true).catch(() => []);
        clicked = cams.map((c) => ({ url: core.onDemandUrl(new URL(u).origin, c.id), name: c.name }));
      }
      if (!clicked.length && !streams.size && !core.extractStreams(html, u).length) clicked = await clickEachCamera(wc, streams);
      if (!streams.size && !clicked.length && !core.extractStreams(html, u).length) {   // tidak ada stream yang tampak: klik kartu kamera pertama (maks 3 percobaan) dan lihat alamat yang diminta halaman
        const n = Number(await wc.executeJavaScript('(' + pageCards + ')()', true).catch(() => 0)) || 0;
        if (n) lines = await wc.executeJavaScript('(' + pageLines + ')()', true).catch(() => []);
        for (let i = 0; i < n && !streams.size; i++) { await wc.executeJavaScript('(' + pageClick + ')(' + i + ')', true).catch(() => false); await sleep(5000); }
      }
    } finally {
      scanHit = null;
      if (w && !w.isDestroyed()) w.destroy();
    }
    const out = clicked.concat(core.extractStreams(html, u));   // hasil klik didahulukan: namanya paling tepat
    for (const a of apis) { try { out.push(...core.extractStreams(await fetchText(a, 8000), a)); } catch { /* lanjut */ } }
    const known = new Set(out.map((s) => s.url));
    for (const s of streams) if (!known.has(s)) { out.push({ url: s, name: core.deriveName(s) }); known.add(s); }
    if (streams.size >= 1 && lines.length) {   // satu stream terlihat setelah klik kartu: terapkan polanya ke semua kamera di halaman
      try { for (const e of await expandStreamPattern(Array.from(streams)[0], lines, u)) if (!known.has(e.url)) out.push(e); } catch { /* tanpa perluasan */ }
    }
    return out;
  }
  const renderScan = (u) => { const r = scanChain.then(() => renderOnce(u)); scanChain = r.catch(() => { /* antrean tetap jalan */ }); return r; };

  // baca satu halaman portal + berkas JS / JSON / API satu situs yang ditautkannya, kumpulkan alamat .m3u8
  async function scanPage(u) {
    let res = [], failed = null;
    try { res = await scanStatic(u); } catch (e) { failed = e; }
    if (!res.length) {
      try {
        const seen = new Map();
        for (const s of await renderScan(u)) if (!seen.has(s.url)) seen.set(s.url, s);
        res = Array.from(seen.values()).slice(0, 200);
      } catch (e) { console.warn('cctv: pemindaian halaman gagal:', e && e.message); }
    }
    if (!res.length && failed) throw failed;
    return res;
  }
  async function scanStatic(u) {
    const res = new Map(), add = (list) => { for (const s of list) if (!res.has(s.url) || (!res.get(s.url).name && s.name)) res.set(s.url, s); };
    const get = async (l) => { try { return { l, t: await fetchText(l, 8000) }; } catch { return null; } };   // paralel + batas 8 dtk: satu berkas lambat tidak menahan yang lain
    const html = await fetchPage(u, 25000);
    add(core.extractStreams(html, u));
    const L1 = core.pageLinks(html, u), r1 = (await Promise.all(L1.map(get))).filter(Boolean);
    for (const x of r1) add(core.extractStreams(x.t, x.l));
    if (!res.size) {   // putaran kedua: alamat data (API / ajax) yang disebut di HTML dan JS tadi
      const seen = new Set([u].concat(L1)), L2 = [];
      for (const x of [{ l: u, t: html }].concat(r1)) for (const e of core.endpointHints(x.t, x.l)) if (!seen.has(e) && L2.length < 10) { seen.add(e); L2.push(e); }
      for (const x of (await Promise.all(L2.map(get))).filter(Boolean)) add(core.extractStreams(x.t, x.l));
    }
    if (!res.size) {   // putaran ketiga: halaman lain situs ini yang bernama cctv / kamera / peta (menu portal), lalu berkas dan API-nya
      const navs = core.pageNav(html, u), rn = (await Promise.all(navs.map(get))).filter(Boolean);
      for (const x of rn) add(core.extractStreams(x.t, x.l));
      if (!res.size) {
        const seen3 = new Set([u].concat(L1, navs)), L3 = [];
        for (const x of rn) for (const l of core.pageLinks(x.t, x.l).concat(core.endpointHints(x.t, x.l))) if (!seen3.has(l) && L3.length < 12) { seen3.add(l); L3.push(l); }
        for (const x of (await Promise.all(L3.map(get))).filter(Boolean)) add(core.extractStreams(x.t, x.l));
      }
    }
    return Array.from(res.values()).slice(0, 200);
  }
  function addToUserCatalog(items, city, replaceRef) {
    const f = path.join(app.getPath('userData'), 'cctv-katalog.json');
    keepBroken(f);
    const o = readJson(f), arr0 = Array.isArray(o) ? o : (o && Array.isArray(o.cameras) ? o.cameras : []);
    const same = (x) => !!x && Array.isArray(x.tags) && x.tags.includes('impor') && x.ref === replaceRef;
    const arr = replaceRef && items.length >= arr0.filter(same).length * 0.6 ? arr0.filter((x) => !same(x)) : arr0;   // hasil pemindaian utuh = ganti yang lama; sebagian saja = gabungkan (jangan menghapus gara-gara gangguan sesaat)
    const byUrl = new Map(arr.filter((x) => x && x.url).map((x) => [x.url, x])); let n = 0;
    for (const e of items) {
      const old = byUrl.get(e.url);
      if (old) { if (Array.isArray(old.tags) && old.tags.includes('impor')) { old.name = e.name; old.city = e.city || city; old.ref = e.ref || old.ref; if (Number.isFinite(e.lat) && Number.isFinite(e.lng)) { old.lat = e.lat; old.lng = e.lng; } } continue; }   // sudah ada: hasil impor lama diperbarui (nama yang lebih baik), entri tulisan tangan tidak disentuh
      const o = { name: e.name, city: e.city || city, url: e.url, ref: e.ref || undefined, lat: Number.isFinite(e.lat) ? e.lat : undefined, lng: Number.isFinite(e.lng) ? e.lng : undefined, tags: ['impor'] }; arr.push(o); byUrl.set(e.url, o); n++;
    }
    try { writeAtomic(f, JSON.stringify({ cameras: arr }, null, 2)); } catch (err) { throw new Error('katalog gagal ditulis: ' + String((err && err.message) || err).slice(0, 80)); }
    catLoaded = false;
    return n;
  }
  async function refreshRemote() {
    loadCatalog();
    const errs = [];
    if (catFetching || !cfg.sources.length) return errs;
    catFetching = true;
    try {
      const data = {}, prev = (readJson(cacheFile()) || {}).data || {};
      for (const u of cfg.sources) {
        try { data[u] = await fetchSource(u); }
        catch (e) { errs.push(core.maskUrl(u).slice(0, 60) + ': ' + String((e && e.message) || e).slice(0, 80)); if (prev[u]) data[u] = prev[u]; }
      }
      if (Object.keys(data).length) { catAt = Date.now(); try { fs.writeFileSync(cacheFile(), JSON.stringify({ at: catAt, data }), 'utf8'); } catch { /* abaikan */ } }
      rebuildRemote(data);
    } finally { catFetching = false; }
    return errs;
  }
  function maybeRefresh() { if (cfg.sources.length && Date.now() - catAt > CAT_TTL && !catFetching) refreshRemote().catch(() => { /* diam: dicoba lagi nanti */ }); }
  function openTmp(e) {
    let c = tmp.find((x) => x.url === e.url);
    if (!c) {
      c = { name: core.camName(e, new Set(all().map((x) => x.name.toLowerCase()))), url: e.url, ref: e.ref, label: e.name, base: e.name, city: e.city, id: e.id, tmp: true };
      tmp.push(c);
      while (tmp.length > TMP_MAX) { const i = tmp.findIndex((x) => x.name !== cur); tmp.splice(i < 0 ? 0 : i, 1); }
    }
    return c;
  }
  const lbl = (e) => e.name + ' · ' + e.city + (e.area ? ', ' + e.area : '');

  function noCatalogMsg(q) {
    return catAll().length ? 'Tidak ada kamera katalog untuk \"' + String(q).slice(0, 30) + '\". Coba nama kota lain atau kata lebih pendek.'
      : 'Katalog kamera masih kosong. Ketik /cctv isi (mengambil otomatis dari portal resmi ' + portals().map((x) => x.city).join(', ') + '), atau /cctv ambil <kota> <alamat portal>.';
  }

  // ---------- portal resmi bawaan + isi otomatis ----------
  // Halaman portal milik pemda / dinas yang dipindai /cctv isi. Satu perintah mengisi semuanya; mengetik kota yang katalognya kosong juga mengisi sendiri.
  const BUILTIN_PORTALS = [
    { key: 'semarang', city: 'Semarang', url: 'https://pantausemar.semarangkota.go.id/', alias: ['semarang'] },
    { key: 'solo', city: 'Surakarta', url: 'https://ccroom-dishub.surakarta.go.id/index.php/cctv', alias: ['solo', 'surakarta'] },
    { key: 'jogja', city: 'Yogyakarta', url: 'https://cctv.jogjakota.go.id/', alias: ['jogja', 'yogyakarta'] },
    { key: 'diy', city: 'DIY', url: 'https://cctv.jogjaprov.go.id/', alias: ['diy', 'jogjaprov', 'kulon progo', 'kulonprogo'] },   // mam.jogjaprov.go.id = arsip rekaman, bukan siaran
    { key: 'sleman', city: 'Sleman', url: 'https://24jam.slemankab.go.id/api-list-cctv.php', alias: ['sleman'] },
    { key: 'bantul', city: 'Bantul', url: 'https://bantulkab.go.id/cctv.html', alias: ['bantul'] },
    { key: 'gunungkidul', city: 'Gunungkidul', url: 'https://app-smartcity.gunungkidulkab.go.id/cctv', alias: ['gunungkidul', 'gunung kidul', 'wonosari'] },
    { key: 'boyolali', city: 'Boyolali', url: 'https://cctv.boyolali.go.id/', alias: ['boyolali'] },
    { key: 'karanganyar', city: 'Karanganyar', url: 'https://gishub.karanganyarkab.go.id/cctv/datav', alias: ['karanganyar', 'tawangmangu'] },
  ];
  const portals = () => {   // bawaan + tambahan pengguna (/cctv portal tambah, tombol + PORTAL); tambahan menimpa bawaan untuk kota yang sama
    const out = BUILTIN_PORTALS.map((p) => Object.assign({}, p));
    for (const u of cfg.portals) {
      const k = core.norm(u.city), o = { key: k.replace(/ /g, '-'), city: u.city, url: u.url, alias: [k] }, i = out.findIndex((p) => core.norm(p.city) === k);
      if (i >= 0) out[i] = o; else out.push(o);
    }
    return out;
  };
  const pst = new Map();   // kota (norm) -> 'ok' | 'err' | 'empty': hasil pemindaian portal terakhir (untuk panel wilayah)
  const note = (msg, busy, err) => sendWin('cctv-note', { msg: String(msg || '').slice(0, 160), busy: !!busy, err: !!err });
  const staleAt = new Map();
  const tried = new Set();   // portal yang sudah dicoba otomatis di sesi ini (gagal tidak diulang terus-menerus; /cctv isi <kota> memaksa)
  const portalFor = (q) => { const w = ' ' + core.qTokens(q).join(' ') + ' '; return portals().find((p) => p.alias.some((a) => w.includes(' ' + core.norm(a) + ' '))) || null; };   // cocok per kata utuh; alias dua kata ('gunung kidul') ikut cocok
  async function pool(arr, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, arr.length) }, async () => { while (i < arr.length) { const x = arr[i++]; try { await fn(x); } catch { /* lanjut */ } } }));
  }
  // Buang hanya yang jelas mati (404 / 410 / bukan playlist); timeout, 401 / 403 dan galat lain dipertahankan karena bisa jadi cuma menolak cek ini
  async function alive(e) {
    if (core.isOnDemand(e.url)) return true;   // siaran baru menyala saat ditonton: jangan dinyalakan hanya untuk dicek
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000);
    try {
      const f = (net && typeof net.fetch === 'function') ? net.fetch.bind(net) : fetch;
      let h = { 'User-Agent': UA };
      try { if (e.ref) h = { 'User-Agent': UA, Referer: e.ref, Origin: new URL(e.ref).origin }; } catch { /* abaikan */ }   // sama dengan yang dikirim ffmpeg
      const r = await f(e.url, { signal: ac.signal, headers: h });
      try { if (r.url && core.isPrivateHost(new URL(r.url).hostname)) return false; } catch { /* abaikan */ }   // dialihkan ke alamat lokal: buang
      if (r.status === 400 || r.status === 404 || r.status === 410) return false;
      if (!r.ok) return true;
      const txt = (await r.text()).slice(0, 300);
      return /#EXTM3U/.test(txt) || !/<\s*html/i.test(txt);
    } catch { return true; } finally { clearTimeout(t); }
  }
  async function importFrom(city, url) {
    const key = core.norm(city);
    try {
      const check = async (found) => {
        const items = core.parseCatalog(found.map((s) => ({ name: s.name, city, url: s.url, ref: url, lat: s.lat, lng: s.lng })), { remote: true });
        const ok = []; await pool(items, 24, async (e) => { if (await alive(e)) ok.push(e); });
        return { items, ok };
      };
      let { items, ok } = await check(await scanPage(url));
      // semua alamat di kode halaman sudah mati: coba ambil yang dipakai halaman saat benar-benar dijalankan
      if (items.length && !ok.length) { try { const r = await check(await renderScan(url)); if (r.ok.length) ({ items, ok } = r); } catch (e) { console.warn('cctv: pemindaian halaman gagal:', e && e.message); } }
      const added = ok.length ? addToUserCatalog(ok, city, url) : 0;   // url = halaman portal: alamat lama portal itu diganti yang baru (token kedaluwarsa tidak menumpuk)
      pst.set(key, ok.length ? 'ok' : 'empty');
      return { found: items.length, kept: ok.length, added, unnamed: ok.filter((e) => /^Kamera [0-9a-f]{4}$/i.test(e.name)).length };
    } catch (err) { pst.set(key, 'err'); throw err; }
  }
  // kamera satu kota: cocok persis dengan nama kota dulu (alias solo -> surakarta ikut), baru pencarian kata
  function cityEntries(q, limit) {
    const nq = core.norm(q), exact = catAll().filter((e) => e.cityN === nq);
    return exact.length ? exact.slice(0, limit || TMP_MAX) : core.searchCatalog(catAll(), q, limit);
  }
  async function searchAuto(q, limit) {
    let L = cityEntries(q, limit);
    if (L.length) return L;
    const p = portalFor(q);
    if (!p || tried.has(p.key)) return L;
    tried.add(p.key);
    note('Memindai portal ' + p.city + '…', true);
    try {
      const r = await importFrom(p.city, p.url);
      note(p.city + ': ' + (r.kept ? r.kept + ' kamera ditemukan' : 'portal terbuka, tapi tidak ada stream yang terbaca'), false, !r.kept);
    } catch (err) { note(p.city + ': portal tidak bisa dibuka (' + why(err) + ')', false, true); return L; }
    L = cityEntries(q, limit);
    return L.length ? L : core.searchCatalog(catAll(), p.city, limit);
  }

  // ---------- ffmpeg ----------
  function ffmpegPath() {
    const L = [cfg.ffmpeg, process.env.IRIS_FFMPEG, path.join(ROOT, 'ffmpeg.exe'), path.join(ROOT, 'bin', 'ffmpeg.exe'), path.join(ROOT, 'ffmpeg', 'bin', 'ffmpeg.exe')];
    for (const c of L) { try { if (c && path.isAbsolute(c) && fs.statSync(c).isFile()) return c; } catch { /* coba berikutnya */ } }
    return 'ffmpeg';   // PATH
  }

  // ---------- aliran ----------
  const sendWin = (ch, p) => { try { if (win && !win.isDestroyed()) win.webContents.send(ch, p); } catch { /* abaikan */ } };
  const setState = (state, msg) => sendWin('cctv-state', { state, cam: cur, msg: msg || '' });
  const sendCams = () => sendWin('cctv-cams', { cams: cfg.cams.concat(tmp).map((c) => c.name), labels: cfg.cams.concat(tmp).map((c) => c.label || c.name), cities: cfg.cams.concat(tmp).map((c) => c.city || ''), cur });
  const sendWinInfo = () => sendWin('cctv-win', { fs: !!(win && !win.isDestroyed() && win.isFullScreen()), top: !!(win && !win.isDestroyed() && win.isAlwaysOnTop()) });

  // Penyangga 5 menit terakhir kamera yang sedang dibuka (di RAM, maks 5 fps dan 200 MB). Ganti kamera = mulai dari nol.
  // <rec-core>
  const REC_MS = 300000, REC_MAX = 200 * 1024 * 1024, REC_STEP = 200;
  let rec = [], recBytes = 0, recCam = '', recBusy = false;
  function recPush(b, t) {
    if (recCam !== cur) { rec = []; recBytes = 0; recCam = cur; }
    if (rec.length && t - rec[rec.length - 1].t < REC_STEP - 20) return;
    rec.push({ t, b }); recBytes += b.length;
    while (rec.length && (t - rec[0].t > REC_MS || recBytes > REC_MAX)) recBytes -= rec.shift().b.length;
  }
  function recEncode(frames, file, codec) {   // waktu asli dipertahankan; jeda putus lebih dari 10 detik dipadatkan jadi 1 detik
    return new Promise((ok, bad) => {
      const p = spawn(ffmpegPath(), ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(1000 / REC_STEP), '-c:v', 'mjpeg', '-i', 'pipe:0',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', codec, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
      let tail = '';
      p.stderr.on('data', (c) => { tail = (tail + c).slice(-300); });
      p.stdin.on('error', () => { /* ffmpeg berhenti lebih dulu; galatnya ditangani di close */ });
      p.on('error', bad);
      p.on('close', (code) => (code === 0 ? ok() : bad(new Error(tail || 'ffmpeg kode ' + code))));
      (async () => {
        let due = 0, sent = 0;
        for (let i = 0; i < frames.length && p.exitCode === null; i++) {
          const gap = i + 1 < frames.length ? frames[i + 1].t - frames[i].t : REC_STEP;
          due += gap > 10000 ? 1000 : gap;
          const n = Math.round(due / REC_STEP) - sent; sent += n;
          for (let j = 0; j < n && p.exitCode === null; j++) if (!p.stdin.write(frames[i].b)) await new Promise((r) => { const go = () => { p.stdin.off('drain', go); p.off('close', go); r(); }; p.stdin.on('drain', go); p.on('close', go); });
        }
        p.stdin.end();
      })();
    });
  }
  // </rec-core>
  function stopStream() {
    gen++; clearTimeout(retryTimer); retryTimer = null;
    if (dog) { clearInterval(dog); dog = null; }
    const p = proc; proc = null;
    if (p) { try { p.kill(); } catch { /* abaikan */ } }
  }
  function scheduleRetry(my, msg) {
    if (my !== gen || !win || win.isDestroyed()) return;
    retry++;
    const wait = Math.min(15000, 1500 * retry);
    setState('error', (msg || 'terputus') + '\nMencoba lagi dalam ' + Math.ceil(wait / 1000) + ' detik…');
    retryTimer = setTimeout(() => { if (my === gen) startStream(true); }, wait);
  }
  const onDemand = core.makeOnDemand((u, o) => fetch(u, o));   // fetch Node: cookie diatur sendiri
  // selama ffmpeg hidup, ingatkan portal tiap 40 detik (sama seperti halaman aslinya)
  function keepAlive(p, cam) {
    if (!core.isOnDemand(cam.url)) return;
    const h = setInterval(() => { onDemand(cam.url, cam.ref, false).catch(() => { /* dicoba lagi 40 dtk kemudian */ }); }, 40000);
    p.on('exit', () => clearInterval(h));
    p.on('error', () => clearInterval(h));
  }
  function startStream(isRetry, source) {
    stopStream();
    if (wallWanted) return;   // mode dinding: satu proses per petak, bukan satu aliran besar
    const cam = find(cur);
    if (!cam || !win || win.isDestroyed()) return;
    if (!isRetry) retry = 0;
    const my = gen;
    setState('connecting', 'Menyambung ke ' + cur + '…');
    if (core.isOnDemand(cam.url) && !source) {
      const keep = retry, name = cur;
      onDemand(cam.url, cam.ref, true).then((src) => { if (my === gen && cur === name) { retry = keep; startStream(true, src); } })
        .catch((e) => { if (my === gen) scheduleRetry(my, why(e)); });
      return;
    }
    let p;
    try { p = spawn(ffmpegPath(), core.buildArgs(source || cam.url, cfg.quality, retry >= 2, cam.ref), { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch { setState('fatal', 'ffmpeg tidak bisa dijalankan.'); return; }
    keepAlive(p, cam);
    proc = p; errTail = ''; frames = 0; lastFrameAt = 0; startedAt = Date.now(); stalled = false;
    const split = core.makeSplitter((f) => {
      if (my !== gen) return;
      lastFrame = Buffer.from(f); lastFrameAt = Date.now();
      recPush(lastFrame, lastFrameAt);
      if (frames++ === 0) { retry = 0; setState('live'); }
      sendWin('cctv-frame', lastFrame);
    });
    p.stdout.on('data', split);
    p.stderr.on('data', (c) => { errTail = (errTail + c.toString('utf8')).slice(-800); });
    p.on('error', (e) => {
      if (my !== gen) return;
      if (e && e.code === 'ENOENT') { gen++; proc = null; if (dog) { clearInterval(dog); dog = null; } setState('fatal', 'ffmpeg tidak ditemukan.\nTaruh ffmpeg.exe di folder overlay, atau ketik di chat:\n/cctv ffmpeg C:\\jalur\\ke\\ffmpeg.exe'); }
      else { proc = null; scheduleRetry(my, 'ffmpeg gagal: ' + String((e && e.message) || e).slice(0, 100)); }
    });
    p.on('exit', (code) => {
      if (my !== gen) return;
      proc = null;
      if (!stalled && core.isAuthError(errTail)) {   // jangan coba ulang: banyak kamera mengunci akun setelah beberapa kali sandi salah
        gen++; if (dog) { clearInterval(dog); dog = null; }
        setState('fatal', 'Login ditolak (user atau sandi salah).\nTidak dicoba ulang otomatis supaya kamera tidak mengunci akun.\nPerbaiki: /cctv tambah ' + cur + ' <alamat baru>, lalu tekan R.');
        return;
      }
      if (!stalled && core.STALE.test(errTail) && cam.ref && !core.isOnDemand(cam.url)) staleRefresh(cam);
      scheduleRetry(my, stalled ? 'tidak ada gambar dari kamera' : (core.explainError(errTail) || ('ffmpeg berhenti (kode ' + code + ')')));
    });
    dog = setInterval(() => {   // macet: tidak ada bingkai pertama 25 dtk, atau bingkai berhenti 12 dtk
      if (my !== gen) return;
      const now = Date.now();
      if (frames ? now - lastFrameAt > 12000 : now - startedAt > 25000) { stalled = true; try { p.kill(); } catch { /* abaikan */ } }
    }, 3000);
  }

  // ---------- dinding kamera (God Eye) ----------
  // Sampai 12 kamera sekaligus per halaman, masing-masing satu proses ffmpeg berkualitas rendah (3 fps, lebar 400). Klik petak = layar penuh kamera itu.
  const WALL_Q = { fps: 15, w: 480, q: 8, light: true }, WALL_PER = 12;
  let wallWanted = false, wallPage = 0, wallTiles = [], wallGen = 0, wallDog = null, wallSubset = null;
  const wallDead = new Map();   // nama kamera (huruf kecil) -> waktu menyerah: tidak dipilih jadi cadangan selama 5 menit
  const SLOW_RETRY = 60000, MAX_SWAP = 5;   // wallSubset = daftar nama kamera dinding dari peta (null = semua)
  const wallNames = () => (wallSubset ? wallSubset.filter((n) => find(n)) : all().map((c) => c.name));
  function wallKill() {
    wallGen++;
    if (wallDog) { clearInterval(wallDog); wallDog = null; }
    for (const t of wallTiles) { clearTimeout(t.timer); if (t.proc) { try { t.proc.kill(); } catch { /* abaikan */ } } }
    wallTiles = [];
  }
  function wallOff() { wallSubset = null; if (!wallWanted && !wallTiles.length) return; wallWanted = false; wallKill(); sendWin('cctv-wall', { on: false }); }
  // ---- dinding pintar: petak yang menyerah diganti kamera cadangan (kota sama lebih dulu); tanpa cadangan, dicoba lagi tiap menit ----
  function wallSpare(cam) {
    const used = new Set(wallTiles.map((x) => x.cam && x.cam.name.toLowerCase())), now = Date.now();
    const pool = wallNames().map((n) => find(n)).filter((c) => c && !used.has(c.name.toLowerCase()) && !(wallDead.get(c.name.toLowerCase()) > now - 5 * 60000));
    return pool.find((c) => cam.city && c.city === cam.city) || pool[0] || null;
  }
  function tileGiveUp(i, my, msg) {
    if (my !== wallGen) return;
    const t = wallTiles[i]; if (!t || !t.cam) return;
    if (t.noswap) { sendWin('cctv-wstate', { i, state: 'fatal', msg }); return; }   // ffmpeg tidak ada: mengganti kamera tidak menolong
    wallDead.set(t.cam.name.toLowerCase(), Date.now());
    const sp = t.swaps < MAX_SWAP ? wallSpare(t.cam) : null;
    if (sp) {
      const from = t.cam; t.swaps++; t.cam = sp; t.retry = 0; t.frames = 0; t.err = ''; t.auth = false;
      sendWin('cctv-wswap', { i, name: sp.name, label: sp.label || sp.name, city: sp.city || '', id: sp.id || '', from: from.label || from.name });
      t.timer = setTimeout(() => wallSpawn(i, sp, my), 300);
      return;
    }
    sendWin('cctv-wstate', { i, state: 'fatal', msg });
    if (!t.auth) t.timer = setTimeout(() => { if (my === wallGen && wallTiles[i] === t) { t.retry = 4; wallSpawn(i, t.cam, my); } }, SLOW_RETRY);   // sambung ulang otomatis; login ditolak tidak diulang (bisa mengunci akun)
  }
  function wallSpawn(i, cam, my, source) {
    if (my !== wallGen) return;
    const t = wallTiles[i]; if (!t) return;
    if (core.isOnDemand(cam.url) && !source) {
      sendWin('cctv-wstate', { i, state: 'connecting' });
      onDemand(cam.url, cam.ref, true).then((src) => wallSpawn(i, cam, my, src)).catch((e) => {
        if (my !== wallGen) return;
        t.retry++;
        if (t.retry > 6) { tileGiveUp(i, my, why(e)); return; }
        sendWin('cctv-wstate', { i, state: 'error', msg: why(e) });
        t.timer = setTimeout(() => wallSpawn(i, cam, my), Math.min(12000, 1000 * t.retry));
      });
      return;
    }
    let p;
    try { p = spawn(ffmpegPath(), core.buildArgs(source || cam.url, WALL_Q, t.retry >= 2, cam.ref), { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch { t.noswap = true; sendWin('cctv-wstate', { i, state: 'fatal', msg: 'ffmpeg tidak bisa dijalankan' }); return; }
    keepAlive(p, cam);
    t.proc = p; t.err = ''; t.last = 0; t.start = Date.now(); t.frames = 0;
    sendWin('cctv-wstate', { i, state: 'connecting' });
    p.stdout.on('data', core.makeSplitter((f) => {
      if (my !== wallGen) return;
      t.last = Date.now();
      if (t.frames++ === 0) { t.retry = 0; sendWin('cctv-wstate', { i, state: 'live' }); }
      sendWin('cctv-wframe', { i, b: Buffer.from(f) });
    }));
    p.stderr.on('data', (c) => { t.err = (t.err + c.toString('utf8')).slice(-600); });
    const again = (msg) => {
      if (my !== wallGen) return;
      t.proc = null; t.retry++;
      if (t.retry > 6) { tileGiveUp(i, my, msg); return; }
      sendWin('cctv-wstate', { i, state: 'error', msg });
      t.timer = setTimeout(() => wallSpawn(i, cam, my), Math.min(12000, 1000 * t.retry));
    };
    p.on('error', (e) => { if (e && e.code === 'ENOENT') { t.retry = 99; t.noswap = true; again('ffmpeg tidak ditemukan'); } else again('ffmpeg gagal'); });
    p.on('exit', () => {
      if (core.isAuthError(t.err)) { t.retry = 99; t.auth = true; }   // jangan coba ulang: kamera bisa mengunci akun
      else if (core.STALE.test(t.err) && cam.ref && my === wallGen && !core.isOnDemand(cam.url)) staleRefresh(cam);   // alamat kedaluwarsa: ambil ulang dari portalnya
      again(core.explainError(t.err) || 'terputus');
    });
  }
  function wallRun() {
    stopStream(); wallKill();
    if (!win || win.isDestroyed()) return;
    const names = wallNames(), pages = Math.max(1, Math.ceil(names.length / WALL_PER));
    wallPage = Math.max(0, Math.min(wallPage, pages - 1));
    const slice = names.slice(wallPage * WALL_PER, (wallPage + 1) * WALL_PER), my = wallGen;
    wallTiles = slice.map((n) => ({ cam: find(n), retry: 0, proc: null, timer: null, last: 0, start: 0, frames: 0, err: '', swaps: 0, auth: false, noswap: false }));
    sendCams();
    sendWin('cctv-wall', { on: true, page: wallPage, pages, cams: slice, labels: slice.map((n) => { const c = find(n); return (c && c.label) || n; }), cities: slice.map((n) => { const c = find(n); return (c && c.city) || ''; }) });
    wallTiles.forEach((t, i) => { if (t.cam) t.timer = setTimeout(() => wallSpawn(i, t.cam, my), i * 120); });   // jeda 120 ms: CPU tidak melonjak sekaligus
    wallDog = setInterval(() => {   // macet: tidak ada bingkai pertama 25 dtk, atau bingkai berhenti 15 dtk
      const now = Date.now();
      for (const t of wallTiles) if (t.proc && (t.frames ? now - t.last > 15000 : now - t.start > 25000)) { try { t.proc.kill(); } catch { /* abaikan */ } }
    }, 5000);
  }
  function openWall(page, subset) {
    wallSubset = Array.isArray(subset) ? subset : null;
    if (!all().length) return { ok: false, msg: 'Belum ada kamera. /cctv isi  atau  /cctv wall <kota>' };
    wallWanted = true; wallPage = page || 0;
    const fresh = ensureWindow();
    if (!fresh) wallRun();   // jendela baru: mulai setelah halaman siap ('cctv-ready')
    const pages = Math.ceil(wallNames().length / WALL_PER);
    return { ok: true, msg: 'Dinding kamera: ' + wallNames().length + ' kamera' + (pages > 1 ? ' (' + pages + ' halaman, tombol ◀ ▶ atau , .)' : '') + '. Klik petak = layar penuh kamera itu, G = kembali ke dinding.' };
  }
  function loadTmp(L) {
    const taken = new Set(cfg.cams.map((x) => x.name.toLowerCase()));
    const cnt = new Map(), seq = new Map();
    for (const e of L) { const k = (e.city + '|' + e.name).toLowerCase(); cnt.set(k, (cnt.get(k) || 0) + 1); }
    tmp = L.map((e) => {
      const k = (e.city + '|' + e.name).toLowerCase(), n = (seq.get(k) || 0) + 1; seq.set(k, n);
      const c = { name: core.camName(e, taken), url: e.url, ref: e.ref, label: cnt.get(k) > 1 ? e.name + ' ' + n : e.name, base: e.name, city: e.city, id: e.id, tmp: true };   // nama kembar di satu kota diberi nomor
      taken.add(c.name.toLowerCase()); return c;
    });
  }

  // ---------- jendela ----------
  const fromCctv = (e) => !!(win && !win.isDestroyed() && e && e.sender === win.webContents);
  function iconPath() {   // ikon jendela: assets/icons/cctv-icon.ico, lalu folder yang sama dengan berkas ini
    for (const f of [path.join(ROOT, 'assets', 'icons', 'cctv-icon.ico'), path.join(ROOT, 'cctv-icon.ico')]) { try { if (fs.statSync(f).isFile()) return f; } catch { /* coba berikutnya */ } }
    return undefined;
  }
  function ensureWindow() {
    if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return false; }
    win = new BrowserWindow({
      width: 1180, height: 760, minWidth: 420, minHeight: 300, title: 'CCTV Iris', icon: iconPath(), backgroundColor: '#02040f', autoHideMenuBar: true, show: false,
      ...(process.platform === 'win32' ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#050a1c', symbolColor: '#7ab6ff', height: 40 } } : {}),   // bilah atas = header HTML sendiri (area seret), tombol - [] x tetap milik Windows
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'iris-aux', preload: path.join(__dirname, 'cctv-preload.js') },
    });
    const w = win;
    w.setMenuBarVisibility(false);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', (e) => e.preventDefault());
    w.once('ready-to-show', () => { if (!w.isDestroyed()) w.show(); });
    w.on('minimize', () => { if (win === w) { stopStream(); wallKill(); setState('idle', 'Dijeda (jendela diminimalkan)'); } });   // hemat CPU
    w.on('restore', () => { if (win === w) { if (wallWanted) wallRun(); else startStream(); } });
    w.on('enter-full-screen', sendWinInfo); w.on('leave-full-screen', sendWinInfo);
    w.on('closed', () => { if (win === w) { kioskStop(); stopStream(); wallKill(); wallWanted = false; win = null; lastFrame = null; rec = []; recBytes = 0; } });
    w.loadFile(path.join(__dirname, 'cctv.html')).catch(() => { /* ditutup sebelum selesai */ });
    return true;
  }
  ipcMain.on('cctv-ready', (e) => { if (!fromCctv(e)) return; sendCams(); sendWinInfo(); if (mapBoot) flushMap(); else if (wallWanted) wallRun(); else startStream(); });   // dibuka lewat /cctv peta: langsung ke peta, tanpa ffmpeg
  ipcMain.on('cctv-select', (e, n) => {
    if (!fromCctv(e)) return;
    const c = find(String(n || '').slice(0, 40)); if (!c) return;
    wallOff();   // klik petak / tab saat dinding aktif: keluar dari dinding ke layar penuh kamera itu
    cur = c.name; if (!c.tmp && cfg.last !== c.name) { cfg.last = c.name; save(); } sendCams(); startStream();
  });
  ipcMain.on('cctv-reconnect', (e) => { if (!fromCctv(e)) return; if (wallWanted) wallRun(); else startStream(); });
  ipcMain.on('cctv-wall', (e, on, d) => {
    if (!fromCctv(e)) return;
    if (!on) { wallOff(); startStream(); return; }
    const pages = Math.max(1, Math.ceil(wallNames().length / WALL_PER));
    wallWanted = true; wallPage = ((wallPage || 0) + (Number(d) || 0) + pages) % pages;
    wallRun();
  });
  // ---------- panel wilayah (halaman CCTV): kota, portal, dinding per kota ----------
  function mixCities(list, max) {   // bergantian antar kota supaya semua kota terwakili di dinding 'semua'
    const by = new Map(); for (const e of list) { if (!by.has(e.cityN)) by.set(e.cityN, []); by.get(e.cityN).push(e); }
    const g = Array.from(by.values()), out = [];
    for (let i = 0; out.length < max; i++) { let any = false; for (const a of g) if (i < a.length && out.length < max) { out.push(a[i]); any = true; } if (!any) break; }
    return out;
  }
  async function openCityWall(q) {
    await load();
    q = String(q || '').trim().slice(0, 40);
    if (!q) return { ok: false, msg: 'Nama kota kosong.' };
    const every = /^(semua|all)$/i.test(q);
    let L;
    if (every) {
      L = mixCities(catAll(), TMP_MAX);
      if (!L.length) { note('Katalog masih kosong: pilih satu kota yang bertanda "ambil".', false, true); return { ok: false, msg: 'Katalog kosong. ' + noCatalogMsg(q) }; }
    } else {
      const p = portalFor(q); if (p) tried.delete(p.key);   // klik kota = coba lagi walau tadi gagal
      L = await searchAuto(q, TMP_MAX);
      if (!L.length) { if (!p) note('Belum ada kamera untuk "' + q.slice(0, 24) + '". Tambahkan portalnya lewat + PORTAL / CEK.', false, true); return { ok: false, msg: noCatalogMsg(q) }; }
    }
    loadTmp(L);
    cfg.lastCity = every ? 'semua' : L[0].city; save();
    const r = openWall(0);
    note((every ? 'Semua kota' : L[0].city) + ': ' + L.length + ' kamera', false);
    return r;
  }
  // alamat stream kedaluwarsa (403 / 404 / bukan video): ambil ulang dari portal asalnya (maks sekali per 10 menit per portal), lalu petakan alamat baru ke petak yang tampil
  async function staleRefresh(cam) {
    const ref = cam && cam.ref; if (!ref || Date.now() - (staleAt.get(ref) || 0) < 10 * 60 * 1000) return;
    staleAt.set(ref, Date.now());
    const p = portals().find((x) => x.url === ref), city = (p && p.city) || cam.city || ''; if (!city) return;
    note('Alamat ' + city + ' kedaluwarsa, memperbarui dari portal…', true);
    try {
      const r = await importFrom(city, ref);
      const fresh = new Map();
      for (const e of catAll()) if (e.ref === ref) { if (!fresh.has(e.name)) fresh.set(e.name, []); fresh.get(e.name).push(e.url); }
      let changed = false;
      for (const c of tmp) if (c.ref === ref) { const a = fresh.get(c.base || c.label); if (a && a.length) { const next = a.shift(); if (next !== c.url) { c.url = next; changed = true; } } }
      if (changed && win && !win.isDestroyed() && !win.isMinimized()) { if (wallWanted) wallRun(); else startStream(); }   // petak yang sudah menyerah tidak mencoba lagi sendiri
      note(city + ': alamat diperbarui (' + r.kept + ' kamera)', false, !r.kept);
    } catch (err) { note(city + ': gagal memperbarui dari portal', false, true); }
  }
  async function portalAdd(city, url) {
    await load();
    city = String(city || '').trim().slice(0, 40);
    const pu = core.parseCamUrl(url);
    if (!city) return { ok: false, msg: 'Nama kota kosong.' };
    if (!pu.ok) return { ok: false, msg: 'Alamat ditolak: ' + pu.error };
    const u = new URL(pu.url);
    if (!/^https?:$/.test(u.protocol) || core.isPrivateHost(u.hostname)) return { ok: false, msg: 'Hanya halaman http(s) publik di internet.' };
    const k = core.norm(city), i = cfg.portals.findIndex((p) => core.norm(p.city) === k);
    if (i < 0 && cfg.portals.length >= 40) return { ok: false, msg: 'Maksimal 40 portal tambahan. Hapus dulu: /cctv portal hapus <kota>' };
    if (i >= 0) cfg.portals[i] = { city, url: pu.url }; else cfg.portals.push({ city, url: pu.url });
    save(); tried.add(k.replace(/ /g, '-'));
    try {
      const r = await importFrom(city, pu.url);
      return r.kept ? { ok: true, msg: city + ': ' + r.kept + ' kamera ditemukan.' } : { ok: false, msg: city + ': portal tersimpan, tapi tidak ada stream .m3u8 yang terbaca. Coba alamat halaman peta / daftar CCTV-nya.' };
    } catch (err) { return { ok: false, msg: city + ': portal tersimpan, tapi gagal dibuka (' + why(err) + ')' }; }
  }
  async function portalCheck() {
    const res = [];
    await pool(portals(), 8, async (p) => { try { await fetchPage(p.url, 20000); res.push({ p, ok: true }); } catch (err) { res.push({ p, ok: false, why: why(err) }); } });
    res.sort((a, b) => a.p.city.localeCompare(b.p.city));
    const bad = res.filter((x) => !x.ok);
    for (const x of res) { const k = core.norm(x.p.city); if (!x.ok) pst.set(k, 'err'); else if (pst.get(k) === 'err') pst.delete(k); }
    return { ok: !bad.length, msg: (res.length - bad.length) + ' dari ' + res.length + ' portal terbuka' + (bad.length ? ', ' + bad.length + ' mati' : '') + '\n' + res.map((x) => (x.ok ? 'OK    ' : 'MATI  ') + x.p.city + (x.ok ? '' : '  ' + x.why)).join('\n') };
  }
  ipcMain.handle('cctv-cities', async (e) => {
    if (!fromCctv(e)) return [];
    await load();
    const rows = new Map();
    for (const c of catAll()) { const r = rows.get(c.cityN) || { city: c.city, n: 0, portal: '' }; r.n++; rows.set(c.cityN, r); }
    for (const p of portals()) { const k = core.norm(p.city), r = rows.get(k) || { city: p.city, n: 0, portal: '' }; r.portal = p.url; rows.set(k, r); }
    const out = Array.from(rows, ([k, r]) => ({ city: r.city, n: r.n, portal: r.portal, st: r.n ? 'ok' : (pst.get(k) || '') }));
    out.sort((a, b) => (b.n > 0) - (a.n > 0) || (a.n > 0 ? b.n - a.n : a.city.localeCompare(b.city)));
    return out;
  });
  ipcMain.on('cctv-city', (e, q) => { if (!fromCctv(e)) return; openCityWall(q).catch(() => note('Gagal membuka kota itu.', false, true)); });
  ipcMain.handle('cctv-portal-add', async (e, city, url) => (fromCctv(e) ? portalAdd(city, url) : { ok: false, msg: 'ditolak' }));
  ipcMain.handle('cctv-check', async (e) => (fromCctv(e) ? portalCheck() : { ok: false, msg: 'ditolak' }));
  ipcMain.on('cctv-top', (e, on) => { if (!fromCctv(e)) return; win.setAlwaysOnTop(!!on, 'floating'); sendWinInfo(); });
  ipcMain.on('cctv-fs', (e) => { if (!fromCctv(e)) return; win.setFullScreen(!win.isFullScreen()); });
  // mode layar besar (kiosk): layar penuh + layar tidak boleh mati selama aktif; keluar mengembalikan keadaan semula
  let kioskBlock = -1, kioskOn = false, kioskWasFs = false;
  function kioskStop() { if (kioskBlock >= 0) { try { powerSaveBlocker.stop(kioskBlock); } catch { /* abaikan */ } kioskBlock = -1; } kioskOn = false; }
  ipcMain.on('cctv-kiosk', (e, on) => {
    if (!fromCctv(e) || !win || win.isDestroyed()) return;
    if (on) {
      if (!kioskOn) { kioskOn = true; kioskWasFs = win.isFullScreen(); try { kioskBlock = powerSaveBlocker.start('prevent-display-sleep'); } catch { /* abaikan */ } }
      win.setFullScreen(true);
    } else if (kioskOn) {
      kioskStop();
      if (!kioskWasFs && win.isFullScreen()) win.setFullScreen(false);
    }
  });
  ipcMain.on('cctv-esc', (e) => { if (fromCctv(e) && win.isFullScreen()) win.setFullScreen(false); });
  ipcMain.handle('cctv-clip', async (e) => {
    if (!fromCctv(e)) return { ok: false, error: 'ditolak' };
    const frames = rec.filter((x) => Date.now() - x.t <= REC_MS);
    if (recCam !== cur || frames.length < 10) return { ok: false, error: 'Rekaman belum cukup, biarkan kamera menyala dulu' };
    if (recBusy) return { ok: false, error: 'Masih menyimpan video sebelumnya' };
    recBusy = true;
    const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
    const name = 'CCTV_' + recCam + '_' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.mp4';
    const file = path.join(app.getPath('downloads'), name);
    try {
      try { await recEncode(frames, file, 'libx264'); } catch { await recEncode(frames, file, 'mpeg4'); }   // sebagian build ffmpeg tanpa libx264
      try { shell.showItemInFolder(file); } catch { /* abaikan */ }
      return { ok: true, name, sec: Math.round((frames[frames.length - 1].t - frames[0].t) / 1000) };
    } catch (err) { return { ok: false, error: 'Gagal membuat video: ' + String((err && err.message) || err).slice(0, 120) }; }
    finally { recBusy = false; }
  });
  // ---- rekam otomatis saat ada gerakan (kamera yang sedang dibuka): 10 dtk sebelum gerakan + sampai 15 dtk setelah berhenti, maks 2 menit per klip ----
  // Memakai penyangga rec di atas, jadi hanya kamera yang dibuka satu per satu (bukan petak dinding). Klip lama dihapus: disimpan maks 60 terakhir.
  const AR_PRE = 10000, AR_POST = 15000, AR_MAX = 120000, AR_KEEP = 60;
  let arEv = null, arTimer = null;
  const arDir = () => path.join(app.getPath('downloads'), 'CCTV-Iris-gerak');
  function arTrim(dir) {
    try {
      const fl = fs.readdirSync(dir).filter((n) => /^GERAK_.*\.mp4$/.test(n)).map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs })).sort((a, b) => b.t - a.t);
      for (const x of fl.slice(AR_KEEP)) { try { fs.unlinkSync(path.join(dir, x.n)); } catch { /* abaikan */ } }
    } catch { /* abaikan */ }
  }
  async function arFinish() {
    const ev = arEv; arEv = null; if (arTimer) { clearInterval(arTimer); arTimer = null; }
    if (!ev || ev.cam !== recCam) return;
    const frames = rec.filter((x) => x.t >= ev.from && x.t <= ev.last + AR_POST);
    if (frames.length < 10) return;
    for (let k = 0; k < 10 && recBusy; k++) await new Promise((r) => setTimeout(r, 1500));   // klip manual sedang diproses: tunggu
    if (recBusy) return;
    recBusy = true;
    const d = new Date(frames[0].t), p2 = (n) => String(n).padStart(2, '0'), dir = arDir();
    const name = 'GERAK_' + ev.cam.replace(/[^\p{L}\p{N}_.-]+/gu, '_').slice(0, 40) + '_' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.mp4';
    try {
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, name);
      try { await recEncode(frames, file, 'libx264'); } catch { await recEncode(frames, file, 'mpeg4'); }
      arTrim(dir);
      note('Klip gerakan tersimpan: ' + name);
    } catch (err) { note('Klip gerakan gagal: ' + String((err && err.message) || err).slice(0, 100), false, true); }
    finally { recBusy = false; }
  }
  function arTick() {
    if (!arEv) { clearInterval(arTimer); arTimer = null; return; }
    const now = Date.now();
    if (cur !== arEv.cam || recCam !== arEv.cam) { arEv = null; clearInterval(arTimer); arTimer = null; return; }   // kamera diganti: penyangga sudah dikosongkan
    if (now - arEv.last > AR_POST || now - arEv.from > AR_MAX + AR_PRE) arFinish();
  }
  ipcMain.on('cctv-motion', (e) => {
    if (!fromCctv(e) || !cur || recCam !== cur) return;
    const now = Date.now();
    if (!arEv) { arEv = { cam: cur, from: now - AR_PRE, last: now }; arTimer = setInterval(arTick, 2000); } else arEv.last = now;
  });
  ipcMain.on('cctv-clips-open', (e) => { if (!fromCctv(e)) return; try { fs.mkdirSync(arDir(), { recursive: true }); shell.openPath(arDir()); } catch { /* abaikan */ } });
  // ---- linimasa klip: daftar, putar (berkas dikirim sebagai byte), hapus, buka di pemutar bawaan ----
  const clipOk = (n) => typeof n === 'string' && /^GERAK_[\p{L}\p{N}_.-]{1,80}\.mp4$/u.test(n) && path.basename(n) === n;
  ipcMain.handle('cctv-clips', (e) => {
    if (!fromCctv(e)) return [];
    try {
      const dir = arDir();
      return fs.readdirSync(dir).filter(clipOk).map((n) => {
        const st = fs.statSync(path.join(dir, n)), m = /^GERAK_(.*)_\d{8}-\d{6}\.mp4$/u.exec(n);
        return { n, t: Math.round(st.mtimeMs), size: st.size, cam: m ? m[1] : n };
      }).sort((a, b) => b.t - a.t).slice(0, AR_KEEP);
    } catch { return []; }
  });
  ipcMain.handle('cctv-clip-get', (e, n) => {
    if (!fromCctv(e) || !clipOk(n)) return null;
    try { const f = path.join(arDir(), n); if (fs.statSync(f).size > 150 * 1024 * 1024) return null; return fs.readFileSync(f); } catch { return null; }
  });
  ipcMain.handle('cctv-clip-del', (e, n) => {
    if (!fromCctv(e) || !clipOk(n)) return false;
    try { fs.unlinkSync(path.join(arDir(), n)); return true; } catch { return false; }
  });
  // ---- preset dinding: kenali kamera di petak sekarang lewat id (dimuat lagi lewat 'cctv-map-wall') ----
  ipcMain.handle('cctv-wall-ids', (e) => {
    if (!fromCctv(e)) return [];
    return wallTiles.map((t) => (t && t.cam ? (t.cam.id ? t.cam.id : 's:' + t.cam.name) : null)).filter(Boolean).slice(0, WALL_PER);
  });
  ipcMain.on('cctv-clip-show', (e, n) => { if (fromCctv(e) && clipOk(n)) { try { shell.showItemInFolder(path.join(arDir(), n)); } catch { /* abaikan */ } } });
  // ---- foto otomatis saat gerakan: JPEG dikirim jendela (dari kanvas petak / kamera), diperiksa lalu disimpan di folder klip; maks 300 foto terakhir ----
  ipcMain.handle('cctv-shot', (e, name, data) => {
    if (!fromCctv(e)) return { ok: false };
    try {
      if (!ArrayBuffer.isView(data) || data.byteLength < 1000 || data.byteLength > 4 * 1024 * 1024) return { ok: false };
      const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
      if (b[0] !== 0xff || b[1] !== 0xd8) return { ok: false };
      const dir = arDir(); fs.mkdirSync(dir, { recursive: true });
      const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
      const nm = 'FOTO_' + String(name || '').replace(/[^\p{L}\p{N}_.-]+/gu, '_').slice(0, 40) + '_' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.jpg';
      fs.writeFileSync(path.join(dir, nm), b, { flag: 'wx' });
      const fl = fs.readdirSync(dir).filter((n) => /^FOTO_.*\.jpg$/.test(n)).map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs })).sort((x, y) => y.t - x.t);
      for (const x of fl.slice(300)) { try { fs.unlinkSync(path.join(dir, x.n)); } catch { /* abaikan */ } }
      return { ok: true };
    } catch { return { ok: false }; }
  });
  ipcMain.on('cctv-clip-ext', (e, n) => { if (fromCctv(e) && clipOk(n)) { try { shell.openPath(path.join(arDir(), n)); } catch { /* abaikan */ } } });
  ipcMain.handle('cctv-snap', (e) => {
    if (!fromCctv(e)) return { ok: false, error: 'ditolak' };
    if (!lastFrame || Date.now() - lastFrameAt > 15000) return { ok: false, error: 'Belum ada gambar untuk difoto' };
    try {
      const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
      const name = 'CCTV_' + cur + '_' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.jpg';
      const file = path.join(app.getPath('downloads'), name);
      fs.writeFileSync(file, lastFrame, { flag: 'wx' });   // wx: tidak pernah menimpa
      try { shell.showItemInFolder(file); } catch { /* abaikan */ }
      return { ok: true, name };
    } catch (err) { return { ok: false, error: 'Gagal menyimpan: ' + String((err && err.message) || err).slice(0, 100) }; }
  });
  // Jenis rinci kendaraan: foto potongan dikirim ke model gambar lewat 9Router (setelan .env sama dengan server.py). Hanya bila tombol AI dinyalakan.
  ipcMain.handle('cctv-kenali', async (e, img) => {
    if (!fromCctv(e)) return { ok: false, msg: 'ditolak' };
    if (typeof img !== 'string' || img.length > 400000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)) return { ok: false, msg: 'foto tidak valid' };
    try {
      const file = [path.join(require('os').homedir(), '.env'), path.join(ROOT, '.env')].find((f) => fs.existsSync(f));
      const txt = file ? fs.readFileSync(file, 'utf8') : '';
      const env = (k) => { const m = new RegExp('^\\s*(?:export\\s+)?' + k + '\\s*=\\s*(.*)$', 'm').exec(txt); return String(process.env[k] || (m ? m[1] : '')).trim().replace(/^(["'])(.*)\1$/, '$2'); };
      const base = (env('NINEROUTER_URL') || 'http://localhost:20128/v1').replace(/\/+$/, ''), key = env('NINEROUTER_API_KEY');
      const ask = 'Ini potongan gambar CCTV jalan di Indonesia berisi satu kendaraan. Balas HANYA JSON: {"jenis":"","merek":"","model":"","warna":""}. jenis = tipe bodi (mis. MPV, SUV, sedan, hatchback, pikap, motor matic, motor bebek, motor sport, bus besar, bus sedang, mikrobus, truk boks, truk bak). merek = pabrikan (mis. Honda, Yamaha, Toyota, Daihatsu, Suzuki, Mitsubishi). model = nama tipe yang paling mungkin (mis. Beat, Vario, NMAX, Avanza, Xenia, Brio, Innova, Hilux) dan tambahkan "?" bila kurang yakin. Beri tebakan terbaik dari bentuk bodi, lampu, dan proporsi; kosongkan HANYA bila gambar benar-benar tidak terbaca. Jangan membaca pelat nomor atau wajah orang.';
      const r = await fetch(base + '/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(60000),
        headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
        body: JSON.stringify({ model: env('NINEROUTER_VISION_MODEL') || env('NINEROUTER_MODEL') || 'Iris', stream: false, messages: [{ role: 'user', content: [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: img } }] }] }),
      });
      const raw = await r.text();
      if (!r.ok) return { ok: false, msg: '9Router HTTP ' + r.status + ' ' + raw.replace(/\s+/g, ' ').slice(0, 60) };
      let out = '';
      if (/^\s*data:/.test(raw)) {   // sebagian penyedia tetap membalas streaming
        for (const l of raw.split('\n')) { try { const c = JSON.parse(l.replace(/^data:\s*/, '')).choices[0]; out += (c.delta || c.message).content || ''; } catch { /* baris bukan JSON */ } }
      } else out = JSON.parse(raw).choices[0].message.content || '';
      const found = /\{[\s\S]*?\}/.exec(out);
      if (!found) return { ok: false, msg: 'balasan model bukan JSON: ' + (out.replace(/\s+/g, ' ').slice(0, 50) || 'kosong') };
      const j = JSON.parse(found[0]);
      const f = (v) => String(v || '').replace(/[\x00-\x1f]/g, ' ').trim().slice(0, 30);
      return { ok: true, jenis: f(j.jenis), merek: f(j.merek), model: f(j.model), warna: f(j.warna) };
    } catch (err) { return { ok: false, msg: String((err && err.message) || err).slice(0, 100) }; }
  });
  // Deteksi kendaraan: berkas dibaca dari folder models/ (atau folder berkas ini) lalu dikirim sebagai byte; jendela tetap tanpa akses jaringan / berkas.
  // Siapkan dengan:  node electron/cctv/cctv-alat.js siapkan [nano|tiny|s]
  ipcMain.handle('cctv-det', async (e) => {
    if (!fromCctv(e)) return { ok: false, msg: 'ditolak' };
    const dirs = [path.join(ROOT, 'models'), ROOT], rd = async (re) => {
      for (const d of dirs) { try { const f = fs.readdirSync(d).filter((n) => re.test(n)); if (f.length) return { file: path.join(d, f[0]), name: f[0] }; } catch { /* folder tidak ada */ } }
      return null;
    };
    try {
      const ort = await rd(/^ort\.min\.js$/i), wasm = await rd(/^ort-wasm-simd\.wasm$/i);
      let model = null; for (const n of ['yolox_s', 'yolox_tiny', 'yolox_nano']) { model = await rd(new RegExp('^' + n + '.*\\.onnx$', 'i')); if (model) break; }
      if (!ort || !wasm || !model) return { ok: false, msg: 'Berkas deteksi belum ada (' + [!ort && 'ort.min.js', !wasm && 'ort-wasm-simd.wasm', !model && 'model yolox_*.onnx'].filter(Boolean).join(', ') + '). Jalankan di folder overlay:  node cctv-alat.js siapkan' };
      const rf = (x) => fs.promises.readFile(x.file), [o, w, m] = await Promise.all([rf(ort), rf(wasm), rf(model)]);
      const sz = /_(\d{3})\b/.exec(model.name);
      return { ok: true, ort: o, wasm: w, model: m, name: model.name.replace(/\.onnx$/i, '').toUpperCase(), size: sz ? Number(sz[1]) : (/nano|tiny/i.test(model.name) ? 416 : 640) };
    } catch (err) { return { ok: false, msg: 'Gagal membaca berkas deteksi: ' + String((err && err.message) || err).slice(0, 120) }; }
  });
  app.on('will-quit', () => { stopStream(); wallKill(); });   // ffmpeg anak tidak ikut mati sendiri di Windows: matikan juga semua proses petak dinding

  // ---------- PETA GOD EYE ----------
  // Titik kamera di peta: koordinat dari portal (lat / lng di data), manual (cfg.pos), atau perkiraan pusat kota (titik berongga).
  // Tile peta diambil di sini (proses utama) lalu dikirim sebagai byte ke jendela CCTV, jadi CSP jendela tetap tertutup (tanpa akses jaringan).
  const CITY_GEO = {   // [lintang, bujur, radius sebaran dalam derajat]; hanya untuk titik perkiraan
    semarang: [-6.9932, 110.4203, 0.035], surakarta: [-7.5666, 110.8281, 0.03], yogyakarta: [-7.7956, 110.3695, 0.03], diy: [-7.88, 110.42, 0.2],
    sleman: [-7.716, 110.355, 0.06], bantul: [-7.888, 110.329, 0.05], gunungkidul: [-7.965, 110.6, 0.09], 'kulon progo': [-7.827, 110.159, 0.06],
    boyolali: [-7.532, 110.596, 0.05], karanganyar: [-7.598, 110.949, 0.05], klaten: [-7.7058, 110.6065, 0.04], magelang: [-7.4797, 110.2177, 0.03],
    salatiga: [-7.3305, 110.5084, 0.02], kudus: [-6.8048, 110.8405, 0.03], pekalongan: [-6.8886, 109.6753, 0.03], tegal: [-6.8694, 109.1402, 0.03],
    cilacap: [-7.7267, 109.0151, 0.05], purwokerto: [-7.4214, 109.2343, 0.04], jakarta: [-6.2088, 106.8456, 0.08], bandung: [-6.9175, 107.6191, 0.05],
    surabaya: [-7.2575, 112.7521, 0.06], malang: [-7.9666, 112.6326, 0.04], denpasar: [-8.6705, 115.2126, 0.04], medan: [3.5952, 98.6722, 0.06],
    'banda aceh': [5.5483, 95.3238, 0.04], palembang: [-2.9761, 104.7754, 0.05], makassar: [-5.1477, 119.4327, 0.05],
  };
  const POS_KEY = /^(?:[0-9a-f]{8}|s:[\p{L}\p{N}_.\-]{1,24})$/u;
  function geoOf(c) {
    const m = cfg.pos[c.id]; if (m) return { lat: m[0], lng: m[1], approx: false };
    if (Number.isFinite(c.lat) && Number.isFinite(c.lng)) return { lat: c.lat, lng: c.lng, approx: false };
    const k = CITY_GEO[c.cityN]; if (!k) return null;
    const h = parseInt(c.id, 16) >>> 0, a = (h % 3600) / 3600 * 2 * Math.PI, r = k[2] * Math.sqrt(0.04 + 0.96 * (((h >>> 12) % 1000) / 1000));
    return { lat: +(k[0] + Math.sin(a) * r).toFixed(6), lng: +(k[1] + Math.cos(a) * r / Math.cos(k[0] * Math.PI / 180)).toFixed(6), approx: true };
  }
  function setPos(key, lat, lng) {
    if (!POS_KEY.test(String(key))) return { ok: false, msg: 'ID kamera tidak valid.' };
    if (lat === null) { delete cfg.pos[key]; save(); return { ok: true, msg: 'Lokasi manual dihapus.' }; }
    if (!(Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return { ok: false, msg: 'Koordinat tidak valid (lintang -90..90, bujur -180..180).' };
    if (!(key in cfg.pos) && Object.keys(cfg.pos).length >= 3000) return { ok: false, msg: 'Terlalu banyak lokasi manual (maks 3000).' };
    cfg.pos[key] = [+lat.toFixed(6), +lng.toFixed(6)]; save();
    return { ok: true, msg: 'Lokasi kamera disimpan.' };
  }
  const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };

  // tile: antrean maks 6 unduhan sekaligus, cache di userData/cctv-tiles (14 hari)
  const TILE_URL = {
    dark: (z, x, y) => 'https://' + 'abcd'[(x + y) % 4] + '.basemaps.cartocdn.com/dark_all/' + z + '/' + x + '/' + y + '.png',
    osm: (z, x, y) => 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png',
    sat: (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x,
    topo: (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/' + z + '/' + y + '/' + x,
    lbl: (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/' + z + '/' + y + '/' + x,   // label di atas satelit (Satelit+)
  };
  const ttlOf = (s) => (s === 'sat' ? 60 : 14) * 24 * 3600 * 1000;   // citra satelit jarang berubah: simpan lebih lama
  function pruneTiles() {   // cache tile dibatasi ~400 MB: buang yang sangat basi, lalu yang tertua
    try {
      const root = path.join(app.getPath('userData'), 'cctv-tiles'); if (!fs.existsSync(root)) return;
      const all = []; let tot = 0;
      const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else { const st = fs.statSync(f); all.push({ f, t: st.mtimeMs, s: st.size, sty: path.relative(root, f).split(path.sep)[0] }); tot += st.size; } } };
      walk(root); const now = Date.now(), keep = [];
      for (const x of all) { if (now - x.t > ttlOf(x.sty) * 2) { try { fs.unlinkSync(x.f); tot -= x.s; } catch { /* abaikan */ } } else keep.push(x); }
      keep.sort((a, b) => a.t - b.t);
      for (const x of keep) { if (tot <= 400e6) break; try { fs.unlinkSync(x.f); tot -= x.s; } catch { /* abaikan */ } }
    } catch { /* cache tidak kritis */ }
  }
  setTimeout(pruneTiles, 45000);
  const tileQ = [], tileFly = new Map(); let tileAct = 0;
  async function tileLoad(j) {
    const file = path.join(app.getPath('userData'), 'cctv-tiles', j.style, String(j.z), j.x + '-' + j.y + '.tile');
    let stale = null;
    try { const st = fs.statSync(file), b = fs.readFileSync(file); if (Date.now() - st.mtimeMs < ttlOf(j.style)) return b; stale = b; } catch { /* belum ada */ }
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000);
    try {
      const f = (net && typeof net.fetch === 'function') ? net.fetch.bind(net) : fetch;
      const r = await f(TILE_URL[j.style](j.z, j.x, j.y), { signal: ac.signal, headers: { 'User-Agent': 'IrisCCTV/1.0 (aplikasi desktop pribadi)' } });
      if (!r.ok || !/^image\//i.test(r.headers.get('content-type') || '')) return stale;
      const b = Buffer.from(await r.arrayBuffer());
      if (!b.length || b.length > 600000) return stale;
      try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, b); } catch { /* cache gagal: tidak masalah */ }
      return b;
    } catch { return stale; } finally { clearTimeout(t); }
  }
  function tilePump() {
    while (tileAct < 6 && tileQ.length) {
      const j = tileQ.shift(); tileAct++;
      tileLoad(j).catch(() => null).then((b) => { tileAct--; j.res(b); tilePump(); });
    }
  }
  function tileGet(style, z, x, y) {
    if (!TILE_URL[style] || !Number.isInteger(z) || z < 2 || z > 19) return Promise.resolve(null);
    const n = 2 ** z; if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= n || y >= n) return Promise.resolve(null);
    const key = style + '/' + z + '/' + x + '/' + y;
    if (tileFly.has(key)) return tileFly.get(key);
    const p = new Promise((res) => {
      tileQ.push({ key, style, z, x, y, res });
      while (tileQ.length > 80) { const old = tileQ.shift(); old.res(null); }   // yang paling lama menunggu sudah tidak terlihat lagi
      tilePump();
    });
    tileFly.set(key, p); p.then(() => tileFly.delete(key));
    return p;
  }
  const camById = (id) => {
    id = String(id || '');
    if (/^[0-9a-f]{8}$/.test(id)) { const e = catAll().find((x) => x.id === id); return e ? openTmp(e) : null; }
    if (/^s:/.test(id)) return findSaved(id.slice(2));
    return null;
  };
  ipcMain.handle('cctv-map', async (e) => {
    if (!fromCctv(e)) return { pts: [], none: 0 };
    await load();
    const out = []; let none = 0;
    for (const c of catAll()) {
      const g = geoOf(c); if (!g) { none++; continue; }
      out.push({ id: c.id, name: c.name, city: c.city, area: c.area, lat: g.lat, lng: g.lng, approx: g.approx, tags: c.tags, src: hostOf(c.ref || c.url) });
    }
    for (const c of cfg.cams) {
      const p = cfg.pos['s:' + c.name];
      if (p) out.push({ id: 's:' + c.name, name: c.name, city: 'Pribadi', area: '', lat: p[0], lng: p[1], approx: false, tags: ['tersimpan'], src: 'kamera tersimpan' }); else none++;
    }
    return { pts: out, none };
  });
  ipcMain.handle('cctv-tile', (e, style, z, x, y) => (fromCctv(e) ? tileGet(String(style), z, x, y) : null));
  ipcMain.on('cctv-map-open', async (e, id) => {
    if (!fromCctv(e)) return;
    await load();
    const c = camById(id); if (!c) return;
    wallOff();
    cur = c.name; if (!c.tmp && cfg.last !== c.name) { cfg.last = c.name; save(); }
    sendCams(); startStream();
  });
  ipcMain.on('cctv-map-idle', (e) => { if (!fromCctv(e)) return; stopStream(); setState('idle', 'Peta dibuka: pilih titik kamera.'); });   // peta tanpa kamera terpilih: tidak ada ffmpeg yang jalan
  ipcMain.on('cctv-map-wall', async (e, ids) => {   // dinding dari titik-titik terpilih di peta (maks 12)
    if (!fromCctv(e) || !Array.isArray(ids)) return;
    await load();
    const L = [], order = [];
    for (const id of ids.slice(0, WALL_PER)) {
      if (typeof id !== 'string') continue;
      if (/^[0-9a-f]{8}$/.test(id)) { const en = catAll().find((x) => x.id === id); if (en) { L.push(en); order.push(null); } }
      else if (/^s:/.test(id)) { const sc = findSaved(id.slice(2)); if (sc) order.push(sc.name); }
    }
    if (!order.length) return;
    loadTmp(L); let k = 0;
    openWall(0, order.map((n) => (n === null ? tmp[k++].name : n)));
  });
  // penanda & favorit (disimpan di cctv.json)
  ipcMain.handle('cctv-marks', async (e) => { if (!fromCctv(e)) return { marks: [], favs: [], prefs: {} }; await load(); return { marks: cfg.marks, favs: cfg.favs, prefs: cfg.mprefs }; });
  ipcMain.handle('cctv-mark-set', async (e, m) => {
    if (!fromCctv(e)) return { ok: false, msg: 'ditolak' };
    await load(); const c = cleanMark(m); if (!c) return { ok: false, msg: 'Data penanda tidak valid.' };
    const i = cfg.marks.findIndex((x) => x.id === c.id);
    if (i >= 0) cfg.marks[i] = c; else if (cfg.marks.length >= 500) return { ok: false, msg: 'Terlalu banyak penanda (maks 500).' }; else cfg.marks.push(c);
    save(); return { ok: true };
  });
  ipcMain.handle('cctv-mark-del', async (e, id) => { if (!fromCctv(e)) return { ok: false }; await load(); cfg.marks = cfg.marks.filter((x) => x.id !== String(id)); save(); return { ok: true }; });
  ipcMain.handle('cctv-fav', async (e, id) => {
    if (!fromCctv(e)) return null;
    await load(); id = String(id || ''); if (!POS_KEY.test(id)) return null;
    const i = cfg.favs.indexOf(id);
    if (i >= 0) cfg.favs.splice(i, 1); else if (cfg.favs.length >= 200) return null; else cfg.favs.push(id);
    save(); return cfg.favs.slice();
  });
  ipcMain.on('cctv-pref', async (e, k, v) => {
    if (!fromCctv(e)) return; await load();
    if (k === 'style' && ['dark', 'osm', 'sat', 'hyb', 'topo'].includes(v)) cfg.mprefs.style = v; else if (k === 'lite') cfg.mprefs.lite = !!v; else return;
    save();
  });
  ipcMain.handle('cctv-setpos', (e, id, lat, lng) => (fromCctv(e) ? setPos(String(id || ''), Number(lat), Number(lng)) : { ok: false, msg: 'ditolak' }));
  ipcMain.handle('cctv-fill', async (e, q) => {   // ambil kamera dari portal (satu kota, atau semua bila q kosong) tanpa membuka dinding
    if (!fromCctv(e)) return { ok: false, msg: 'ditolak' };
    await load();
    q = String(q || '').trim().slice(0, 40);
    const list = q ? [portalFor(q)].filter(Boolean) : portals();
    if (!list.length) return { ok: false, msg: 'Belum ada portal untuk "' + q.slice(0, 24) + '". Tambahkan lewat + PORTAL.' };
    note('Memindai portal ' + (q ? list[0].city : 'resmi') + '…', true);
    const res = await Promise.all(list.map(async (x) => { tried.add(x.key); try { return await importFrom(x.city, x.url); } catch { return null; } }));
    const kept = res.reduce((a, r) => a + (r ? r.kept : 0), 0);
    note(kept ? kept + ' kamera ditemukan' : 'Portal terbuka, tapi tidak ada stream yang terbaca', false, !kept);
    return { ok: kept > 0, msg: kept + ' kamera' };
  });
  let mapBoot = null;
  const flushMap = () => { if (mapBoot) { sendWin('cctv-map-cmd', mapBoot); mapBoot = null; } };
  async function openMap(q) {
    await load();
    const fresh = ensureWindow();
    const qq = String(q || '').trim().slice(0, 40);
    mapBoot = { q: qq };
    if (!fresh) flushMap();   // jendela baru: dikirim setelah halaman siap ('cctv-ready')
    return { ok: true, msg: 'Peta kamera dibuka' + (qq ? ' (' + qq + ')' : '') + '. Klik titik = siaran langsung + info kamera.' };
  }

  // ---------- perintah dari overlay ----------
  const HELP = [
    'CCTV (kamera IP / RTSP, tampil di jendela sendiri):',
    '/cctv  buka (kamera terakhir)  |  /cctv <nama>  buka kamera itu  |  /cctv daftar',
    'Hapus: /cctv hapus <nama> (kamera tersimpan)  |  /cctv katalog hapus <kota atau nama>  |  /cctv katalog bersih (semua hasil impor)',
    'Pintasan global Ctrl+Alt+X: buka / tutup jendela CCTV (membuka dinding kota terakhir).  |  /cctv portal tambah <kota> <alamat halaman>  |  /cctv portal cek  |  /cctv portal hapus <kota>',
    '/cctv peta [kota]  PETA GOD EYE: semua kamera sebagai titik di peta; klik titik = siaran langsung + info. Titik berongga = lokasi perkiraan; tepatkan lewat tombol Atur lokasi atau /cctv lokasi <nama> <lintang> <bujur>  (hapus: /cctv lokasi <nama> hapus). Di jendela: M = peta.',
    '/cctv wall [kota]  DINDING: banyak kamera sekaligus (12 per halaman) di satu jendela; klik petak = layar penuh, G = kembali, ◀ ▶ ganti halaman.',
    '/cctv isi  ambil semua kamera dari portal resmi (Semarang, Solo, Jogja, DIY, Sleman, Bantul, Gunungkidul, Boyolali, Karanganyar), yang mati dibuang  |  /cctv isi <kota>  satu kota lalu langsung dibuka. Mengetik /cctv <kota> yang belum ada juga mengisi sendiri.',
    'Portal lain: Isi katalog dari portal pemda: /cctv ambil <kota> <alamat halaman portal>. Per kota: ketik /cctv <kota> (mis. /cctv jogja), daftar kamera langsung muncul; pilih. /cctv kota <kota> membuka semua kamera kota itu (angka 1-9 untuk pindah). /cctv cari <kata>  |  /cctv katalog  |  /cctv sumber tambah <https://...json>',
    '/cctv tambah <nama> <alamat>  mis. /cctv tambah depan rtsp://user:sandi@192.168.1.20:554/stream2',
    '/cctv hapus <nama>  |  /cctv tutup  |  /cctv kualitas hemat|normal|tajam|mulus  |  /cctv ffmpeg <jalur ffmpeg.exe>',
    'Butuh ffmpeg (ffmpeg.exe di folder overlay atau di PATH). Pakai sub-stream kamera supaya ringan (Hikvision biasanya /Streaming/Channels/102, Dahua subtype=1, Tapo /stream2).',
    'Di jendela: 1-9 pilih kamera, R sambung ulang, S foto, T selalu di atas, F layar penuh. Alamat disimpan terenkripsi; sandi dengan karakter khusus ditulis dengan kode % (@ jadi %40).',
  ].join('\n');

  function openCam(c) {
    wallOff();
    cur = c.name; if (!c.tmp) { cfg.last = c.name; save(); }
    const fresh = ensureWindow();
    if (!fresh) { sendCams(); startStream(); }   // jendela sudah ada: ganti kamera sekarang; baru dibuat: mulai setelah halaman siap ('cctv-ready')
    return { ok: true, msg: 'Membuka kamera "' + c.name + '"…' };
  }
  // ---------- cek lalu lintas dari chat ----------
  // cari kamera dari nama bebas: semua kata harus ada di nama + kota ("nol km" cocok dengan "ATCS Kmnol")
  function findPlace(q) {
    const flat = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const words = String(q || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !/^(di|atcs|cctv|kamera|simpang|jalan|jl|daerah|area)$/.test(w));
    if (!words.some((w) => w.length >= 3)) return null;
    const list = cfg.cams.concat(tmp).map((c) => ({ url: c.url, ref: c.ref, name: c.label || c.name, key: flat(c.name + (c.label || '') + (c.city || '')), own: 0 }))
      .concat(catAll().map((c) => ({ url: c.url, ref: c.ref, name: c.name, key: flat(c.name + (c.area || '') + (c.city || '')), own: 1 })));
    const hit = list.filter((c) => words.every((w) => c.key.includes(w) || c.key.includes(flat(core.norm(w))))).sort((a, b) => a.own - b.own || a.key.length - b.key.length);
    return hit[0] || null;
  }
  // ambil sampai 3 bingkai (jarak 1 detik) tanpa membuka jendela
  async function grabFrames(cam) {
    const url = core.isOnDemand(cam.url) ? await onDemand(cam.url, cam.ref, true) : cam.url;
    return new Promise((ok, bad) => {
      const got = []; let err = '', done = false;
      const p = spawn(ffmpegPath(), core.buildArgs(url, { fps: 1, w: 960, q: 4 }, false, cam.ref), { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      const end = () => { if (done) return; done = true; clearTimeout(t); try { p.kill(); } catch { /* abaikan */ } if (got.length) ok(got.slice(0, 3)); else bad(new Error(core.explainError(err) || 'tidak ada gambar dari kamera')); };
      const t = setTimeout(end, 30000);
      p.stdout.on('data', core.makeSplitter((f) => { got.push(Buffer.from(f)); if (got.length >= 3) end(); }));
      p.stderr.on('data', (c) => { err = (err + c).slice(-800); });
      p.on('error', (e) => { err = String(e.message || e); end(); });
      p.on('exit', end);
    });
  }
  // riwayat hitungan per kamera (lokal): banding dengan jam yang sama (±1 jam) dari pengecekan sebelumnya
  function bandingBiasa(nama, total) {
    const file = path.join(app.getPath('userData'), 'cctv-lalin.json');
    let h = {};
    try { h = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { /* belum ada */ }
    const now = Date.now(), jam = new Date(now).getHours();
    const lama = Array.isArray(h[nama]) ? h[nama] : [];
    const sama = lama.filter((e) => { const d = Math.abs(new Date(e.t).getHours() - jam); return now - e.t > 1800000 && Math.min(d, 24 - d) <= 1; }).map((e) => e.n).sort((a, b) => a - b);
    h[nama] = lama.concat({ t: now, n: total }).slice(-200);
    try { writeAtomic(file, JSON.stringify(h)); } catch { /* abaikan */ }
    if (sama.length < 3) return '';   // data belum cukup untuk dibandingkan
    const med = sama[sama.length >> 1], beda = total - med, batas = Math.max(3, med * 0.3);
    return ' ' + (beda > batas ? 'Lebih ramai' : (beda < -batas ? 'Lebih sepi' : 'Kurang lebih sama')) + ' dibanding biasanya di jam segini (' + med + ' kendaraan, dari ' + sama.length + ' pengecekan).';
  }
  async function cekRamai(q) {
    const cam = findPlace(q);
    if (!cam) return { ok: false, none: true, msg: 'Tidak ada kamera yang cocok dengan "' + q.slice(0, 40) + '". Buka dulu kotanya: /cctv kota <nama kota>' };
    try {
      const r = await hitung.count(await grabFrames(cam));
      const level = r.total <= 5 ? 'lengang' : (r.total <= 15 ? 'sedang' : 'ramai');
      const rinci = Object.entries(r.n).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ');
      const jam = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      const catatan = r.gelap ? ' Gambarnya gelap, jadi hitungan bisa jauh di bawah aslinya.' : bandingBiasa(cam.name, r.total);
      return { ok: true, img: r.img, msg: cam.name + ' (' + jam + '): ' + level + ', sekitar ' + r.total + ' kendaraan' + (rinci ? ' (' + rinci + ')' : '') + '. Ini perkiraan dari foto, bukan ukuran kecepatan.' + catatan };
    } catch (e) { return { ok: false, msg: 'Gagal mengecek ' + cam.name + ': ' + core.maskUrl(String((e && e.message) || e)).slice(0, 160) }; }
  }
  async function handle(line) {
    await load();
    const s = String(line == null ? '' : line).trim().slice(0, 700);
    const m = s.match(/^(\S+)\s*(.*)$/s), sub = m ? m[1].toLowerCase() : '', rest = m ? m[2].trim() : '';
    switch (sub) {
      case '': {
        if (!cfg.cams.length) return { ok: false, msg: 'Belum ada kamera.\n' + HELP };
        return openCam(find(cfg.last) || cfg.cams[0]);
      }

      case 'wall': case 'dinding': case 'grid': case 'god': {   // /cctv wall [kota]: banyak kamera sekaligus dalam satu jendela
        if (rest) return await openCityWall(rest);   // 'semua' = campuran semua kota
        return openWall(0);
      }

      case 'nama': case 'ganti': case 'rename': {   // /cctv nama <nama lama atau kata awalnya> <nama baru>: ganti nama kamera katalog (tampil di petak dan tab)
        const mm = rest.match(/^(\S+)\s+(.{2,60})$/s);
        if (!mm) return { ok: false, msg: 'Format: /cctv nama <nama lama> <nama baru>   mis. /cctv nama semarang-054a8872-f44 Simpang Lima\nNama lama = yang tertulis di tab (atau tulisan di bawah petak).' };
        const c = findLoose(mm[1]); if (!c) return { ok: false, msg: 'Tidak ada kamera \"' + mm[1].slice(0, 30) + '\".' };
        const label = mm[2].trim();
        c.label = label;
        const f = path.join(app.getPath('userData'), 'cctv-katalog.json'), o = readJson(f), arr = Array.isArray(o) ? o : (o && Array.isArray(o.cameras) ? o.cameras : null);
        let saved = false;
        if (arr) { const ent = arr.find((x) => x && x.url === c.url); if (ent) { ent.name = label; try { writeAtomic(f, JSON.stringify({ cameras: arr }, null, 2)); saved = true; catLoaded = false; } catch { /* abaikan */ } } }
        sendCams();
        if (wallWanted) wallRun();
        return { ok: true, msg: 'Kamera diganti nama menjadi \"' + label + '\"' + (saved ? ' (tersimpan di katalog).' : ' (hanya untuk sesi ini; kamera ini tidak ada di katalog impor).') };
      }
      case 'peta': case 'map': return openMap(rest);   // /cctv peta [kota]
      case 'lokasi': case 'posisi': case 'geo': {   // /cctv lokasi <nama kamera> <lintang> <bujur> | <nama> hapus
        const mm = rest.match(/^(.+?)\s+(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/), dm = rest.match(/^(.+?)\s+(?:hapus|reset)$/i);
        if (!mm && !dm) return { ok: false, msg: 'Format: /cctv lokasi <nama kamera> <lintang> <bujur>   mis. /cctv lokasi semarang-simpang-lima -6.9906 110.4229\nHapus: /cctv lokasi <nama> hapus. Lebih mudah di peta: pilih kamera, tombol Atur lokasi, klik tempatnya.' };
        const c = findLoose((mm || dm)[1].trim()); if (!c) return { ok: false, msg: 'Tidak ada kamera \"' + (mm || dm)[1].slice(0, 30) + '\" yang sedang terbuka. Buka dulu (/cctv <kota>) atau atur lewat peta.' };
        const key = c.tmp ? c.id : 's:' + c.name; if (!key) return { ok: false, msg: 'Kamera ini tidak punya ID katalog.' };
        const g = mm ? core.validGeo(parseFloat(mm[2]), parseFloat(mm[3])) : null;
        if (mm && !g) return { ok: false, msg: 'Koordinat tidak valid (lintang -90..90, bujur -180..180).' };
        const r = setPos(key, g ? g.lat : null, g ? g.lng : null);
        return { ok: r.ok, msg: r.ok ? 'Kamera \"' + (c.label || c.name) + '\": ' + (g ? 'lokasi ' + g.lat + ', ' + g.lng : 'lokasi manual dihapus') + '. Lihat: /cctv peta' : r.msg };
      }
      case 'bantuan': case 'help': case '?': return { ok: true, msg: HELP };
      case 'daftar': case 'list': case 'ls':
        return { ok: true, msg: cfg.cams.length ? 'Kamera (' + cfg.cams.length + '/' + core.MAX_CAMS + '), kualitas ' + cfg.quality + ':\n' + cfg.cams.map((c, i) => (i + 1) + '. ' + c.name + '  ' + core.maskUrl(c.url)).join('\n') + (tmp.length ? '\nSementara (katalog): ' + tmp.map((c) => c.name).join(', ') : '') : (tmp.length ? 'Kamera sementara (katalog): ' + tmp.map((c) => c.name).join(', ') : 'Belum ada kamera. /cctv tambah <nama> <alamat>  atau  /cctv cari <kota>') };
      case 'tambah': case 'add': case 'simpan': {
        const mm = rest.match(/^(\S+)\s+(\S+)$/);
        if (!mm) return { ok: false, msg: 'Format: /cctv tambah <nama> <alamat>   mis. /cctv tambah depan rtsp://user:sandi@192.168.1.20:554/stream2' };
        if (!core.validName(mm[1])) return { ok: false, msg: 'Nama kamera: 1 sampai 24 huruf / angka / _ . - (tanpa spasi).' };
        const pu = core.parseCamUrl(mm[2]); if (!pu.ok) return { ok: false, msg: 'Alamat ditolak: ' + pu.error };
        const old = findSaved(mm[1]);
        tmp = tmp.filter((x) => x.name.toLowerCase() !== mm[1].toLowerCase());
        if (!old && cfg.cams.length >= core.MAX_CAMS) return { ok: false, msg: 'Maksimal ' + core.MAX_CAMS + ' kamera. Hapus dulu: /cctv hapus <nama>' };
        if (old) { old.url = pu.url; } else cfg.cams.push({ name: mm[1], url: pu.url });
        await save(); sendCams();
        const nm = (old || findSaved(mm[1])).name;
        if (win && !win.isDestroyed() && cur.toLowerCase() === nm.toLowerCase()) startStream();
        return { ok: true, msg: 'Kamera "' + nm + '" disimpan (' + core.maskUrl(pu.url) + '). Buka: /cctv ' + nm };
      }
      case 'hapus': case 'del': case 'rm': case 'remove': {
        const c = find(rest); if (!c) return { ok: false, msg: 'Tidak ada kamera "' + rest.slice(0, 30) + '". /cctv daftar' };
        cfg.cams = cfg.cams.filter((x) => x !== c); tmp = tmp.filter((x) => x !== c);
        if (cfg.last === c.name) cfg.last = '';
        save();
        if (cur === c.name) { cur = ''; stopStream(); if (win && !win.isDestroyed()) { if (all().length) { cur = all()[0].name; sendCams(); startStream(); } else win.close(); } }
        else sendCams();
        return { ok: true, msg: 'Kamera "' + c.name + '" dihapus.' };
      }

      case 'cek': case 'ramai': return cekRamai(rest);   // /cctv cek <nama tempat>
      case 'buka': case 'open': {
        const mid = rest.match(/^#([0-9a-f]{8})$/i);
        if (mid) { const e = catAll().find((x) => x.id === mid[1].toLowerCase()); if (!e) return { ok: false, msg: 'Kamera katalog itu sudah tidak ada. Cari lagi: /cctv kota <nama kota>' }; return openCam(openTmp(e)); }
        const c = findLoose(rest); if (c) return openCam(c);
        return { ok: false, msg: 'Tidak ada kamera \"' + rest.slice(0, 30) + '\". /cctv daftar  |  /cctv cari <kota>' };
      }


      case 'isi': case 'fill': case 'update': {   // satu perintah: pindai portal resmi (semua, atau satu kota) lalu buang yang jelas mati; untuk satu kota langsung dibuka
        const p = rest ? portalFor(rest) : null;
        if (rest && !p) return { ok: false, msg: 'Portal bawaan untuk \"' + rest.slice(0, 30) + '\" belum ada (' + portals().map((x) => x.key).join(', ') + '). Portal lain: /cctv ambil <kota> <alamat halaman>' };
        const res = await Promise.all((p ? [p] : portals()).map(async (x) => { tried.add(x.key); try { return { x, r: await importFrom(x.city, x.url) }; } catch (err) { return { x, err: core.maskUrl(String((err && err.message) || err)).slice(0, 60) }; } }));
        const lines = res.map(({ x, r, err }) => x.city + ': ' + (err ? 'gagal (' + err + ')' : (r.kept ? r.kept + ' kamera' : 'tidak ada stream yang terbaca') + (r && r.found > r.kept ? ', ' + (r.found - r.kept) + ' mati dibuang' : '') + (r && r.unnamed ? ', ' + r.unnamed + ' belum bernama (ganti: /cctv nama <lama> <baru>)' : '')));
        const msg = 'Katalog diperbarui:\n' + lines.join('\n');
        if (p && res[0].r && res[0].r.kept) { const o = await handle('wall ' + p.city); return { ok: o.ok, msg: msg + '\n' + (o.msg || '') }; }
        return { ok: res.some((z) => z.r && z.r.kept), msg: msg + (p ? '\nKalau gagal: buka portalnya di browser untuk memastikan alamatnya hidup, lalu /cctv ambil ' + p.city + ' <alamat halaman>' : '\nBuka: /cctv <kota>') };
      }
      case 'ambil': case 'impor': case 'import': case 'scan': {
        const mm = rest.match(/^(.+?)\s+(https?:\/\/\S+)$/i);
        if (!mm) return { ok: false, msg: 'Format: /cctv ambil <kota> <alamat halaman portal>   mis. /cctv ambil boyolali https://cctv.boyolali.go.id/\nMembaca halaman itu dan mengumpulkan alamat .m3u8 ke katalog.' };
        const city = mm[1].trim().slice(0, 40), pu = core.parseCamUrl(mm[2]);
        if (!pu.ok) return { ok: false, msg: 'Alamat ditolak: ' + pu.error };
        if (core.isPrivateHost(new URL(pu.url).hostname)) return { ok: false, msg: 'Hanya halaman publik di internet (bukan alamat jaringan lokal).' };
        let found;
        try { found = await scanPage(pu.url); } catch (err) { return { ok: false, msg: 'Halaman gagal dibaca: ' + core.maskUrl(String((err && err.message) || err)).slice(0, 100) }; }
        const items = core.parseCatalog(found.map((s) => ({ name: s.name, city, url: s.url, ref: pu.url, lat: s.lat, lng: s.lng })), { remote: true });
        if (!items.length) return { ok: false, msg: 'Tidak ada alamat .m3u8 yang terbaca dari halaman itu. Portal berbasis peta kadang baru memuatnya saat video diputar: ambil manual lewat F12 > Network > filter m3u8, lalu /cctv tambah <nama> <alamat>.' };
        const n = addToUserCatalog(items, city);
        return { ok: true, msg: items.length + ' alamat ditemukan (' + n + ' baru, sisanya diperbarui) di katalog kota ' + city + '.\nContoh: ' + items.slice(0, 5).map((e) => e.name).join(', ') + (items.length > 5 ? ', ...' : '') + '\nCoba: /cctv ' + city + '  (tidak semua alamat pasti hidup; yang mati akan gagal tersambung)' };
      }
      case 'cari': case 'search': {
        if (!rest) return { ok: false, msg: 'Format: /cctv cari <kota atau kata>   mis. /cctv cari jogja malioboro' };
        const L = await searchAuto(rest, 10);
        if (!L.length) return { ok: false, msg: noCatalogMsg(rest) };
        return { ok: true, msg: 'Katalog \"' + rest.slice(0, 30) + '\" (' + L.length + '):\n' + L.map((e, i) => (i + 1) + '. ' + lbl(e) + '   /cctv buka #' + e.id).join('\n') + '\nSatu kota sekaligus (geser dengan angka 1-9): /cctv kota <nama kota>' };
      }
      case 'kota': case 'city': {   // buka semua kamera satu kota (maks 120 sementara); angka 1-9 di jendela berpindah antar kamera
        if (!rest) { ensureWindow(); return { ok: true, msg: 'Jendela CCTV dibuka: pilih kota di panel wilayah (kiri), atau /cctv kota <nama kota>.' }; }
        const L = await searchAuto(rest, TMP_MAX);
        if (!L.length) return { ok: false, msg: noCatalogMsg(rest) };
        loadTmp(L);
        const r = openCam(tmp[0]);
        return { ok: true, msg: r.msg + '\nKamera kota \"' + rest.slice(0, 30) + '\" (' + L.length + '), pindah dengan angka 1-' + Math.min(9, L.length) + ' di jendela:\n' + L.map((e, i) => (i + 1) + '. ' + lbl(e)).join('\n') };
      }
      case 'katalog': case 'catalog': {
        const dm = rest.match(/^(hapus|del|rm|bersih|clear)\s*(.*)$/i);
        if (dm) {   // hapus kamera hasil impor dari katalog: per kota / nama, atau semua hasil impor sekaligus
          const f = path.join(app.getPath('userData'), 'cctv-katalog.json'), o = readJson(f), arr = Array.isArray(o) ? o : (o && Array.isArray(o.cameras) ? o.cameras : null);
          if (!arr || !arr.length) return { ok: false, msg: 'Belum ada katalog impor yang tersimpan.' };
          const clear = /^(bersih|clear)$/i.test(dm[1]), arg = dm[2].trim(), toks = core.qTokens(arg);
          if (!clear && !toks.length) return { ok: false, msg: 'Format: /cctv katalog hapus <kota atau nama>   mis. /cctv katalog hapus banda aceh\nSemua hasil impor sekaligus: /cctv katalog bersih' };
          const hit = (s, t) => core.norm(s).split(' ').some((w) => w.startsWith(t));
          const gone = (x) => !!x && (clear ? Array.isArray(x.tags) && x.tags.includes('impor') : toks.every((t) => hit(x.city || '', t)) || toks.every((t) => hit(x.name || '', t)));
          const keep = arr.filter((x) => !gone(x)), removed = arr.filter(gone), urls = new Set(removed.map((x) => x.url));
          if (!removed.length) return { ok: false, msg: 'Tidak ada kamera katalog yang cocok dengan \"' + arg.slice(0, 30) + '\".' };
          try { writeAtomic(f, JSON.stringify({ cameras: keep }, null, 2)); } catch (err) { return { ok: false, msg: 'Katalog gagal ditulis: ' + String((err && err.message) || err).slice(0, 80) }; }
          catLoaded = false; tmp = tmp.filter((c) => !urls.has(c.url));
          if (cur && !find(cur)) cur = (all()[0] || {}).name || '';
          sendCams();
          if (wallWanted) { if (all().length) wallRun(); else wallOff(); }
          return { ok: true, msg: removed.length + ' kamera dihapus dari katalog' + (clear ? ' (semua hasil impor).' : ' (' + arg.slice(0, 30) + ').') + ' Sisa: ' + keep.length + '. Kamera tersimpan (/cctv tambah) tidak ikut terhapus; itu lewat /cctv hapus <nama>.' };
        }
        const n = catAll().length, cities = new Set(catAll().map((e) => core.norm(e.city)));
        return { ok: true, msg: 'Katalog CCTV: ' + n + ' kamera di ' + cities.size + ' kota (berkas: ' + path.join(app.getPath('userData'), 'cctv-katalog.json') + ' atau cctv-katalog.json di folder overlay; sumber online: ' + cfg.sources.length + ').\nCari: /cctv cari <kota>  |  /cctv kota <kota>  |  atau ketik /cctv <kota> dan pilih dari daftar.\nSumber online: /cctv sumber tambah <https://...json>  |  /cctv sumber hapus <no>  |  /cctv sumber segarkan' };
      }
      case 'sumber': case 'source': case 'sources': {
        const mm = rest.match(/^(\S+)\s*(.*)$/s), act = mm ? mm[1].toLowerCase() : '', arg = mm ? mm[2].trim() : '';
        if (!act || act === 'daftar' || act === 'list') return { ok: true, msg: cfg.sources.length ? 'Sumber katalog:\n' + cfg.sources.map((u, i) => (i + 1) + '. ' + core.maskUrl(u)).join('\n') : 'Belum ada sumber online. /cctv sumber tambah <https://alamat-katalog.json>' };
        if (act === 'tambah' || act === 'add') {
          const pu = core.parseCamUrl(arg), u = pu.ok ? new URL(pu.url) : null;
          if (!pu.ok || u.protocol !== 'https:' || core.isPrivateHost(u.hostname)) return { ok: false, msg: 'Sumber harus alamat https:// publik ke berkas JSON (daftar kamera: name, city, url).' };
          if (cfg.sources.includes(pu.url)) return { ok: false, msg: 'Sumber itu sudah ada.' };
          if (cfg.sources.length >= 5) return { ok: false, msg: 'Maksimal 5 sumber. Hapus dulu: /cctv sumber hapus <no>' };
          cfg.sources.push(pu.url); save();
          const errs = await refreshRemote();
          return { ok: !errs.length, msg: errs.length ? 'Sumber disimpan, tetapi gagal diambil: ' + errs.join('; ') : 'Sumber ditambahkan. Katalog sekarang ' + catAll().length + ' kamera.' };
        }
        if (act === 'hapus' || act === 'del' || act === 'rm') {
          const i = parseInt(arg, 10) - 1; if (!(i >= 0 && i < cfg.sources.length)) return { ok: false, msg: 'Nomor sumber tidak ada. /cctv sumber' };
          cfg.sources.splice(i, 1); save();
          const c = readJson(cacheFile()); rebuildRemote(c && c.data);
          return { ok: true, msg: 'Sumber dihapus. Katalog sekarang ' + catAll().length + ' kamera.' };
        }
        if (act === 'segarkan' || act === 'refresh' || act === 'update') {
          if (!cfg.sources.length) return { ok: false, msg: 'Belum ada sumber online.' };
          const errs = await refreshRemote();
          return { ok: !errs.length, msg: (errs.length ? 'Sebagian gagal: ' + errs.join('; ') + '\n' : '') + 'Katalog sekarang ' + catAll().length + ' kamera.' };
        }
        return { ok: false, msg: 'Pilihan: /cctv sumber tambah <alamat> | hapus <no> | segarkan' };
      }
      case 'portal': case 'portals': {   // /cctv portal [tambah <kota> <alamat halaman> | hapus <kota> | cek]
        const mm = rest.match(/^(\S+)\s*(.*)$/s), act = mm ? mm[1].toLowerCase() : '', arg = mm ? mm[2].trim() : '';
        if (!act || act === 'daftar' || act === 'list') return { ok: true, msg: 'Portal (' + portals().length + '):\n' + portals().map((p) => p.city + '  ' + core.maskUrl(p.url)).join('\n') + '\nTambah: /cctv portal tambah <kota> <alamat halaman>  |  /cctv portal cek' };
        if (act === 'cek' || act === 'check') return await portalCheck();
        if (act === 'tambah' || act === 'add') { const m2 = arg.match(/^(.+?)\s+(https?:\/\/\S+)$/i); if (!m2) return { ok: false, msg: 'Format: /cctv portal tambah <kota> <alamat halaman portal>' }; return await portalAdd(m2[1], m2[2]); }
        if (act === 'hapus' || act === 'del' || act === 'rm') {
          const k = core.norm(arg), i = cfg.portals.findIndex((p) => core.norm(p.city) === k);
          if (i < 0) return { ok: false, msg: 'Portal tambahan "' + arg.slice(0, 30) + '" tidak ada (portal bawaan tidak bisa dihapus). /cctv portal' };
          cfg.portals.splice(i, 1); save(); return { ok: true, msg: 'Portal ' + arg.slice(0, 30) + ' dihapus. Kamera yang sudah diambil: /cctv katalog hapus ' + arg.slice(0, 30) };
        }
        return { ok: false, msg: 'Pilihan: /cctv portal | tambah <kota> <alamat> | hapus <kota> | cek' };
      }
      case 'tutup': case 'close': case 'stop': {
        if (win && !win.isDestroyed()) { win.close(); return { ok: true, msg: 'Jendela CCTV ditutup.' }; }
        return { ok: true, msg: 'Jendela CCTV tidak sedang terbuka.' };
      }
      case 'kualitas': case 'quality': {
        const q = rest.toLowerCase();
        if (!q) return { ok: true, msg: 'Kualitas CCTV: ' + cfg.quality + '  (' + Object.entries(core.QUALITY).map(([k, v]) => k + ' = ' + v.fps + ' fps, lebar ' + v.w).join(' | ') + ')' };
        if (!core.QUALITY[q]) return { ok: false, msg: 'Pilihan: hemat, normal, tajam, mulus.' };
        cfg.quality = q; save();
        if (win && !win.isDestroyed() && cur) startStream();
        return { ok: true, msg: 'Kualitas CCTV: ' + q + '.' };
      }
      case 'ffmpeg': {
        if (!rest) return { ok: true, msg: 'ffmpeg dipakai dari: ' + ffmpegPath() + (cfg.ffmpeg ? '' : '  (otomatis). Atur: /cctv ffmpeg <jalur ffmpeg.exe>  |  /cctv ffmpeg reset') };
        if (/^(reset|auto|otomatis)$/i.test(rest)) { cfg.ffmpeg = ''; save(); return { ok: true, msg: 'ffmpeg kembali otomatis (folder overlay lalu PATH).' }; }
        let p = rest.replace(/^"(.*)"$/, '$1');
        try { if (fs.statSync(p).isDirectory()) p = path.join(p, 'ffmpeg.exe'); } catch { /* cek di bawah */ }
        let okFile = false; try { okFile = fs.statSync(p).isFile(); } catch { /* tidak ada */ }
        if (!path.isAbsolute(p) || !/^ffmpeg(\.exe)?$/i.test(path.basename(p)) || !okFile) return { ok: false, msg: 'Berkas tidak ditemukan atau bukan ffmpeg.exe (jalur lengkap, mis. C:\\tools\\ffmpeg\\bin\\ffmpeg.exe).' };
        cfg.ffmpeg = p; save();
        if (win && !win.isDestroyed() && cur) startStream();
        return { ok: true, msg: 'ffmpeg diatur: ' + p };
      }
      default: {
        const c = findLoose(sub + (rest ? ' ' + rest : '')) || findLoose(sub);
        if (c) return openCam(c);
        const q = (sub + (rest ? ' ' + rest : '')).trim(), L = await searchAuto(q, 10);   // bukan perintah / kamera tersimpan: anggap nama kota
        if (L.length === 1) return openCam(openTmp(L[0]));
        if (L.length > 1) return { ok: true, msg: 'Katalog "' + q.slice(0, 30) + '" (' + L.length + '):\n' + L.map((e, i) => (i + 1) + '. ' + lbl(e) + '   /cctv buka #' + e.id).join('\n') + '\nBuka semuanya: /cctv kota ' + q.slice(0, 30) };
        return { ok: false, msg: 'Perintah atau kamera "' + sub.slice(0, 30) + '" tidak dikenal.\n' + HELP };
      }
    }
  }
  // saran untuk menu slash di overlay: kamera tersimpan + katalog yang cocok dengan teks yang sedang diketik. Alamat tidak pernah dikirim; hanya label dan perintah.
  ipcMain.handle('cctv-suggest', async (e, q) => {
    if (fromOverlay && !fromOverlay(e)) return { ok: false, items: [] };
    try {
      await load(); maybeRefresh();
      const s = String(q == null ? '' : q).slice(0, 60).trim().toLowerCase(), items = [];
      if (s.length < 2) return { ok: true, items };
      for (const c of cfg.cams) if (c.name.toLowerCase().includes(s)) items.push({ label: c.name, sub: '', tag: 'kamera tersimpan', run: '/cctv ' + c.name });
      const L = core.searchCatalog(catAll(), s, 8);
      for (const e2 of L) items.push({ label: e2.name, sub: e2.city + (e2.area ? ', ' + e2.area : ''), tag: 'katalog', run: '/cctv buka #' + e2.id });
      if (!L.length) { const p = portalFor(s); if (p) items.push({ label: 'Ambil kamera ' + p.city, sub: 'portal resmi', tag: 'sekali klik, langsung dibuka', run: '/cctv isi ' + p.key }); }
      if (L.length > 1) items.push({ label: 'dinding ' + L.length + ' kamera', sub: s.slice(0, 24), tag: 'semua sekaligus (grid)', run: '/cctv wall ' + s });
      if (L.length > 1) items.push({ label: 'semua ' + L.length + ' kamera', sub: s.slice(0, 24), tag: 'buka sekaligus (1-9 pindah)', run: '/cctv kota ' + s });
      return { ok: true, items: items.slice(0, 10) };
    } catch { return { ok: false, items: [] }; }
  });
  ipcMain.handle('cctv', async (e, line) => {
    if (fromOverlay && !fromOverlay(e)) return { ok: false, msg: 'ditolak' };
    try { return await handle(line); } catch (err) { return { ok: false, msg: 'CCTV gagal: ' + core.maskUrl(String((err && err.message) || err)).slice(0, 160) }; }
  });

  // pintasan global Ctrl+Alt+X (main.js): tutup jendela CCTV bila sedang di depan, tampilkan bila tertutup / tertimbun, buka dinding kota terakhir bila belum ada
  async function toggleWindow() {
    await load();
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) { win.restore(); win.focus(); return; }
      if (!win.isFocused()) { win.show(); win.focus(); return; }
      win.close(); return;
    }
    const lc = cfg.lastCity;
    if (lc && (/^semua$/i.test(lc) || catAll().some((e) => e.cityN === core.norm(lc)))) { await openCityWall(lc); return; }
    if (cur || cfg.last) { await handle(''); return; }
    ensureWindow();
  }
  return { toggle: toggleWindow };
};
