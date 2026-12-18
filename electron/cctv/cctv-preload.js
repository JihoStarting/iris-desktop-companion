// by: KangJiho
// Preload jendela CCTV Iris (sandbox): hanya jembatan sempit ke cctv-main.js. Halaman tidak punya akses lain.
const { contextBridge, ipcRenderer } = require('electron');
// Mengembalikan fungsi pelepas (sama seperti listen() di preload.js). Pemanggil lama yang mengabaikan nilai balik tetap jalan.
const on = (ch, cb) => {
  if (typeof cb !== 'function') return () => {};
  const h = (_e, p) => cb(p);
  ipcRenderer.on(ch, h);
  return () => { ipcRenderer.removeListener(ch, h); };
};
contextBridge.exposeInMainWorld('cctv', {
  onFrame: (cb) => on('cctv-frame', cb),    // Uint8Array JPEG
  onState: (cb) => on('cctv-state', cb),    // {state: 'connecting'|'live'|'error'|'fatal'|'idle', cam, msg}
  onCams: (cb) => on('cctv-cams', cb),      // {cams: [nama], labels: [label], cities: [kota], cur}
  onWin: (cb) => on('cctv-win', cb),        // {fs, top}
  onWFrame: (cb) => on('cctv-wframe', cb),  // {i, b: Uint8Array JPEG}: bingkai satu petak dinding
  onWSwap: (cb) => on('cctv-wswap', cb),    // {i, name, label, city, id, from}: petak mati diganti kamera cadangan
  onWState: (cb) => on('cctv-wstate', cb),  // {i, state, msg}
  onWall: (cb) => on('cctv-wall', cb),      // {on, page, pages, cams, labels, cities}
  onNote: (cb) => on('cctv-note', cb),      // {msg, busy, err}: kabar proses (mis. memindai portal kota)
  wall: (enable, d) => ipcRenderer.send('cctv-wall', !!enable, Number(d) || 0),   // d = geser halaman (-1 / +1)
  city: (q) => ipcRenderer.send('cctv-city', String(q || '').slice(0, 40)),
  cities: () => ipcRenderer.invoke('cctv-cities'),   // [{city, n, portal, st: 'ok'|'err'|'empty'}]
  // alamat tidak dipotong diam-diam: alamat terpotong = alamat lain. Hasil: {ok, msg}
  addPortal: (city, url) => { url = String(url || ''); return url.length > 500 ? Promise.resolve({ ok: false, msg: 'Alamat terlalu panjang (maks 500 huruf).' }) : ipcRenderer.invoke('cctv-portal-add', String(city || '').slice(0, 40), url); },
  check: () => ipcRenderer.invoke('cctv-check'),   // tes semua portal: {ok, msg}
  // peta God Eye
  onMapCmd: (cb) => on('cctv-map-cmd', cb),   // {q}: buka peta (opsional langsung ke kota q)
  mapPoints: () => ipcRenderer.invoke('cctv-map'),   // {pts:[{id,name,city,area,lat,lng,approx,tags,src}], none}
  tile: (style, z, x, y) => ipcRenderer.invoke('cctv-tile', String(style || 'dark'), z | 0, x | 0, y | 0),   // byte tile peta (Uint8Array) atau null
  mapOpen: (id) => ipcRenderer.send('cctv-map-open', String(id || '').slice(0, 40)),
  mapIdle: () => ipcRenderer.send('cctv-map-idle'),   // peta tanpa kamera terpilih: hentikan ffmpeg
  mapWall: (ids) => ipcRenderer.send('cctv-map-wall', Array.isArray(ids) ? ids.slice(0, 12).map((x) => String(x).slice(0, 40)) : []),
  setPos: (id, lat, lng) => ipcRenderer.invoke('cctv-setpos', String(id || '').slice(0, 40), Number(lat), Number(lng)),   // {ok, msg}
  fill: (q) => ipcRenderer.invoke('cctv-fill', String(q || '').slice(0, 40)),   // ambil kamera dari portal tanpa membuka dinding: {ok, msg}
  // penanda, favorit, preferensi peta
  marks: () => ipcRenderer.invoke('cctv-marks'),   // {marks:[{id,name,note,col,lat,lng}], favs:[id], prefs:{style,lite}}
  markSet: (m) => ipcRenderer.invoke('cctv-mark-set', m && typeof m === 'object' ? { id: String(m.id || '').slice(0, 12), name: String(m.name || '').slice(0, 40), note: String(m.note || '').slice(0, 200), col: String(m.col || '').slice(0, 7), lat: Number(m.lat), lng: Number(m.lng) } : null),   // {ok, msg}
  markDel: (id) => ipcRenderer.invoke('cctv-mark-del', String(id || '').slice(0, 12)),
  fav: (id) => ipcRenderer.invoke('cctv-fav', String(id || '').slice(0, 40)),   // daftar favorit terbaru, atau null
  pref: (k, v) => ipcRenderer.send('cctv-pref', String(k || '').slice(0, 10), typeof v === 'boolean' ? v : String(v || '').slice(0, 10)),
  ready: () => ipcRenderer.send('cctv-ready'),
  select: (n) => ipcRenderer.send('cctv-select', String(n || '')),
  reconnect: () => ipcRenderer.send('cctv-reconnect'),
  top: (v) => ipcRenderer.send('cctv-top', !!v),
  fullscreen: () => ipcRenderer.send('cctv-fs'),
  esc: () => ipcRenderer.send('cctv-esc'),
  // foto potongan kendaraan -> {ok, jenis, merek, warna} atau {ok:false, msg}. Tidak dipotong: base64 terpotong tetap lolos regex main dan jadi JPEG rusak
  kenali: (img) => { img = String(img || ''); return img.length > 400000 ? Promise.resolve({ ok: false, msg: 'foto terlalu besar' }) : ipcRenderer.invoke('cctv-kenali', img); },
  kiosk: (on) => ipcRenderer.send('cctv-kiosk', !!on),   // mode layar besar: layar penuh + cegah layar mati
  wallIds: () => ipcRenderer.invoke('cctv-wall-ids'),   // id kamera di petak dinding sekarang (untuk preset)
  clipShow: (n) => ipcRenderer.send('cctv-clip-show', String(n || '').slice(0, 120)),   // tampilkan klip di folder
  saveShot: (name, data) => ipcRenderer.invoke('cctv-shot', String(name || '').slice(0, 60), data instanceof Uint8Array ? data : null),   // foto gerakan (JPEG)
  motion: () => ipcRenderer.send('cctv-motion'),   // gerakan terdeteksi di kamera yang dibuka: pemicu rekam otomatis
  clips: () => ipcRenderer.invoke('cctv-clips'),   // [{n, t, size, cam}] klip gerakan, terbaru dulu
  clipGet: (n) => ipcRenderer.invoke('cctv-clip-get', String(n || '').slice(0, 120)),   // byte MP4 atau null
  clipDel: (n) => ipcRenderer.invoke('cctv-clip-del', String(n || '').slice(0, 120)),
  clipExt: (n) => ipcRenderer.send('cctv-clip-ext', String(n || '').slice(0, 120)),   // buka di pemutar bawaan
  openClips: () => ipcRenderer.send('cctv-clips-open'),   // buka folder klip gerakan
  clip: () => ipcRenderer.invoke('cctv-clip'),   // simpan 5 menit terakhir ke Downloads: {ok, name, sec}
  snap: () => ipcRenderer.invoke('cctv-snap'),
  det: () => ipcRenderer.invoke('cctv-det'),   // berkas deteksi kendaraan: {ok, msg, ort, wasm, model: Uint8Array, name, size}
});
