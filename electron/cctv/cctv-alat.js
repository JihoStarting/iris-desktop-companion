// Alat CCTV Iris (gabungan cek-cctv.js + siapkan-deteksi.js). Jalankan dari folder proyek.
//   node electron/cctv/cctv-alat.js cek [kota]                 diagnosis portal, hasil di storage/logs/cek-cctv-hasil.txt
//   node electron/cctv/cctv-alat.js siapkan [nano|tiny|s]      unduh berkas deteksi kendaraan ke models/
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..');   // folder proyek (modul ini ada di electron/cctv/)

function cek() {
  const core = require('./cctv-core.js');
  const UA = core.UA;
  const PORTALS = {
    Bantul: 'https://bantulkab.go.id/cctv.html', Semarang: 'https://pantausemar.semarangkota.go.id/', Surakarta: 'https://ccroom-dishub.surakarta.go.id/index.php/cctv',
    Yogyakarta: 'https://cctv.jogjakota.go.id/', DIY: 'https://cctv.jogjaprov.go.id/', Sleman: 'https://24jam.slemankab.go.id/api-list-cctv.php',
    Gunungkidul: 'https://app-smartcity.gunungkidulkab.go.id/cctv', Boyolali: 'https://cctv.boyolali.go.id/', Karanganyar: 'https://gishub.karanganyarkab.go.id/cctv/datav',
  };
  const out = [];
  const log = (s) => { s = core.maskUrl(s); out.push(s); console.log(s); };
  const get = async (url, headers, redirect) => {
    const r = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, redirect: redirect || 'follow', signal: AbortSignal.timeout(25000) });
    return { r, text: (await r.text()).slice(0, 3000000) };
  };
  const err = (e) => String((e && e.cause && (e.cause.code || e.cause.message)) || (e && e.message) || e);
  function tryFfmpeg(url, ref) {
    const local = path.join(ROOT, 'ffmpeg.exe');
    return new Promise((done) => {
      let tail = '', p;
      const end = (s) => { clearTimeout(t); try { p.kill(); } catch { /* abaikan */ } done(s); };
      const t = setTimeout(() => end('tidak ada gambar dalam 25 dtk\n' + tail), 25000);
      p = spawn(fs.existsSync(local) ? local : 'ffmpeg', core.buildArgs(url, 'hemat', false, ref), { windowsHide: true });
      p.stdout.once('data', () => end('GAMBAR MASUK'));
      p.stderr.on('data', (c) => { tail = (tail + c).slice(-600); });
      p.on('error', (e) => end('ffmpeg tidak bisa dijalankan: ' + err(e)));
      p.on('exit', (code) => end('berhenti (kode ' + code + ')\n' + tail));
    });
  }
  (async () => {
    const want = (process.argv[3] || '').toLowerCase();
    for (const [city, url] of Object.entries(PORTALS)) {
      if (want && city.toLowerCase() !== want) continue;
      log('\n===== ' + city + '  ' + url);
      try {
        const { r, text } = await get(url);
        log('portal: HTTP ' + r.status + ', ' + text.length + ' huruf, alamat akhir ' + r.url);
        const links = core.pageLinks(text, r.url);
        log('berkas tertaut: ' + (links.join(' , ') || '-'));
        let streams = core.extractStreams(text, r.url);
        for (const l of links) { try { streams = streams.concat(core.extractStreams((await get(l)).text, l)); } catch (e) { log('  gagal ' + l + ' : ' + err(e)); } }
        log('stream terbaca: ' + streams.length);
        // potongan kode yang menunjukkan cara portal membentuk alamat video (dipakai untuk memperbaiki pemindai)
        let shown = 0;
        for (const l of [r.url].concat(links)) {
          if (/jquery|bootstrap|leaflet|vue|\.min\.js/i.test(l)) continue;
          let t = text; if (l !== r.url) { try { t = (await get(l)).text; } catch { continue; } }
          let last = -1000;
          for (const m of t.matchAll(/m3u8|idcctv|bt-cctv|\/stream\/|play\.html|new Hls|loadSource/gi)) {
            if (m.index - last < 700 || shown >= 8) continue;
            last = m.index; shown++;
            log('  kode [' + l + ']: ' + t.slice(Math.max(0, m.index - 250), m.index + 450).replace(/\s+/g, ' '));
          }
        }
        if (!streams.length) { log('petunjuk data: ' + (core.endpointHints(text, r.url).join(' , ') || '-')); log('awal halaman: ' + text.replace(/\s+/g, ' ').slice(0, 600)); continue; }
        for (const s of streams.slice(0, 2)) {
          log('- ' + s.name + '  ' + s.url);
          try {
            const h = { Referer: url, Origin: new URL(url).origin };
            const first = await get(s.url, h, 'manual');
            log('  tanpa ikut pengalihan: HTTP ' + first.r.status + (first.r.headers.get('location') ? ' -> ' + first.r.headers.get('location') : '') + (first.r.headers.get('set-cookie') ? ' (memberi cookie)' : ''));
            const full = await get(s.url, h);
            log('  isi: HTTP ' + full.r.status + ' ' + (full.r.headers.get('content-type') || '') + ' | ' + full.text.replace(/\s+/g, ' ').slice(0, 300));
          } catch (e) { log('  cek gagal: ' + err(e)); }
          log('  ffmpeg: ' + await tryFfmpeg(s.url, url));
        }
      } catch (e) { log('portal gagal: ' + err(e)); }
    }
    fs.mkdirSync(path.join(ROOT, 'storage', 'logs'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'storage', 'logs', 'cek-cctv-hasil.txt'), out.join('\n'), 'utf8');
    console.log('\nSelesai. Kirim cek-cctv-hasil.txt.');
    process.exit(0);
  })();
}

function siapkan() {
  const size = (process.argv[3] || 'tiny').toLowerCase();
  if (!['nano', 'tiny', 's'].includes(size)) { console.error('Pilihan: nano, tiny, atau s'); process.exit(1); }
  const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.16.3/dist/';   // versi dikunci: nama berkas wasm berubah di versi baru
  const YOLOX = 'https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/';
  const FILES = [['ort.min.js', ORT], ['ort-wasm-simd.wasm', ORT], ['yolox_' + size + '.onnx', YOLOX]];
  const SHA256 = {   // hash rilis resmi (onnxruntime-web 1.16.3, YOLOX 0.1.1rc0)
    'ort.min.js': 'e258124c31c5e9fe29b6ce0873646785e520b8feb879b79f5c58ce98a5c96340',
    'ort-wasm-simd.wasm': '8a9ceb098c19f181c72c3beb9e00e718d3a1de139d11eb3e3589c5b557cdd78f',
    'yolox_nano.onnx': 'c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d',
    'yolox_tiny.onnx': '427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7',
    'yolox_s.onnx': 'c5c2d13e59ae883e6af3b45daea64af4833a4951c92d116ec270d9ddbe998063',
  };
  const cocok = (data, name) => crypto.createHash('sha256').update(data).digest('hex') === SHA256[name];
  const dir = path.join(ROOT, 'models');
  (async () => {
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, base] of FILES) {
      const file = path.join(dir, name);
      if (fs.existsSync(file) && cocok(fs.readFileSync(file), name)) { console.log('sudah ada  ' + name); continue; }
      console.log('mengunduh  ' + name + ' ...');
      const r = await fetch(base + name, { signal: AbortSignal.timeout(600000) });
      if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
      const data = Buffer.from(await r.arrayBuffer());
      if (!cocok(data, name)) throw new Error(name + ': SHA-256 tidak cocok (unduhan rusak atau diganti), tidak disimpan');
      fs.writeFileSync(file + '.part', data); fs.renameSync(file + '.part', file);
      console.log('           ' + (data.length / 1048576).toFixed(1) + ' MB');
    }
    // cctv-main.js memakai model terbesar yang ada; model lain dipinggirkan supaya pilihanmu yang dipakai
    for (const n of fs.readdirSync(dir)) if (/^yolox_.*\.onnx$/i.test(n) && n !== 'yolox_' + size + '.onnx') { fs.renameSync(path.join(dir, n), path.join(dir, n + '.cadangan')); console.log('disimpan sebagai cadangan: ' + n); }
    console.log('\nSelesai. Tutup lalu buka lagi jendela CCTV, pilih satu kamera, tekan O.');
  })().catch((e) => { console.error('GAGAL: ' + ((e.cause && e.cause.code) || e.message) + '\nCek internet lalu jalankan lagi.'); process.exit(1); });
}

const cmd = (process.argv[2] || '').toLowerCase();
if (cmd === 'cek') cek();
else if (cmd === 'siapkan') siapkan();
else { console.error('Pakai: node electron/cctv/cctv-alat.js cek [kota]  |  node electron/cctv/cctv-alat.js siapkan [nano|tiny|s]'); process.exit(1); }
