// Unduh berkas deteksi kendaraan CCTV Iris ke folder models/.  Pakai:  node siapkan-deteksi.js [nano|tiny|s]
'use strict';
const fs = require('fs'), path = require('path');
const size = (process.argv[2] || 'tiny').toLowerCase();
if (!['nano', 'tiny', 's'].includes(size)) { console.error('Pilihan: nano, tiny, atau s'); process.exit(1); }
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.16.3/dist/';   // versi dikunci: nama berkas wasm berubah di versi baru
const YOLOX = 'https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/';
const FILES = [['ort.min.js', ORT, 100e3], ['ort-wasm-simd.wasm', ORT, 1e6], ['yolox_' + size + '.onnx', YOLOX, 2e6]];
const dir = path.join(__dirname, 'models');
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, base, min] of FILES) {
    const file = path.join(dir, name);
    if (fs.existsSync(file) && fs.statSync(file).size >= min) { console.log('sudah ada  ' + name); continue; }
    console.log('mengunduh  ' + name + ' ...');
    const r = await fetch(base + name, { signal: AbortSignal.timeout(600000) });
    if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
    const data = Buffer.from(await r.arrayBuffer());
    if (data.length < min) throw new Error(name + ': unduhan terlalu kecil (' + data.length + ' byte)');
    fs.writeFileSync(file + '.part', data); fs.renameSync(file + '.part', file);
    console.log('           ' + (data.length / 1048576).toFixed(1) + ' MB');
  }
  // cctv-main.js memakai model terbesar yang ada; model lain dipinggirkan supaya pilihanmu yang dipakai
  for (const n of fs.readdirSync(dir)) if (/^yolox_.*\.onnx$/i.test(n) && n !== 'yolox_' + size + '.onnx') { fs.renameSync(path.join(dir, n), path.join(dir, n + '.cadangan')); console.log('disimpan sebagai cadangan: ' + n); }
  console.log('\nSelesai. Tutup lalu buka lagi jendela CCTV, pilih satu kamera, tekan O.');
})().catch((e) => { console.error('GAGAL: ' + ((e.cause && e.cause.code) || e.message) + '\nCek internet lalu jalankan lagi.'); process.exit(1); });
