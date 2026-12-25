// by: KangJiho
// v134: sisi Electron untuk "Konteks & Widget HUD" (ctx.js di overlay).
// Dipasang dari main.js lewat require('./ctx-main.js')({ ipcMain, fromOverlay, getWin, spawn, PS_EXE }).
//
// Yang dikerjakan di sini:
//  1. ctx-weather  : cuaca dari Open-Meteo (tanpa kunci API). Hanya tiga host yang boleh dihubungi; yang terkirim hanya nama kota ATAU koordinat.
//                    v239: bila lokasi diisi lewat koordinat, nama tempatnya dicari lewat Nominatim (OpenStreetMap, hanya lat dan lon yang dikirim); gagal = tetap pakai angka koordinat.
//  2. ctx-probe-set: satu proses PowerShell tahan lama yang melaporkan (a) NAMA PROGRAM jendela depan (tiap 3 detik), dan (b) judul + artis + status
//                    media yang sedang diputar (Windows media session, tiap 1 detik). Dua-duanya opt-in dari overlay; dua-duanya mati = proses dimatikan.
//                    Judul jendela dan isi jendela TIDAK dibaca.
//  2b. ctx-lyrics   : lirik lagu dari LRCLIB (lrclib.net). Judul + artis dikirim ke sana, hanya saat kartu Lagu dibuka (atau selama lagu diputar bila Lirik di chip nyala) dan pengaturan Lirik nyala.
//  2c. ctx-lyrics-tr: romaji atau terjemah Indonesia untuk lirik (v249, opt-in, lewat 9Router lokal; hanya teks lirik yang dikirim).
//  3. ctx-pick-ics : pilih file kalender .ics lewat dialog, dibaca di sini (tanpa jaringan). ctx-ics membaca ulang file yang SAMA (path tidak datang dari renderer).
'use strict';
const fs = require('fs');
const path = require('path');
const { app, net, dialog } = require('electron');

const HOSTS = new Set(['api.open-meteo.com', 'geocoding-api.open-meteo.com', 'nominatim.openstreetmap.org', 'lrclib.net']);   // v239: nominatim = nama tempat dari koordinat (hanya lat, lon yang terkirim)
const clean = (s, n) => String(s == null ? '' : s).replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

module.exports = function setupCtx({ ipcMain, fromOverlay, getWin, spawn, PS_EXE }) {
  if (process.platform !== 'win32') console.warn('ctx-main: pembaca app aktif dan media hanya untuk Windows; cuaca dan kalender tetap jalan.');
  const send = (ch, payload) => { try { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send(ch, payload); } catch { /* abaikan */ } };

  // ---------- 1. cuaca ----------
  async function getJSON(u, ms) {
    const url = new URL(u);
    if (url.protocol !== 'https:' || !HOSTS.has(url.hostname)) throw new Error('host ditolak');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || 8000);
    try {
      const r = await net.fetch(url.toString(), { signal: ctl.signal, redirect: 'error', headers: { 'User-Agent': 'IRIS-Desktop-Companion/1.4 (personal overlay)', 'Accept-Language': 'id' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  // v239: koordinat -> nama tempat (kelurahan / desa, kabupaten / kota). Gagal atau tidak ada nama = null (pemanggil memakai angka koordinat).
  let revCache = { key: '', name: '' };
  async function revName(lat, lon) {
    const key = lat.toFixed(3) + ',' + lon.toFixed(3);
    if (revCache.key === key) return revCache.name || null;
    try {
      const g = await getJSON('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&addressdetails=1&accept-language=id&lat=' + lat.toFixed(5) + '&lon=' + lon.toFixed(5), 5000);
      const a = (g && g.address) || {};
      const local = a.village || a.suburb || a.town || a.city_district || a.municipality || a.hamlet || a.neighbourhood || '';
      const region = a.city || a.county || a.state_district || a.regency || a.state || '';
      const name = clean([local, region].filter((x, i, arr) => x && arr.indexOf(x) === i).join(', '), 80);
      revCache = { key, name };
      return name || null;
    } catch { return null; }   // jaringan lambat / ditolak: bukan galat, cuaca tetap tampil
  }
  let wxCache = { key: '', at: 0, data: null };
  ipcMain.handle('ctx-weather', async (e, q) => {
    if (!fromOverlay(e)) return { ok: false, error: 'ditolak' };
    try {
      q = q && typeof q === 'object' ? q : {};
      let lat = Number(q.lat), lon = Number(q.lon), place = clean(q.place, 80);
      const name = clean(q.name, 80);
      if (name) {   // cari koordinat kota
        const g = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=1&language=id&format=json&name=' + encodeURIComponent(name));
        const r0 = g && Array.isArray(g.results) && g.results[0];
        if (!r0) return { ok: false, error: 'kota "' + name + '" tidak ditemukan' };
        lat = Number(r0.latitude); lon = Number(r0.longitude);
        place = clean([r0.name, r0.admin1].filter(Boolean).join(', '), 80);
      }
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { ok: false, error: 'lokasi belum diatur' };
      if (q.rev === true && !name) { const nm = await revName(lat, lon); if (nm) place = nm; }   // v239: koordinat dari pengguna -> cari namanya
      const key = lat.toFixed(2) + ',' + lon.toFixed(2);
      if (!q.force && wxCache.key === key && Date.now() - wxCache.at < 15 * 60000 && wxCache.data) return { ok: true, place, lat, lon, data: wxCache.data, cached: true };
      const d = await getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(4) + '&longitude=' + lon.toFixed(4) +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&timezone=auto&forecast_days=5');
      const c = d.current || {}, dy = d.daily || {};
      const data = {
        t: num(c.temperature_2m), feel: num(c.apparent_temperature), hum: num(c.relative_humidity_2m), code: num(c.weather_code), wind: num(c.wind_speed_10m), day: c.is_day === 0 ? 0 : 1,
        days: (Array.isArray(dy.time) ? dy.time : []).slice(0, 5).map((x, i) => ({ d: clean(x, 10), code: num(dy.weather_code && dy.weather_code[i]), hi: num(dy.temperature_2m_max && dy.temperature_2m_max[i]), lo: num(dy.temperature_2m_min && dy.temperature_2m_min[i]), rain: num(dy.precipitation_probability_max && dy.precipitation_probability_max[i]) })),
      };
      wxCache = { key, at: Date.now(), data };
      return { ok: true, place, lat, lon, data };
    } catch (err) { return { ok: false, error: err && err.name === 'AbortError' ? 'koneksi lambat (timeout)' : 'gagal mengambil cuaca (' + clean(err && err.message, 60) + ')' }; }
  });
  const num = (x) => { x = Number(x); return Number.isFinite(x) ? Math.round(x * 10) / 10 : null; };

  // ---------- 2. pembaca app aktif + media ----------
  let probe = null, probeFlags = '', buf = '', last = { app: null, media: undefined };
  function psScript(wantApp, wantMedia) {
    const L = ['$ErrorActionPreference = "SilentlyContinue"', '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8'];
    if (wantApp) L.push(
      'Add-Type -TypeDefinition @"',
      'using System; using System.Runtime.InteropServices;',
      'public class IrisFg { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid); }',
      '"@');
    if (wantMedia) L.push(
      'try {',
      '  Add-Type -AssemblyName System.Runtime.WindowsRuntime',
      '  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq \'IAsyncOperation\x601\' })[0]',
      '  [void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]',
      '  [void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]',
      '  function Aw($op, $t) { $k = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); [void]$k.Wait(3000); $k.Result }',
      '  $mgr = Aw ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])',
      '} catch { $mgr = $null }');
    const every = wantMedia ? 3 : 1;   // lagu dibaca tiap 1 detik (tombol media terasa cepat); nama program tetap tiap 3 detik
    L.push('$i = 0', 'while ($true) {');
    if (wantApp) L.push(
      '  if ($i % ' + every + ' -eq 0) { try { $h = [IrisFg]::GetForegroundWindow(); $p = [uint32]0; [void][IrisFg]::GetWindowThreadProcessId($h, [ref]$p); if ($p -gt 0) { $n = (Get-Process -Id $p).ProcessName; if ($n) { [Console]::Out.WriteLine("A|" + $n) } } } catch {} }');
    if (wantMedia) L.push(
      '  if ($mgr) { try { $s = $mgr.GetCurrentSession(); if ($s) {',
      '      $pr = Aw ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])',
      '      $o = @{ t = [string]$pr.Title; a = [string]$pr.Artist; s = [string]$s.GetPlaybackInfo().PlaybackStatus; p = [string]$s.SourceAppUserModelId }',
      '      [Console]::Out.WriteLine("M|" + ($o | ConvertTo-Json -Compress))',
      '      try { $tl = $s.GetTimelineProperties(); $u = [int64](([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalMilliseconds); [Console]::Out.WriteLine("P|" + [int64]$tl.Position.TotalMilliseconds + "|" + [int64]$tl.EndTime.TotalMilliseconds + "|" + $u) } catch {}',
      '    } else { [Console]::Out.WriteLine("M|") } } catch {} }');
    L.push('  [Console]::Out.Flush()', '  $i++', '  Start-Sleep -Seconds ' + (wantMedia ? 1 : 3), '}');
    return L.join('\n');
  }
  function onLine(line) {
    if (line.startsWith('A|')) {
      const n = line.slice(2).trim();
      if (/^[\w .+\-]{1,60}$/.test(n) && n !== last.app) { last.app = n; send('ctx-probe', { app: n }); }
    } else if (line.startsWith('P|')) {   // posisi lagu (ms), panjang lagu (ms), umur data posisi (ms); hanya angka, dipakai untuk menyelaraskan lirik
      const q = line.slice(2).split('|').map(Number);
      if (q.length >= 3 && q.every(Number.isFinite)) send('ctx-probe', { pos: { p: Math.max(0, q[0]), d: Math.max(0, q[1]), u: Math.max(0, Math.min(q[2], 3600000)) } });
    } else if (line.startsWith('M|')) {
      const raw = line.slice(2).trim();
      let m = null;
      if (raw) { try { const o = JSON.parse(raw); if (o && (o.t || o.a)) m = { t: clean(o.t, 120), a: clean(o.a, 120), s: clean(o.s, 20), p: clean(o.p, 60) }; } catch { /* abaikan */ } }
      const j = JSON.stringify(m);
      if (j !== JSON.stringify(last.media)) { last.media = m; send('ctx-probe', { media: m, mediaSeen: true }); }
    }
  }
  function probeStop() {
    if (probe) { try { probe.kill(); } catch { /* abaikan */ } probe = null; }
    probeFlags = ''; buf = ''; last = { app: null, media: undefined };
  }
  function probeStart(wantApp, wantMedia) {
    const flags = (wantApp ? 'A' : '') + (wantMedia ? 'M' : '');
    if (flags === probeFlags && probe) return;
    probeStop();
    if (!flags || process.platform !== 'win32') return;
    const enc = Buffer.from(psScript(wantApp, wantMedia), 'utf16le').toString('base64');
    let p;
    try { p = spawn(PS_EXE, ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch { send('ctx-probe', { error: 'PowerShell tidak bisa dijalankan' }); return; }
    probe = p; probeFlags = flags; buf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (c) => {
      buf += c;
      if (buf.length > 20000) buf = buf.slice(-2000);
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1); if (ln) onLine(ln); }
    });
    p.on('error', () => { if (probe === p) { probe = null; probeFlags = ''; } });
    p.on('exit', () => { if (probe === p) { probe = null; probeFlags = ''; send('ctx-probe', { ended: true }); } });
  }
  ipcMain.on('ctx-probe-set', (e, f) => {
    if (!fromOverlay(e)) return;
    f = f && typeof f === 'object' ? f : {};
    if (f.resync === true) last.media = undefined;   // kirim ulang status lagu pada pembacaan berikutnya (menyamakan tampilan dengan kenyataan setelah tombol ditekan)
    probeStart(f.app === true, f.media === true);
  });
  app.on('will-quit', probeStop);

  // ---------- 5. lirik (LRCLIB) ----------
  // Judul + artis lagu dikirim ke lrclib.net (layanan lirik terbuka, tanpa kunci API) HANYA saat kartu Lagu sedang dibuka (atau selama lagu diputar bila Lirik di chip nyala) dan pengaturan Lirik nyala.
  // Hanya host lrclib.net yang boleh dihubungi (daftar HOSTS). Hasil disimpan di memori selama aplikasi jalan, tidak ditulis ke disk.
  const lyCache = new Map();
  const enc = encodeURIComponent;
  // v248c: judul YouTube / browser biasanya "Artis - Judul (Official Video)" atau "Grup「Judul」MV" dan artisnya nama channel; dibersihkan dan dicoba beberapa kemungkinan (lihat lyCandidates).
  const cleanTitle = (t) => clean(String(t || '')
    .replace(/\s*[\(\[（【〔][^\)\]）】〕]*(?:official|video|lyrics?|audio|\bmv\b|\bpv\b|music|visuali[sz]er|remaster|feat|\bft\b|live|\bhd\b|\bhq\b|4k|version|\bver\b|公式|歌詞|字幕|完全版)[^\)\]）】〕]*[\)\]）】〕]/gi, '')
    .replace(/\s+[|｜]\s+.*$/, '')
    .replace(/\s+-\s+(remaster(ed)?( \d{4})?|\d{4} remaster(ed)?|single version|radio edit)\s*$/i, '')
    .replace(/\s+(?:official\s+(?:music\s+)?(?:video|audio|lyric video|mv)|music video|lyric video|mv|m\/v)\s*$/i, ''), 120);
  const cleanArtist = (a) => clean(String(a || '').replace(/\s*-\s*topic\s*$/i, '').replace(/\s*(?:official\s*(?:youtube\s*)?(?:channel|ch\.?)?|vevo|公式チャンネル|公式)\s*$/i, '').split(/\s*[,;、]\s*|\s+feat\.?\s+/i)[0], 80);
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function parseLrc(txt) {
    const out = [];
    for (const raw of String(txt || '').split(/\r?\n/)) {
      const tags = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
      if (!tags.length) continue;
      const s = clean(raw.replace(/\[[^\]]*\]/g, ''), 200);
      for (const m of tags) out.push({ t: (+m[1]) * 60000 + (+m[2]) * 1000 + (m[3] ? Number((m[3] + '00').slice(0, 3)) : 0), s });
    }
    out.sort((a, b) => a.t - b.t);
    return out.slice(0, 600);
  }
  function lyCandidates(title0, artist0, web) {   // kemungkinan (judul, artis) yang dicoba berurutan; yang pertama paling mungkin
    const out = [], seen = new Set(), T = cleanTitle(title0), a0 = cleanArtist(artist0);   // judul dibersihkan dulu supaya "【MV】" atau "(Official Video)" tidak ikut terbelah
    const add = (t, a) => { t = cleanTitle(t); a = cleanArtist(a); const k = norm(t + ' ' + a); if (t && !seen.has(k)) { seen.add(k); out.push({ t, a }); } };
    let m;
    if ((m = T.match(/^(.+?)\s*[「『](.+?)[」』]/))) add(m[2], m[1]);   // Grup「Judul」
    const sp = T.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    const leftIsArtist = sp && a0 && (norm(a0).includes(norm(sp[1])) || norm(sp[1]).includes(norm(a0)));   // channel = artis di kiri judul
    if (sp && (leftIsArtist || web)) add(sp[2], sp[1]);   // dari browser: "Artis - Judul" jadi tebakan pertama, channel sering label / reupload
    add(T, artist0);                                       // apa adanya (kasus Spotify dan pemutar lain)
    if (sp && !leftIsArtist && !web) add(sp[2], sp[1]);
    if (sp) add(sp[1], sp[2]);   // kebalikan: "Judul - Artis"
    add(T, '');
    return out.slice(0, 4);
  }
  // v249b: video YouTube berisi banyak lagu (album penuh, greatest hits, playlist, nonstop) tidak punya satu berkas lirik; dikenali dari judul atau panjang video, artisnya diambil dari judul.
  const COMP_RE = /full\s*album|greatest\s*hits|best\s*(?:songs|of|hits|collection)|top\s*\d+|play\s*list|compilation|non[\s-]?stop|megamix|\bmix\b|\bcollection\b|album\s*completo|kompilasi|歌まとめ|メドレー|作業用|ベスト|ヒットソング/i;
  function compInfo(title, dur, web) {
    const T = String(title || '');
    if (!(COMP_RE.test(T) || (web && dur > 1500))) return null;
    let a = '', m;
    const seg = T.split(/\s+[-–—|｜]\s+/);
    for (const s of seg) {   // "The Best Songs Of M2M" -> M2M
      if ((m = s.match(/\b(?:songs?|hits?|music|tracks?|playlist|album)\s+(?:of|by|from)\s+(.+)$/i))) { a = m[1]; break; }
    }
    if (!a && (m = seg[0].match(/^(.+?)\s+(?:greatest|best|full|top|playlist|collection|mix|non[\s-]?stop)\b/i))) a = m[1];
    if (!a && (m = T.match(/^(?:best\s+of|the\s+best\s+of)\s+(.+?)(?:\s+[-–—|｜(\[]|$)/i))) a = m[1];
    a = cleanArtist(a.replace(/\b(?:19|20)\d{2}\b/g, '').replace(/\b(?:full|album|official|greatest|hits|best|songs?)\b/gi, ''));
    return { a };
  }
  // v248d: lyRank mengembalikan DAFTAR hasil yang lolos (terbaik dulu, maks 8) supaya pengguna bisa memilih "versi lain"; tiap hasil membawa meta {n: judul, a: artis, d: durasi rilisan (detik)}.
  // loose = pencarian manual: artis tidak disaring dan selisih panjang tidak membatasi (hanya mengurutkan).
  async function lyRank(title, artist, dur, tol, full, loose, rawQ, strict) {
    let list = null;
    if (rawQ) list = await getJSON('https://lrclib.net/api/search?q=' + enc(rawQ), 9000);
    else {
      const q1 = 'https://lrclib.net/api/search?track_name=' + enc(title) + (artist ? '&artist_name=' + enc(artist) : '');
      list = full ? await getJSON(q1, 9000) : null;
      if (!Array.isArray(list) || !list.length) list = await getJSON('https://lrclib.net/api/search?q=' + enc((artist + ' ' + title).trim()), 9000);
    }
    const nt = norm(title), na = norm(artist);
    const diff = (it) => (dur && it.duration ? Math.abs(Number(it.duration) - dur) : 0);
    const ok = (Array.isArray(list) ? list : []).filter((it) => it && (it.syncedLyrics || it.plainLyrics || it.instrumental)).filter((it) => {
      if (loose) return true;
      const ia = norm(it.artistName), artistOk = na ? (ia.includes(na) || na.includes(ia)) : norm(it.trackName) === nt;   // tanpa artis: judul harus sama persis
      return artistOk || (!strict && norm(it.trackName) === nt && diff(it) <= 4);   // artis tidak cocok -> hanya diterima bila judul sama persis dan panjangnya hampir sama
    }).filter((it) => loose || !dur || diff(it) <= tol);
    const seen = new Set(), out = [];
    const sc = (it) => (it.syncedLyrics ? 30 : 0) - Math.min(diff(it), 60) * 2 + (nt && norm(it.trackName) === nt ? 10 : 0) - (it.instrumental ? 5 : 0);
    for (const it of ok.slice().sort((x, y) => sc(y) - sc(x))) {
      const dk = norm(it.artistName + ' ' + it.trackName) + '|' + Math.round(Number(it.duration) || 0);
      if (seen.has(dk)) continue; seen.add(dk);
      const meta = { n: clean(it.trackName, 80), a: clean(it.artistName, 80), d: Math.round(Number(it.duration) || 0) };
      if (it.instrumental && !it.syncedLyrics && !it.plainLyrics) { out.push({ ok: true, found: true, instrumental: true, lines: [], synced: false, src: 'LRCLIB', meta }); continue; }
      const sy = it.syncedLyrics ? parseLrc(it.syncedLyrics) : [];
      if (sy.length >= 3) { out.push({ ok: true, found: true, synced: true, lines: sy, src: 'LRCLIB', meta }); continue; }
      const pl = String(it.plainLyrics || '').split(/\r?\n/).slice(0, 400).map((x) => ({ t: -1, s: clean(x, 200) }));
      if (pl.some((x) => x.s)) out.push({ ok: true, found: true, synced: false, lines: pl, src: 'LRCLIB', meta });
      if (out.length >= 8) break;
    }
    return out;
  }
  // ---------- 2c. lirik romaji / terjemah (v249) ----------
  // Opt-in dari overlay (/lagu lirik romaji|indo). Teks lirik (BUKAN judul / artis) dikirim ke 9Router yang berjalan di komputer ini
  // (NINEROUTER_URL, bawaan http://127.0.0.1:20128; hanya loopback kecuali IRIS_INTENT_ALLOW_REMOTE=1) dan dari sana ke penyedia model yang kamu pilih.
  // Model: IRIS_LYRIC_MODEL, cadangan IRIS_INTENT_MODEL / NINEROUTER_MODEL. Hasil disimpan di memori saja (maks 30 lagu), tidak ke disk.
  const trCache = new Map();
  const trParse = (txt, n) => {
    let t = String(txt || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
    const a = t.indexOf('['), b = t.lastIndexOf(']');
    if (a < 0 || b <= a) throw new Error('balasan model bukan daftar');
    const arr = JSON.parse(t.slice(a, b + 1));
    if (!Array.isArray(arr)) throw new Error('balasan model bukan daftar');
    const out = arr.slice(0, n).map((x) => clean(x, 240));
    while (out.length < n) out.push('');
    return out;
  };
  ipcMain.handle('ctx-lyrics-tr', async (e, q) => {
    if (!fromOverlay(e)) return { ok: false, error: 'ditolak' };
    try {
      q = q && typeof q === 'object' ? q : {};
      const mode = q.mode === 'indo' ? 'indo' : 'romaji';
      const src = (Array.isArray(q.lines) ? q.lines : []).slice(0, 200).map((x) => clean(x, 200));
      if (!src.some(Boolean)) return { ok: true, lines: src };
      const ck = mode + '|' + src.join('\n');
      if (trCache.has(ck)) return { ok: true, lines: trCache.get(ck), cached: true };
      const model = process.env.IRIS_LYRIC_MODEL || process.env.IRIS_INTENT_MODEL || process.env.NINEROUTER_MODEL || '';
      if (!model) return { ok: false, error: 'model belum diatur (isi IRIS_LYRIC_MODEL di .env)' };
      const base = String(process.env.NINEROUTER_URL || 'http://127.0.0.1:20128').replace(/\/+$/, '').replace(/\/v1$/, '');
      const url = new URL(base + '/v1/chat/completions');
      if (!/^(127\.0\.0\.1|localhost|\[::1\])$/.test(url.hostname) && process.env.IRIS_INTENT_ALLOW_REMOTE !== '1') return { ok: false, error: '9Router bukan alamat lokal' };
      const sys = 'You process song lyrics line by line. The user sends a JSON array of N strings. Reply with ONLY a JSON array of exactly N strings, same order, one output per input line, no commentary and no code fences. An empty input line gives an empty string. ' +
        (mode === 'romaji' ? 'Write each line in Hepburn romaji (lowercase, words separated by spaces), reading kanji by context. Keep text that is not Japanese unchanged.'
          : 'Translate each line into natural, concise Indonesian that keeps the poetic meaning. Keep proper names.');
      const call = async (chunk) => {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 60000);
        try {
          const headers = { 'Content-Type': 'application/json' };
          if (process.env.NINEROUTER_API_KEY) headers.Authorization = 'Bearer ' + process.env.NINEROUTER_API_KEY;
          const r = await net.fetch(url.toString(), { method: 'POST', signal: ctl.signal, headers, body: JSON.stringify({ model, temperature: 0.2, max_tokens: 4000, messages: [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(chunk) }] }) });
          if (!r.ok) throw new Error('9Router HTTP ' + r.status);
          const d = await r.json();
          return trParse(d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content, chunk.length);
        } finally { clearTimeout(tm); }
      };
      const chunks = []; for (let i = 0; i < src.length; i += 30) chunks.push(src.slice(i, i + 30));
      const res = [];
      for (let i = 0; i < chunks.length; i += 3) res.push(...await Promise.all(chunks.slice(i, i + 3).map(call)));   // maks 3 permintaan sekaligus
      const lines = [].concat(...res).slice(0, src.length);
      if (trCache.size >= 30) trCache.delete(trCache.keys().next().value);
      trCache.set(ck, lines);
      return { ok: true, lines };
    } catch (err) { return { ok: false, error: clean(err && err.name === 'AbortError' ? 'waktu habis' : (err && err.message) || 'gagal', 80) }; }
  });

  ipcMain.handle('ctx-lyrics', async (e, q) => {
    if (!fromOverlay(e)) return { ok: false, error: 'ditolak' };
    try {
      q = q && typeof q === 'object' ? q : {};
      const dur = Number(q.d) > 0 ? Math.round(Number(q.d) / 1000) : 0, web = q.b === 1 || q.b === true;   // web = diputar di browser (YouTube dll.): panjang video sering beda dari rilisan (intro / outro)
      const manual = clean(q.s, 120), k = Math.max(0, Math.min(7, Number(q.k) | 0));
      const key = manual ? 'm|' + norm(manual) + '|' + dur : norm(String(q.t || '') + ' ' + String(q.a || '')) + '|' + dur + '|' + (web ? 1 : 0);
      let ranked = q.f ? null : lyCache.get(key);   // q.f = paksa cari ulang (tombol "Coba lagi")
      if (!ranked) {
        ranked = [];
        if (manual) {   // pencarian manual "Artis - Judul" atau teks bebas
          ranked = await lyRank('', '', dur, 1e9, false, true, manual.replace(/\s+[-–—]\s+/g, ' '));
          const parts = manual.split(/\s+[-–—]\s+/);
          if (!ranked.length && parts.length === 2) ranked = await lyRank(parts[1], parts[0], dur, 1e9, true, true);
        } else {
          const strict = !web && !!cleanArtist(q.a);   // pemutar musik (Spotify dll.): nama artis bisa dipercaya, jangan ambil lagu artis lain yang judulnya sama
          const cands = lyCandidates(q.t, q.a, web).filter((c) => !strict || c.a);
          if (!cands.length) return { ok: true, found: false };
          for (let i = 0; i < cands.length && !ranked.length; i++) ranked = await lyRank(cands[i].t, cands[i].a, dur, web ? 45 : 25, i === 0, false, undefined, strict);
        }
        if (lyCache.size >= 40) lyCache.delete(lyCache.keys().next().value);
        lyCache.set(key, ranked);
      }
      if (!ranked.length) { const cp = manual ? null : compInfo(q.t, dur, web); return cp ? { ok: true, found: false, comp: cp } : { ok: true, found: false }; }
      const i = k % ranked.length;
      return Object.assign({}, ranked[i], { alt: { i, n: ranked.length } });
    } catch (err) { return { ok: false, error: err && err.name === 'AbortError' ? 'koneksi lambat' : clean(err && err.message, 60) || 'jaringan' }; }
  });

  // ---------- 3. kalender .ics ----------
  const cfgFile = () => path.join(app.getPath('userData'), 'ctx-ics.json');
  let icsPath = '';
  try { const o = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); if (o && typeof o.path === 'string') icsPath = o.path; } catch { /* belum ada */ }
  const unfold = (t) => t.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  function icsDate(val, params) {
    // 20261208T140000Z (UTC) | 20261208T140000 (lokal / TZID, diperlakukan sebagai waktu lokal komputer) | 20261208 (seharian)
    const m = String(val).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
    if (!m) return null;
    const allDay = m[4] === undefined;
    const at = m[7] ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    return { at, allDay: allDay || /VALUE=DATE(?!-)/.test(params || '') };
  }
  const unesc = (s) => String(s).replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
  const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const parseByDay = (s) => { const m = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/.exec(s.trim()); return m ? { n: m[1] ? parseInt(m[1], 10) : 0, wd: DAYS.indexOf(m[2]) } : null; };
  function parseICS(text, now) {
    const lines = unfold(text), evs = [], out = [];
    const lo = now - 86400000, hi = now + 30 * 86400000, loD = new Date(lo);
    let ev = null, alarm = false;
    for (const ln of lines) {
      if (ln === 'BEGIN:VEVENT') { ev = {}; alarm = false; continue; }
      if (ln === 'END:VEVENT') { if (ev) evs.push(ev); ev = null; continue; }
      if (ln === 'BEGIN:VALARM') { alarm = true; continue; }   // SUMMARY di dalam VALARM bukan judul acara
      if (ln === 'END:VALARM') { alarm = false; continue; }
      if (alarm || !ev) continue;
      const i = ln.indexOf(':'); if (i < 0) continue;
      const head = ln.slice(0, i), val = ln.slice(i + 1), name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
      if (name === 'SUMMARY') ev.title = val;
      else if (name === 'DTSTART') ev.start = icsDate(val, params);
      else if (name === 'DTEND') ev.end = icsDate(val, params);
      else if (name === 'RRULE') ev.rrule = val;
      else if (name === 'UID') ev.uid = val.trim();
      else if (name === 'RECURRENCE-ID') ev.recId = icsDate(val.trim(), params);
      else if (name === 'EXDATE') { ev.ex = ev.ex || new Set(); for (const v of val.split(',')) { const x = icsDate(v.trim(), params); if (x) ev.ex.add(x.at); } }
      else if (name === 'STATUS' && /CANCELLED/i.test(val)) ev.cancel = true;
    }
    // RECURRENCE-ID: satu kemunculan diubah (atau dibatalkan) -> kemunculan asli di acara induk dibuang; versi ubahan tampil sebagai acara sendiri.
    const moved = new Map();
    for (const e of evs) if (e.uid && e.recId) { if (!moved.has(e.uid)) moved.set(e.uid, new Set()); moved.get(e.uid).add(e.recId.at); }

    for (const e of evs) {
      if (!e.start || e.cancel) continue;
      const skip = new Set([...(e.ex || []), ...((!e.recId && e.uid && moved.get(e.uid)) || [])]);
      const title = clean(unesc(e.title || '(tanpa judul)'), 80), dur = e.end && e.end.at > e.start.at ? e.end.at - e.start.at : 0;
      const emit = (at) => { if (at >= lo && at <= hi && !skip.has(at) && out.length < 400) out.push({ at, end: dur ? at + dur : 0, title, allDay: !!e.start.allDay }); };
      const r = e.rrule ? Object.fromEntries(e.rrule.split(';').map((kv) => kv.split('='))) : null;
      const f = r && r.FREQ;
      if (!/^(DAILY|WEEKLY|MONTHLY|YEARLY)$/.test(f || '')) { emit(e.start.at); continue; }

      const iv = Math.max(1, parseInt(r.INTERVAL, 10) || 1), cnt = parseInt(r.COUNT, 10) || 0;
      const until = r.UNTIL ? ((icsDate(r.UNTIL, '') || {}).at + (/^\d{8}$/.test(r.UNTIL) ? 86399999 : 0) || 0) : 0;   // UNTIL tanpa jam = sampai akhir hari itu
      const b = new Date(e.start.at), H = b.getHours(), Mi = b.getMinutes(), S = b.getSeconds(), sy = b.getFullYear(), sm = b.getMonth(), sd = b.getDate();
      const byday = r.BYDAY ? r.BYDAY.split(',').map(parseByDay).filter(Boolean) : null;
      const bymd = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number).filter((x) => x && Math.abs(x) <= 31) : null;
      const bymon = r.BYMONTH ? r.BYMONTH.split(',').map((x) => Number(x) - 1).filter((x) => x >= 0 && x < 12).sort((p, q) => p - q) : null;
      // Hari-hari yang cocok di satu bulan (urut naik). Tanggal yang tidak ada di bulan itu (31 Feb, 29 Feb non-kabisat) dilewati.
      const daysOf = (y, m) => {
        const dim = new Date(y, m + 1, 0).getDate();
        const md = bymd && new Set(bymd.map((v) => (v > 0 ? v : dim + v + 1)));
        let ds = [];
        if (byday) {
          for (const bd of byday) {
            const all = []; for (let d = 1; d <= dim; d++) if (new Date(y, m, d).getDay() === bd.wd) all.push(d);
            if (!bd.n) ds.push(...all); else { const d = bd.n > 0 ? all[bd.n - 1] : all[all.length + bd.n]; if (d) ds.push(d); }
          }
          if (md) ds = ds.filter((d) => md.has(d));
        } else if (md) ds = [...md].filter((d) => d >= 1 && d <= dim);
        else if (sd <= dim) ds = [sd];
        return [...new Set(ds)].sort((p, q) => p - q);
      };
      let n = 0;
      const take = (x) => {   // false = berhenti
        if (x < e.start.at) return true;
        n++;
        if (cnt && n > cnt) return false;
        if (until && x > until) return false;
        if (x > hi) return false;
        emit(x); return true;
      };
      // Lompat ke dekat jendela waktu; dengan COUNT harus dihitung dari awal.
      const dayStep = (f === 'DAILY' ? 1 : 7) * iv * 86400000;
      let k0 = 0;
      if (!cnt) {
        if (f === 'DAILY' || f === 'WEEKLY') k0 = Math.floor((lo - e.start.at) / dayStep) - 1;
        else if (f === 'MONTHLY') k0 = Math.floor(((loD.getFullYear() * 12 + loD.getMonth()) - (sy * 12 + sm)) / iv) - 1;
        else k0 = Math.floor((loD.getFullYear() - sy) / iv) - 1;
        k0 = Math.max(0, k0);
      }
      const lim = k0 + (cnt ? 5000 : 800);
      for (let k = k0; k < lim; k++) {
        if (f === 'DAILY') {
          if (!take(new Date(sy, sm, sd + k * iv, H, Mi, S).getTime())) break;
        } else if (f === 'WEEKLY') {   // minggu ke-k; tiap hari BYDAY (atau hari awal) di minggu itu
          const wk0 = new Date(sy, sm, sd - b.getDay() + k * 7 * iv, H, Mi, S);
          const wds = [...new Set(byday ? byday.map((x) => x.wd) : [b.getDay()])].sort((p, q) => p - q);
          let stop = false;
          for (const wd of wds) if (!take(new Date(wk0.getFullYear(), wk0.getMonth(), wk0.getDate() + wd, H, Mi, S).getTime())) { stop = true; break; }
          if (stop || wk0.getTime() > hi) break;
        } else {
          const months = f === 'MONTHLY' ? [new Date(sy, sm + k * iv, 1)] : (bymon || [sm]).map((m) => new Date(sy + k * iv, m, 1));
          let stop = false;
          for (const first of months) {
            for (const d of daysOf(first.getFullYear(), first.getMonth())) if (!take(new Date(first.getFullYear(), first.getMonth(), d, H, Mi, S).getTime())) { stop = true; break; }
            if (stop) break;
          }
          if (stop || months[0].getTime() > hi) break;
        }
      }
    }
    return out.sort((a, b) => a.at - b.at);
  }
  function readICS() {
    if (!icsPath) return { ok: true, events: [], path: '' };
    try {
      const st = fs.statSync(icsPath);
      if (!st.isFile() || st.size > 3 * 1024 * 1024) return { ok: false, error: 'file .ics terlalu besar atau bukan file' };
      return { ok: true, events: parseICS(fs.readFileSync(icsPath, 'utf8'), Date.now()), path: path.basename(icsPath) };
    } catch { return { ok: false, error: 'file .ics tidak bisa dibaca (dipindah atau dihapus?)' }; }
  }
  // ---------- 4. v215: Penyimpanan dan jaringan (kartu 'sys') ----------
  // Hanya angka: sisa / total ruang tiap drive (fs.statfs) dan waktu sambung TCP ke dua alamat TETAP (server Iris di komputer ini dan 1.1.1.1:443). Tidak membaca isi drive, tidak mengirim data apa pun.
  // Huruf drive dari renderer hanya diterima bila A-Z; bawaan = C dan drive tempat aplikasi berada. Tiap pembacaan dibatasi 1,5 dtk supaya drive jaringan yang putus tidak menggantung.
  const tcpMs = (host, port) => new Promise((res) => {
    const t0 = Date.now(); let done = false, sock = null;
    const fin = (v) => { if (done) return; done = true; try { if (sock) sock.destroy(); } catch { /* abaikan */ } res(v); };
    try { sock = require('net').connect({ host, port }); sock.setTimeout(1500); sock.on('connect', () => fin(Date.now() - t0)); sock.on('timeout', () => fin(null)); sock.on('error', () => fin(null)); } catch { fin(null); }
  });
  const withTimeout = (p, ms) => Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);
  // v242: server ping dipilih dari daftar tetap (kunci dari renderer, bukan alamat bebas)
  const SYS_TGT = { cf: '1.1.1.1', google: '8.8.8.8', quad9: '9.9.9.9' };
  ipcMain.handle('ctx-sys', async (e, q) => {
    if (!fromOverlay(e)) return { ok: false, error: 'ditolak' };
    try {
      let L = (q && Array.isArray(q.drives) ? q.drives : []).map((x) => String(x).toUpperCase()).filter((x) => /^[A-Z]$/.test(x));
      if (!L.length) { L = ['C']; try { const m = String(app.getAppPath()).match(/^([A-Za-z]):/); if (m && m[1].toUpperCase() !== 'C') L.push(m[1].toUpperCase()); } catch { /* abaikan */ } }
      L = Array.from(new Set(L)).slice(0, 6);
      const disks = (await Promise.all(L.map(async (d) => {
        try { if (typeof fs.promises.statfs !== 'function') return null; const r = await withTimeout(fs.promises.statfs(d + ':\\'), 1500); if (!r) return null; return { d: d + ':', free: Number(r.bavail) * Number(r.bsize), total: Number(r.blocks) * Number(r.bsize) }; } catch { return null; }
      }))).filter(Boolean);
      const tk = q && typeof q.target === 'string' && Object.prototype.hasOwnProperty.call(SYS_TGT, q.target) ? q.target : 'cf';
      const [srv, inet] = await Promise.all([tcpMs('127.0.0.1', 8765), tcpMs(SYS_TGT[tk], 443)]);
      return { ok: true, disks, net: { server: srv, internet: inet, target: tk }, statfs: typeof fs.promises.statfs === 'function' };
    } catch (err) { return { ok: false, error: clean(err && err.message, 120) }; }
  });
  ipcMain.handle('ctx-pick-ics', async (e) => {
    if (!fromOverlay(e)) return { ok: false, error: 'ditolak' };
    try {
      const w = getWin();
      const r = await dialog.showOpenDialog(w && !w.isDestroyed() ? w : undefined, { title: 'Pilih file kalender (.ics)', properties: ['openFile'], filters: [{ name: 'Kalender', extensions: ['ics'] }] });
      if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
      icsPath = r.filePaths[0];
      try { fs.writeFileSync(cfgFile(), JSON.stringify({ path: icsPath })); } catch { /* abaikan */ }
      return readICS();
    } catch (err) { return { ok: false, error: clean(err && err.message, 80) }; }
  });
  ipcMain.handle('ctx-ics', (e, clear) => {
    if (!fromOverlay(e)) return { ok: false, error: 'ditolak' };
    if (clear === true) { icsPath = ''; try { fs.unlinkSync(cfgFile()); } catch { /* abaikan */ } return { ok: true, events: [], path: '' }; }
    return readICS();
  });
};
