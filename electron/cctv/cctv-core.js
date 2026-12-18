// by: KangJiho
// CCTV Iris: bagian murni (tanpa Electron) supaya bisa diuji sendiri: validasi nama / URL, penyamaran sandi di URL, argumen ffmpeg,
// pemecah aliran MJPEG jadi bingkai JPEG, dan penerjemah pesan galat ffmpeg ke bahasa yang mudah dipahami.
'use strict';
const crypto = require('crypto');

const SCHEMES = new Set(['rtsp:', 'rtsps:', 'http:', 'https:']);
const NAME_RE = /^[\p{L}\p{N}_.\-]{1,24}$/u;
const MAX_CAMS = 8;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
// tanda alamat stream katalog yang kedaluwarsa (token berganti / dihapus): dipakai untuk mengambil ulang dari portal asalnya
const STALE = /\b(?:403|404|410)\b|Invalid data|End of file|Server returned 4/i;

// kualitas: fps = bingkai per detik, w = lebar maksimum (px), q = kualitas JPEG ffmpeg (2 terbaik .. 31 terburuk)
const QUALITY = {
  hemat: { fps: 6, w: 480, q: 9 },
  normal: { fps: 12, w: 960, q: 5 },
  tajam: { fps: 15, w: 1280, q: 4 },
  mulus: { fps: 25, w: 960, q: 6 },
};

// 401 sebagai bilangan utuh: potongan token / ID di dalam alamat (mis. .../a4012b/...) tidak boleh dianggap login ditolak
const isAuthError = (t) => /\b401\b|Unauthorized/i.test(String(t || ''));

function validName(n) { return typeof n === 'string' && NAME_RE.test(n); }

function parseCamUrl(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return { ok: false, error: 'alamat kosong' };
  if (s.length > 500) return { ok: false, error: 'alamat terlalu panjang' };
  if (/[\s\x00-\x1f\x7f"'`^|<>]/.test(s)) return { ok: false, error: 'alamat tidak boleh berisi spasi atau tanda kutip (sandi dengan karakter khusus ditulis dengan kode %, mis. @ jadi %40)' };
  let u;
  try { u = new URL(s); } catch { return { ok: false, error: 'alamat tidak valid. Contoh: rtsp://user:sandi@192.168.1.20:554/stream2' }; }
  if (!SCHEMES.has(u.protocol)) return { ok: false, error: 'hanya rtsp://, rtsps://, http://, https:// yang diterima' };
  if (!u.hostname) return { ok: false, error: 'alamat tidak punya nama host / IP' };
  return { ok: true, url: s };
}

// "rtsp://admin:rahasia@10.0.0.5/x" -> "rtsp://admin:***@10.0.0.5/x"; juga "?password=..." / "&pwd=..." / "&access_token=..." di query
function maskUrl(s) {
  return String(s == null ? '' : s)
    .replace(/(\/\/)([^\/@\s:]+):([^\/\s]*)@/g, '$1$2:***@')   // serakah sampai @ terakhir: sandi yang berisi @ ikut tersamar
    .replace(/([?&;][\w.\-]*?(?:pass(?:word)?|pwd|pw|token|key|secret|sig(?:nature)?|auth)=)[^&\s]*/gi, '$1***');   // juga access_token, apikey, X-Amz-Signature, sig, auth (hasil cek-cctv-hasil.txt dikirim ke orang lain)
}

// slow = true: baca info stream lebih lama (dipakai setelah dua kali gagal, untuk kamera yang keyframe-nya jarang)
function buildArgs(url, quality, slow, ref) {
  const q = (quality && typeof quality === 'object') ? quality : (QUALITY[quality] || QUALITY.normal);   // objek {fps, w, q} dipakai dinding kamera
  const rtsp = /^rtsps?:/i.test(url);
  const a = ['-hide_banner', '-loglevel', 'error', '-nostdin',
    // daftar putih protokol: alamat (atau playlist di dalamnya) tidak boleh menyuruh ffmpeg membaca berkas lokal
    '-protocol_whitelist', rtsp ? 'rtsp,rtsps,rtp,udp,tcp,tls,crypto' : 'http,https,tcp,tls,crypto',
    '-fflags', 'nobuffer', '-flags', 'low_delay', '-probesize', slow ? '1000000' : '300000', '-analyzeduration', slow ? '2000000' : '300000'];
  if (rtsp) a.push('-rtsp_transport', 'tcp');
  else {   // portal publik sering menolak ffmpeg polos: sama-kan dengan browser (User-Agent, Referer, Origin), sambung ulang sendiri bila putus
    a.push('-user_agent', UA, '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '4', '-rw_timeout', '15000000');
    if (/\.m3u8(?:$|[?#])/i.test(url)) a.push('-allowed_extensions', 'ALL', '-live_start_index', '-3', '-re');   // -re = putar sesuai kecepatan asli (tanpa ini satu segmen habis sekejap lalu gambar diam); -3 = cadangan 2 segmen. Segmen HLS bernama .jpg / .css / tanpa ekstensi lazim di portal pemda
    // URL berisi sandi / token tetap diverifikasi, supaya kredensial tidak bisa disadap lewat perantara
    const rahasia = /\/\/[^\/]*@|[?&;](?:pass(?:word)?|pwd|pw|token|key)=/i.test(url);
    if (slow && !rahasia && /^https:/i.test(url)) a.push('-tls_verify', '0');   // percobaan ke-3: sertifikat pemda kedaluwarsa tidak menghalangi (hanya siaran publik)
    if (ref) { a.push('-referer', ref); try { a.push('-headers', 'Origin: ' + new URL(ref).origin + '\r\n'); } catch { /* abaikan */ } }
  }
  a.push('-i', url, '-an', '-sn', '-dn',
    '-vf', 'fps=' + q.fps + ',scale=min(' + q.w + '\\,iw):-2:flags=fast_bilinear',
    '-pix_fmt', 'yuvj420p', '-q:v', String(q.q), '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1');
  return a;
}

// Aliran image2pipe = JPEG berurutan. Di dalam data JPEG, 0xFF selalu diikuti 0x00 (byte stuffing), jadi FF D9 pertama setelah FF D8 pasti akhir bingkai.
function makeSplitter(onFrame, maxBuf) {
  const SOI = Buffer.from([0xff, 0xd8, 0xff]), EOI = Buffer.from([0xff, 0xd9]);
  const cap = maxBuf || 8 * 1024 * 1024;
  let buf = Buffer.alloc(0);
  return function push(chunk) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    for (;;) {
      const s = buf.indexOf(SOI);
      if (s < 0) { buf = buf.length > 2 ? buf.subarray(buf.length - 2) : buf; return; }
      if (s > 0) buf = buf.subarray(s);
      const e = buf.indexOf(EOI, 2);
      if (e < 0) { if (buf.length > cap) buf = Buffer.alloc(0); return; }
      onFrame(buf.subarray(0, e + 2));
      buf = buf.subarray(e + 2);
    }
  };
}

function explainError(text) {
  const t = maskUrl(String(text || ''));
  if (isAuthError(t)) return 'login ditolak (user atau sandi salah)';
  if (/\b403\b|Forbidden/i.test(t)) return 'akses ditolak (403): alamat stream kedaluwarsa atau portal membatasi akses';
  if (/\b(?:404|410)\b|Not Found/i.test(t)) return 'alamat stream sudah tidak ada (404): kedaluwarsa atau kamera dipindah';
  if (/\b400\b|Bad Request/i.test(t)) return 'permintaan ditolak server (400): alamat atau cara sambungnya tidak diterima';
  if (/certificate|SSL|handshake/i.test(t)) return 'sertifikat HTTPS portal bermasalah (percobaan ke-3 mengabaikannya)';
  if (/Invalid data found/i.test(t)) return 'isinya bukan video (alamat kedaluwarsa atau halaman login)';
  if (/Server returned 5\d\d/i.test(t)) return 'server portal sedang error (5xx)';
  if (/Connection refused|10061/i.test(t)) return 'koneksi ditolak: cek IP, port, dan apakah RTSP aktif di kamera';
  if (/timed out|Timeout|No route to host|unreachable|10060|10051|10065/i.test(t)) return 'kamera tidak terjangkau (timeout): cek IP dan jaringan / Wi-Fi';
  if (/Name or service not known|getaddrinfo|resolve|No such host|11001/i.test(t)) return 'nama host tidak ditemukan';
  if (/not on whitelist/i.test(t)) return 'protokol alamat tidak diizinkan';
  if (/Could not find codec parameters|unspecified (size|pixel format)/i.test(t)) return 'kamera belum sempat mengirim info stream (mencoba lebih sabar)';
  const first = t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).pop() || '';
  return first.slice(0, 140);
}

// ---------- katalog kamera per kota ----------
// Entri katalog: {name, city, area?, province?, url, tags?}. Sumber: cctv-katalog.json (folder overlay / userData) dan daftar sumber https (/cctv sumber).
const MAX_CATALOG = 5000;
const ALIAS = { solo: 'surakarta', jogja: 'yogyakarta', jogjakarta: 'yogyakarta', yogya: 'yogyakarta', jkt: 'jakarta', sby: 'surabaya', bdg: 'bandung', smg: 'semarang', mlg: 'malang', mdn: 'medan' };
const QSTOP = new Set(['kota', 'kab', 'kabupaten', 'cctv', 'kamera', 'cari', 'di']);
const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map((w) => ALIAS[w] || w).join(' ');

function isPrivateHost(h) {
  h = String(h || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.lan') || (!h.includes('.') && !h.includes(':'))) return true;
  if (h.includes(':')) {
    // IPv4 yang dibungkus IPv6 (::ffff:127.0.0.1, atau bentuk heksa ::ffff:7f00:1 hasil normalisasi URL): periksa sebagai IPv4-nya
    const mapped = h.match(/^(?:0*:){2,5}ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);
    if (mapped) {
      if (mapped[1]) return isPrivateHost(mapped[1]);
      const hi = parseInt(mapped[2], 16), lo = parseInt(mapped[3], 16);
      return isPrivateHost([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'));
    }
    return h === '::' || h === '::1' || /^(fc|fd|fe[89ab])/.test(h);
  }
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const a = +m[1], b = +m[2], c = +m[3];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || (a === 192 && b === 0 && c === 0) || (a === 198 && (b === 18 || b === 19)) || (a === 100 && b >= 64 && b <= 127);
  }
  return false;
}

// opt.remote = sumber dari internet: hanya http(s), tanpa sandi di alamat, dan tidak boleh menunjuk ke jaringan lokal (host katalog orang lain tidak boleh menyuruh ffmpeg mengintip LAN)
function parseCatalog(data, opt) {
  opt = opt || {};
  const arr = Array.isArray(data) ? data : (data && typeof data === 'object' ? (data.cameras || data.cams || data.items) : null);
  if (!Array.isArray(arr)) return [];
  const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const out = [], seen = new Set();
  for (const r of arr.slice(0, MAX_CATALOG)) {
    if (!r || typeof r !== 'object') continue;
    const name = str(r.name || r.nama, 60), city = str(r.city || r.kota, 40);
    if (!name || !city) continue;
    const pu = parseCamUrl(str(r.url || r.stream, 500)); if (!pu.ok) continue;
    if (opt.remote) { const u = new URL(pu.url); if (!/^https?:$/.test(u.protocol) || u.username || u.password || isPrivateHost(u.hostname)) continue; }
    const id = crypto.createHash('sha1').update(pu.url).digest('hex').slice(0, 8);
    if (seen.has(id)) continue; seen.add(id);
    const refP = r.ref ? parseCamUrl(str(r.ref, 500)) : null, ref = refP && refP.ok && /^https?:/i.test(refP.url) ? refP.url : '';
    const area = str(r.area || r.lokasi || r.jalan, 60), province = str(r.province || r.provinsi, 40);
    const tags = Array.isArray(r.tags) ? r.tags.slice(0, 8).map((x) => str(x, 20)).filter(Boolean) : [];
    const geo = geoOfObj(r, 0);
    out.push({ id, name, city, area, province, tags, ref, url: pu.url, lat: geo ? geo.lat : undefined, lng: geo ? geo.lng : undefined, nameN: norm(name), cityN: norm(city), areaN: norm(area + ' ' + province), allN: norm([name, city, area, province, tags.join(' ')].join(' ')).split(' ') });
  }
  return out;
}

const qTokens = (q) => norm(q).split(' ').filter((t) => t && !QSTOP.has(t));
const hit = (words, t) => words.some((w) => w.startsWith(t)) || (t.length >= 3 && words.some((w) => w.includes(t)));
// Semua kata kueri harus cocok. Skor: kota 5 > nama 3 > area / provinsi 2 > tag 1.
function searchCatalog(list, q, limit) {
  const toks = qTokens(q); if (!toks.length) return [];
  const sc = [];
  for (const e of list) {
    const cw = e.cityN.split(' '), nw = e.nameN.split(' '), aw = e.areaN.split(' ');
    let s = 0, ok = true;
    for (const t of toks) {
      if (hit(cw, t)) s += 5; else if (hit(nw, t)) s += 3; else if (hit(aw, t)) s += 2; else if (hit(e.allN, t)) s += 1; else { ok = false; break; }
    }
    if (ok) sc.push([s, e]);
  }
  sc.sort((a, b) => b[0] - a[0] || a[1].city.localeCompare(b[1].city) || a[1].name.localeCompare(b[1].name));
  return sc.slice(0, limit || 8).map((x) => x[1]);
}

function camName(e, taken) {
  const base = norm(e.city + ' ' + e.name).replace(/ /g, '-').slice(0, 21).replace(/-+$/, '') || 'cam';
  let n = base, i = 2;
  while (taken.has(n.toLowerCase())) n = base + '-' + (i++);
  return n;
}


// ---------- koordinat kamera (untuk peta) ----------
const numG = (v) => { if (typeof v === 'number') return v; if (typeof v === 'string' && /^\s*-?\d{1,3}(?:\.\d+)?\s*$/.test(v)) return parseFloat(v); return NaN; };
// Terima (lintang, bujur); bila tertukar (bujur Indonesia > 90) dibalik. Mengembalikan {lat, lng} atau null.
function validGeo(a, b) {
  a = Number(a); b = Number(b);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) > 90 && Math.abs(b) <= 90) { const t = a; a = b; b = t; }
  if (Math.abs(a) > 90 || Math.abs(b) > 180 || (a === 0 && b === 0)) return null;
  return { lat: +a.toFixed(6), lng: +b.toFixed(6) };
}
// Koordinat milik satu objek JSON: lat/lng, atau satu kunci gabungan ("-7.1,110.4", [lat,lng], {lat,lng}).
function geoOfObj(o, depth) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const g = (ks) => { for (const k of ks) { const v = numG(o[k]); if (Number.isFinite(v)) return v; } return NaN; };
  let r = validGeo(g(['lat', 'latitude', 'lintang', 'cctv_lat']), g(['lng', 'lon', 'long', 'longitude', 'bujur', 'cctv_lon', 'cctv_lng']));
  if (r) return r;
  for (const k of ['koordinat', 'coordinate', 'coordinates', 'latlng', 'latlong', 'position', 'posisi', 'geo', 'point', 'location']) {
    const v = o[k];
    if (typeof v === 'string') { const m = v.match(/(-?\d{1,3}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)/); if (m && (r = validGeo(m[1], m[2]))) return r; }
    else if (Array.isArray(v) && v.length >= 2) { if ((r = validGeo(numG(v[0]), numG(v[1])))) return r; }
    else if (v && typeof v === 'object' && !(depth > 0)) { if ((r = geoOfObj(v, 1))) return r; }
  }
  return null;
}
// Koordinat di teks mentah (HTML / JS) di sekitar posisi idx; hanya yang paling dekat ke alamat idx dibanding alamat stream lain (idxs terurut).
function nearGeo(t, idx, idxs) {
  const a = Math.max(0, idx - 450), w = t.slice(a, idx + 450);
  const owner = (p) => { let lo = 0, hi = idxs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (idxs[m] < p) lo = m + 1; else hi = m; } const c1 = idxs[lo - 1], c2 = idxs[lo]; return c1 === undefined ? c2 : c2 === undefined ? c1 : (p - c1 <= c2 - p ? c1 : c2); };
  const pick = (re) => { let best = null; for (const m of w.matchAll(re)) { const p = a + m.index; if (owner(p) !== idx) continue; const d = Math.abs(p - idx); if (!best || d < best.d) best = { d, v: parseFloat(m[1]), w: m[2] !== undefined ? parseFloat(m[2]) : NaN }; } return best; };
  const la = pick(/["']?\b(?:lat|latitude|lintang)["']?\s*[:=]\s*["']?(-?\d{1,3}(?:\.\d+)?)/gi), ln = pick(/["']?\b(?:lng|lon|long|longitude|bujur)["']?\s*[:=]\s*["']?(-?\d{1,3}(?:\.\d+)?)/gi);
  if (la && ln) return validGeo(la.v, ln.v);
  const pr = pick(/\[\s*(-?\d{1,2}\.\d{3,})\s*,\s*(1\d{2}\.\d{3,})\s*\]/g);   // gaya Leaflet [lintang, bujur] untuk bujur 100-199
  if (pr) return validGeo(pr.v, pr.w);
  return null;
}

// ---------- pengambil alamat stream dari halaman portal ----------
const GENERIC = new Set(['index', 'playlist', 'stream', 'live', 'master', 'chunklist', 'hls', 'video', 'play', 'manifest', 'cctv', 'm3u8']);
function deriveName(u) {
  let segs = []; try { segs = new URL(u).pathname.split('/').filter(Boolean).map((x) => decodeURIComponent(x).replace(/\.(?:m3u8|flv|stream)$/i, '')); } catch { /* abaikan */ }
  let s = ''; for (let i = segs.length - 1; i >= 0; i--) if (!GENERIC.has(segs[i].toLowerCase()) && !/^\d+$/.test(segs[i])) { s = segs[i]; break; }
  s = (s || segs[segs.length - 1] || 'kamera').replace(/[-_.]+/g, ' ').trim();
  if (/^[0-9a-f ]{16,}$/i.test(s)) s = 'Kamera ' + s.replace(/ /g, '').slice(0, 4);   // UUID / hash: pakai 4 karakter awal saja
  return s.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 60) || 'Kamera';
}
// Semua nama kandidat di sekitar posisi idx (data tertanam di JS / HTML, mis. {"name":"Simpang Lima","stream":"...m3u8"}) beserta jaraknya; yang di depan alamat lebih disukai
function nearNames(t, idx) {
  const a = Math.max(0, idx - 900), w = t.slice(a, idx + 900), out = [];
  const re = /["']?(?:name|nama|title|judul|lokasi|location|location_name|label|cctv_name|name_cctv|nama_cctv|nama_lokasi|titik|keterangan|alamat|address|description)["']?\s*[:=]\s*["']([^"'\\]{2,80})["']/gi;
  for (const m of w.matchAll(re)) {
    if (/^https?:|^[0-9a-f-]{20,}$/i.test(m[1])) continue;
    const pos = a + m.index;
    out.push({ n: m[1].trim(), d: pos < idx ? idx - pos : (pos - idx) * 1.5 });
  }
  return out;
}
// Ant Media Server (mis. Sleman): pemutar .../APP/play.html?name=ID punya HLS di .../APP/streams/ID.m3u8
function antHls(v, base) {
  if (typeof v !== 'string' || !/\/play\.html\?/i.test(v)) return '';
  try {
    const u = new URL(v.trim(), base), id = u.searchParams.get('name') || u.searchParams.get('id');
    if (!/^https?:$/.test(u.protocol) || !id || !/^[\w.\-]{1,80}$/.test(id)) return '';
    return u.origin + u.pathname.replace(/play\.html$/i, 'streams/' + id + '.m3u8');
  } catch { return ''; }
}
// Siaran atas permintaan (CCTV Surakarta): video baru menyala setelah POST /api/cctv/start-stream {id} dengan token halaman,
// dan harus diulang tiap 40 detik selama ditonton. Di katalog disimpan sebagai .../api/cctv/start-stream?irisid=<id dalam JSON>.
const isOnDemand = (u) => /^https?:\/\/[^\/?#]+\/api\/cctv\/start-stream\?irisid=/i.test(String(u || ''));
const onDemandUrl = (origin, idJson) => origin + '/api/cctv/start-stream?irisid=' + encodeURIComponent(idJson).replace(/'/g, '%27');
function makeOnDemand(fetchImpl, sleepImpl) {
  const sessions = new Map();   // halaman -> {token, cookie, at}
  const sleep = sleepImpl || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const call = (u, o) => fetchImpl(u, Object.assign({ signal: AbortSignal.timeout(20000) }, o));
  async function session(page, fresh) {
    const s = sessions.get(page);
    if (s && !fresh && Date.now() - s.at < 10 * 60 * 1000) return s;
    const r = await call(page, { headers: { 'User-Agent': UA } });
    const html = await r.text(), m = html.match(/<meta\s+name=["']csrf-token["']\s+content=["']([^"']+)["']/i);
    if (!r.ok || !m) throw new Error('halaman portal tidak memberi token (HTTP ' + r.status + ')');
    const set = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || ''];
    const n = { token: m[1], cookie: set.map((c) => c.split(';')[0]).filter(Boolean).join('; '), at: Date.now(), url: r.url || page };
    sessions.set(page, n);
    return n;
  }
  const safe = (v, base) => { try { const x = new URL(v, base); return /^https?:$/.test(x.protocol) && !isPrivateHost(x.hostname) ? x.href : ''; } catch { return ''; } };
  // wait = true: tunggu sampai playlist benar-benar ada (maks ~15 dtk). Mengembalikan alamat video.
  return async function start(url, ref, wait) {
    const target = new URL(url), api = target.origin + target.pathname, id = JSON.parse(target.searchParams.get('irisid'));
    const page = ref && new URL(ref).origin === target.origin ? ref : target.origin + '/cctv';
    let r, s;
    for (let i = 0; i < 2; i++) {
      s = await session(page, i > 0);
      r = await call(api, { method: 'POST', body: JSON.stringify({ id }), headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': s.token, Cookie: s.cookie, Referer: s.url, Origin: target.origin } });
      if (r.status !== 419 && r.status !== 401) break;   // token kedaluwarsa: ambil ulang sekali
    }
    if (!r.ok) throw new Error('portal menolak memulai siaran (HTTP ' + r.status + ')');
    const d = await r.json(), list = d.status === 'fallback' ? '' : safe(d.playlist_url || '', api), flv = d.fallback_url ? safe(d.fallback_url, api) : '';
    if (list && wait) {
      for (let i = 0; i < 10; i++) {
        try { const p = await call(list, { headers: { 'User-Agent': UA, Referer: s.url } }); if (p.ok && /#EXTM3U/.test((await p.text()).slice(0, 200))) return list; } catch { /* coba lagi */ }
        await sleep(1500);
      }
    }
    const out = wait ? (flv || list) : (list || flv);
    if (!out) throw new Error('portal tidak memberi alamat video (kamera mati)');
    return out;
  };
}
// Cari alamat .m3u8 di teks halaman / JS / JSON. JSON: nama diambil dari kunci name / nama / title / lokasi di objek yang sama. Mengembalikan [{url, name}]
function extractStreams(text, base) {
  const found = new Map();
  const geoMap = new Map(), posOf = new Map();
  const add = (u, name, geo) => { try { const h = new URL(String(u).trim(), base).href; if (!/^https?:/i.test(h)) return ''; if (!found.get(h)) found.set(h, name || ''); if (geo && !geoMap.has(h)) geoMap.set(h, geo); return h; } catch { return ''; } };
  const cand = new Map();   // alamat -> kandidat nama dari konteks teks
  const isStream = (v) => typeof v === 'string' && /\.m3u8(?:$|[?#])/i.test(v) && v.length < 600 && !/\s/.test(v);
  const NAMEKEYS = ['name', 'nama', 'title', 'judul', 'lokasi', 'location', 'label', 'cctv_name', 'nama_cctv', 'name_cctv', 'nama_lokasi', 'location_name', 'titik', 'keterangan', 'alamat', 'address', 'description'];
  let count = 0;
  const walk = (o, d, pg) => {
    if (!o || typeof o !== 'object' || d > 8 || count > 5000) return; count++;
    if (Array.isArray(o)) { for (const x of o.slice(0, 2000)) walk(x, d + 1, null); return; }
    let nm = ''; for (const k of NAMEKEYS) if (typeof o[k] === 'string' && o[k].trim() && !/^https?:/i.test(o[k])) { nm = o[k].trim().slice(0, 60); break; }
    const gg = geoOfObj(o, 0) || pg;   // koordinat objek kamera ini (atau objek induk langsungnya); wadah berisi daftar tidak mewariskan
    for (const k of Object.keys(o)) { const v = antHls(o[k], base) || o[k]; if (isStream(v)) add(v, nm, gg); else if (v && typeof v === 'object') walk(v, d + 1, gg); }
  };
  let isJson = false;   // dokumen JSON utuh: koordinat hanya dari struktur, tidak ditebak dari teks
  try { walk(JSON.parse(text), 0, null); isJson = true; } catch { /* bukan JSON */ }
  const t = String(text).replace(/\\\//g, '/').replace(/\\u0026/g, '&').replace(/&amp;/g, '&').replace(/\\"/g, '"');
  for (const m of t.matchAll(/https?:\/\/[^\s"'<>\\)]+?\.m3u8(?:\?[^\s"'<>\\)]*)?/gi)) { const h = add(m[0], ''); if (h) { cand.set(h, nearNames(t, m.index)); if (!posOf.has(h)) posOf.set(h, m.index); } }
  for (const m of t.matchAll(/["'`]((?:\.{0,2}\/)?[^"'`\s<>]{1,300}?\.m3u8(?:\?[^"'`\s<>]*)?)["'`]/gi)) { const h = add(m[1], ''); if (h) { cand.set(h, nearNames(t, m.index)); if (!posOf.has(h)) posOf.set(h, m.index); } }
  const sortedIdx = Array.from(posOf.values()).sort((x, y) => x - y);
  if (!isJson) for (const [h, i] of posOf) if (!geoMap.has(h)) { const g = nearGeo(t, i, sortedIdx); if (g) geoMap.set(h, g); }
  // nama yang muncul di banyak kamera sekaligus hampir pasti nama kategori / wilayah, bukan nama kamera: dipakai hanya bila tidak ada pilihan lain
  const freq = new Map();
  for (const l of cand.values()) for (const n of new Set(l.map((x) => x.n))) freq.set(n, (freq.get(n) || 0) + 1);
  for (const [h, l] of cand) {
    if (found.get(h) || !l.length) continue;
    const own = l.filter((x) => (freq.get(x.n) || 0) <= 2), pick = (own.length ? own : l).sort((a, b) => a.d - b.d)[0];
    if (pick) found.set(h, pick.n);
  }
  return Array.from(found, ([url, name]) => { const g = geoMap.get(url), o = { url, name: name || deriveName(url) }; if (g) { o.lat = g.lat; o.lng = g.lng; } return o; });
}
// Berkas JS / JSON / API satu situs yang kemungkinan memuat daftar kamera (maks 8)
function pageLinks(html, base) {
  let host = ''; try { host = new URL(base).hostname; } catch { return []; }
  const out = new Set(), t = String(html).replace(/\\\//g, '/');
  const push = (u) => { try { const x = new URL(u, base); if (x.hostname === host && /^https?:$/.test(x.protocol) && x.href !== base) out.add(x.href); } catch { /* abaikan */ } };
  for (const m of t.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)) push(m[1]);
  for (const m of t.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)) { try { const x = new URL(m[1], base); if (/^https?:$/.test(x.protocol) && !isPrivateHost(x.hostname) && x.href !== base) out.add(x.href); } catch { /* abaikan */ } }   // iframe boleh lintas situs (pemutar di host lain), asal publik
  for (const m of t.matchAll(/["'`]([^"'`\s<>]{1,200}\.json(?:\?[^"'`\s<>]*)?)["'`]/gi)) push(m[1]);
  for (const m of t.matchAll(/["'`](\/?api\/[^"'`\s<>]{1,200})["'`]/gi)) push(m[1]);
  return Array.from(out).slice(0, 12);
}

// Alamat data (API / ajax / json) satu situs yang disebut di dalam JS atau HTML; dipakai sebagai putaran kedua bila putaran pertama tidak menemukan stream
function endpointHints(text, base) {
  let host = ''; try { host = new URL(base).hostname; } catch { return []; }
  const out = new Set(), t = String(text).replace(/\\\//g, '/');
  for (const m of t.matchAll(/["'`](\/?[\w\-.\/]{0,120}(?:ajax|api|json|cctv|camera|kamera|stream|list|data|get)[\w\-.\/?=&%]{0,120})["'`]/gi)) {
    const s = m[1]; if (s.length < 3 || s.startsWith('//') || /\.(?:js|css|png|jpe?g|gif|svg|ico|woff2?|ttf|map|html?|mp4|webp)(?:\?|$)/i.test(s) || !s.includes('/')) continue;
    try { const x = new URL(s, base); if (x.hostname === host && /^https?:$/.test(x.protocol)) out.add(x.href); } catch { /* abaikan */ }
    if (out.size >= 10) break;
  }
  return Array.from(out);
}

// Halaman lain satu situs yang kemungkinan memuat daftar kamera (menu / tautan bertuliskan cctv, kamera, live, peta, ...), mis. portal yang daftarnya ada di /index.php/cctv
function pageNav(html, base) {
  let host = ''; try { host = new URL(base).hostname; } catch { return []; }
  const out = new Set(), t = String(html).replace(/\\\//g, '/');
  for (const m of t.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)) {
    try { const x = new URL(m[1], base); if (x.hostname === host && /^https?:$/.test(x.protocol) && x.href !== base && /cctv|kamera|camera|live|peta|map|lokasi|titik|monitor/i.test(x.pathname) && !/\.(?:js|css|png|jpe?g|gif|svg|ico|pdf|zip)$/i.test(x.pathname)) out.add(x.href); } catch { /* abaikan */ }
  }
  return Array.from(out).slice(0, 6);
}
module.exports = { UA, isOnDemand, onDemandUrl, makeOnDemand, antHls, validGeo, geoOfObj, nearGeo, STALE, isAuthError, pageNav, endpointHints, nearNames, deriveName, extractStreams, pageLinks, SCHEMES, NAME_RE, MAX_CAMS, QUALITY, validName, parseCamUrl, maskUrl, buildArgs, makeSplitter, explainError, norm, isPrivateHost, parseCatalog, searchCatalog, qTokens, camName };
