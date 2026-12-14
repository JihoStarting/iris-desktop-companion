// Diagnosis CCTV Iris. Taruh di folder overlay (sebelah cctv-core.js), lalu:  node cek-cctv.js [kota]
// Hasilnya ditulis ke cek-cctv-hasil.txt. Hanya membuka portal publik bawaan; tidak membaca cctv.json.
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const core = require('./cctv-core.js');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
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
  const local = path.join(__dirname, 'ffmpeg.exe');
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
  const want = (process.argv[2] || '').toLowerCase();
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
  fs.writeFileSync(path.join(__dirname, 'cek-cctv-hasil.txt'), out.join('\n'), 'utf8');
  console.log('\nSelesai. Kirim cek-cctv-hasil.txt.');
  process.exit(0);
})();
