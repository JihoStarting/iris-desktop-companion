// by: KangJiho
// v134: Iris Konteks & Widget HUD. Dimuat dari ujung app.js lewat import('/ctx.js').then((m) => m.init(api)).
//
// WIDGET (rel chip di sisi karakter; klik chip = kartu detail):
//   jam + cuaca (Open-Meteo) | agenda berikutnya (manual + file .ics) | tugas (to-do dengan tenggat) | lagu yang diputar (+ tombol media) | aplikasi aktif (opsional)
// INTERAKSI PINTAR (Iris sadar konteks, semuanya bisa dimatikan):
//   pengingat agenda (10 menit sebelum dan saat mulai), tenggat tugas, ringkasan pagi, peringatan hujan, baterai lemah / penuh,
//   nudge istirahat dari lamanya kamu di satu jenis aplikasi (opsional), dan "konteks perangkat" yang bisa ikut ke pertanyaan chat (opsional, bawaan mati).
//
// PRIVASI: pembaca app aktif hanya mengambil NAMA PROGRAM (mis. "chrome"), bukan judul jendela atau isinya, dan bawaan MATI.
// Pembaca lagu mengambil judul + artis dari kontrol media Windows. Cuaca hanya mengirim nama kota / koordinat ke Open-Meteo.
// Semua data (tugas, agenda, catatan waktu) hanya disimpan di localStorage 'iris.ctx'.
'use strict';

const KEY = 'iris.ctx';
const MUS_BOOL = ['scroll', 'artist', 'hideEmpty', 'hidePaused', 'player', 'remark', 'hist', 'micPause'], MUS_SPD = ['lambat', 'normal', 'cepat'];
// Kelompok pengaturan chip (S.mus = lagu, S.clk = jam & cuaca, S.nxt = agenda, S.tdo = tugas). Hanya kunci di sini yang diterima dari localStorage, tombol, dan perintah.
const CFG_KEYS = { mus: MUS_BOOL, clk: ['h12', 'date', 'wx', 'fahr'], nxt: ['hideEmpty', 'count'], tdo: ['hideEmpty', 'openN', 'overdue'] };
const MUS_PRE = {   // preset kartu lagu: kecepatan gulir dan jeda-saat-mic tidak ikut diubah
  ringkas: { scroll: false, artist: false, hideEmpty: true, hidePaused: false, player: false, remark: false, hist: false },
  lengkap: { scroll: true, artist: true, hideEmpty: false, hidePaused: false, player: true, remark: true, hist: true },
  senyap: { scroll: false, artist: true, hideEmpty: true, hidePaused: true, player: false, remark: false, hist: false },
};
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cl = (s, n) => String(s == null ? '' : s).replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const uid = () => Math.random().toString(36).slice(2, 9);
const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const hh12 = (ms) => { const d = new Date(ms), h = d.getHours() % 12 || 12; return h + ':' + pad(d.getMinutes()) + (d.getHours() < 12 ? ' AM' : ' PM'); };
const hhmm = (ms) => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const startOfDay = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function dur(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'sekarang';
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'j' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
  return Math.floor(h / 24) + 'h';
}
function dayLabel(ms, now) {
  const d0 = startOfDay(now || Date.now()), d1 = startOfDay(ms), diff = Math.round((d1 - d0) / 86400000), d = new Date(ms);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()];
}
const dueLabel = (ms) => { const dl = dayLabel(ms); if (dl === 'Hari ini') return hhmm(ms); if (dl === 'Besok') return 'besok ' + hhmm(ms); const d = new Date(ms); return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hhmm(ms); };

// ---------- penyimpanan ----------
const DEF = () => ({
  rail: true, w: { clock: true, next: true, todo: true, music: true, sys: true, app: true }, drives: [],
  nudge: true, appTrack: false, media: true, battery: true, toLlm: false,
  mus: { scroll: true, spd: 'normal', artist: true, hideEmpty: false, hidePaused: false, player: true, remark: false, hist: false, micPause: false, log: [] },   // pengaturan kartu lagu
  clk: { h12: false, date: true, wx: true, fahr: false }, nxt: { hideEmpty: false, count: true }, tdo: { hideEmpty: false, openN: false, overdue: true },   // pengaturan chip jam, agenda, tugas
  place: '', lat: null, lon: null, wx: null, todoSort: 'jam', todos: [], events: [], ics: [], icsName: '', appTime: { day: '', cats: {} }, sent: {},
});
function load() {
  const d = DEF();
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!o || typeof o !== 'object') return d;
    for (const k of ['rail', 'nudge', 'appTrack', 'media', 'battery', 'toLlm']) if (typeof o[k] === 'boolean') d[k] = o[k];
    if (o.w && typeof o.w === 'object') for (const k of Object.keys(d.w)) if (typeof o.w[k] === 'boolean') d.w[k] = o.w[k];
    d.place = cl(o.place, 80);
    if (o.todoSort === 'manual') d.todoSort = 'manual';   // urutan tugas: 'jam' (tenggat) atau 'manual' (hasil seret)
    d.drives = (Array.isArray(o.drives) ? o.drives : []).map((x) => String(x).toUpperCase()).filter((x) => /^[A-Z]$/.test(x)).slice(0, 4);   // v215
    if (typeof o.lat === 'number' && typeof o.lon === 'number' && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180) { d.lat = o.lat; d.lon = o.lon; }
    if (o.wx && typeof o.wx === 'object' && typeof o.wx.at === 'number' && o.wx.data && typeof o.wx.data === 'object' && Array.isArray(o.wx.data.days)) d.wx = o.wx;
    const arr = (x, n) => (Array.isArray(x) ? x : []).filter((e) => e && typeof e === 'object').slice(0, n);
    d.todos = arr(o.todos, 60).filter((x) => typeof x.t === 'string').map((x) => ({ id: cl(x.id, 16) || uid(), t: cl(x.t, 140), done: !!x.done, due: typeof x.due === 'number' ? x.due : 0, rep: x.rep === 'd' || x.rep === 'w' ? x.rep : '', p: x.p ? 1 : 0, s: Array.isArray(x.s) ? x.s.filter((y) => y && typeof y.t === 'string').slice(0, 8).map((y) => ({ id: cl(y.id, 16) || uid(), t: cl(y.t, 80), d: !!y.d })) : [], n: cl(x.n, 200), g: Array.isArray(x.g) ? x.g.map((w) => cl(w, 16).toLowerCase()).filter(Boolean).slice(0, 3) : [], at: typeof x.at === 'number' ? x.at : Date.now() }));
    d.events = arr(o.events, 120).filter((x) => typeof x.at === 'number' && typeof x.title === 'string').map((x) => ({ id: cl(x.id, 16) || uid(), at: x.at, title: cl(x.title, 80), rep: x.rep === 'd' || x.rep === 'w' ? x.rep : undefined }));
    d.ics = arr(o.ics, 400).filter((x) => typeof x.at === 'number' && typeof x.title === 'string').map((x) => ({ at: x.at, end: typeof x.end === 'number' ? x.end : 0, title: cl(x.title, 80), allDay: !!x.allDay }));
    d.icsName = cl(o.icsName, 60);
    if (o.appTime && typeof o.appTime === 'object' && o.appTime.cats && typeof o.appTime.cats === 'object') {
      d.appTime.day = cl(o.appTime.day, 10);
      for (const [k, v] of Object.entries(o.appTime.cats)) if (typeof v === 'number' && v >= 0 && /^\w{1,12}$/.test(k)) d.appTime.cats[k] = v;
    }
    if (o.mus && typeof o.mus === 'object') {
      for (const k of MUS_BOOL) if (typeof o.mus[k] === 'boolean') d.mus[k] = o.mus[k];
      if (MUS_SPD.includes(o.mus.spd)) d.mus.spd = o.mus.spd;
      d.mus.log = d.mus.hist ? arr(o.mus.log, 10).filter((x) => typeof x.t === 'string' && typeof x.at === 'number').map((x) => ({ t: cl(x.t, 120), a: cl(x.a, 120), at: x.at })) : [];
    }
    for (const g of ['clk', 'nxt', 'tdo']) if (o[g] && typeof o[g] === 'object') for (const k of CFG_KEYS[g]) if (typeof o[g][k] === 'boolean') d[g][k] = o[g][k];
    if (o.sent && typeof o.sent === 'object') for (const [k, v] of Object.entries(o.sent)) if (typeof v === 'number' && k.length < 60) d.sent[k] = v;
  } catch { /* data rusak: pakai bawaan */ }
  return d;
}
const S = load();
let dirty = false;
const save = () => { dirty = false; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* abaikan */ } };
const touch = () => { dirty = true; };

// ---------- cuaca ----------
function WX(c, day) {
  c = Number(c);
  if (c === 0) return [day === 0 ? '🌙' : '☀️', 'Cerah'];
  if (c === 1) return [day === 0 ? '🌙' : '🌤️', 'Cerah berawan'];
  if (c === 2) return ['⛅', 'Berawan'];
  if (c === 3) return ['☁️', 'Mendung'];
  if (c === 45 || c === 48) return ['🌫️', 'Berkabut'];
  if (c >= 51 && c <= 57) return ['🌦️', 'Gerimis'];
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ['🌧️', (c >= 65 && c <= 67) || c === 82 ? 'Hujan lebat' : 'Hujan'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['❄️', 'Salju'];
  if (c >= 95) return ['⛈️', 'Badai petir'];
  return ['🌡️', '-'];
}
const deg = (x) => (typeof x === 'number' && isFinite(x) ? Math.round(S.clk.fahr ? x * 9 / 5 + 32 : x) + (S.clk.fahr ? '°F' : '°') : '--');
const wxNow = () => (S.wx && S.wx.data && Date.now() - S.wx.at < 3 * 3600000 ? S.wx.data : null);

// ---------- agenda ----------
function allEvents() {
  const ics = S.ics.map((e) => ({ id: 'i' + e.at + hash(e.title), at: e.at, end: e.end, title: e.title, ics: true, allDay: e.allDay }));
  const now = Date.now(), man = [];
  for (const e of S.events) {
    if (!e.rep) { man.push({ id: e.id, at: e.at, end: 0, title: e.title, ics: false, allDay: false }); continue; }
    const step = e.rep === 'w' ? 7 : 1, b0 = new Date(e.at), k0 = Math.max(0, Math.floor((now - 86400000 - e.at) / (step * 86400000)));
    for (let k = k0; k < k0 + 40; k++) {   // seri berulang: jendela ~30 hari ke depan
      const at = new Date(b0.getFullYear(), b0.getMonth(), b0.getDate() + k * step, b0.getHours(), b0.getMinutes()).getTime();
      if (at < now - 86400000) continue;
      if (at > now + 31 * 86400000) break;
      man.push({ id: k ? e.id + '~' + k : e.id, at, end: 0, title: e.title, ics: false, allDay: false, rep: e.rep });
    }
  }
  return man.concat(ics).sort((a, b) => a.at - b.at);
}
const evEnd = (e) => (e.allDay ? startOfDay(e.at) + 86400000 : (e.end || e.at + 10 * 60000));
function nextEvent(now) {
  const L = allEvents().filter((e) => !e.allDay && evEnd(e) > now);
  return L[0] || null;
}
function pruneOld() {
  const cut = Date.now() - 2 * 86400000;
  const n = S.events.length;
  S.events = S.events.filter((e) => e.rep || e.at > cut);
  for (const k of Object.keys(S.sent)) if (S.sent[k] < Date.now() - 3 * 86400000) delete S.sent[k];
  if (S.events.length !== n) touch();
}

// ---------- to-do ----------
const dueBucket = (t, now) => { if (!t.due) return 4; if (t.due < now) return 0; const e = startOfDay(now) + 86400000; return t.due < e ? 1 : t.due < e + 86400000 ? 2 : 3; };   // 0 terlambat, 1 hari ini, 2 besok, 3 nanti, 4 tanpa tenggat
const sortTodos = () => { const now = Date.now(); return S.todos.slice().sort(S.todoSort === 'manual' ? (a, b) => (a.done - b.done) : (a, b) => (a.done - b.done) || (dueBucket(a, now) - dueBucket(b, now)) || ((b.p || 0) - (a.p || 0)) || ((a.due || 9e15) - (b.due || 9e15)) || (a.at - b.at)); };
const tFilt = { f: 'all', tag: '' };   // penyaring tampilan kartu (tidak disimpan)
function passFilter(t, now, f, tag) {
  if (tag && !(t.g || []).includes(tag)) return false;
  if (f === 'all') return true;
  if (t.done) return false;
  if (f === 'prio') return !!t.p;
  if (f === 'late') return !!t.due && t.due < now;
  if (f === 'today') return !!t.due && dueBucket(t, now) <= 1;
  return true;
}
const tagStr = (t) => (t.g && t.g.length ? t.g.map((w) => '#' + w).join(' ') : '');
function todoText() { return sortTodos().map((t) => [(t.done ? '☑ ' : '☐ ') + (t.p ? '❗ ' : '') + t.t + (t.due ? '  ⏰ ' + dueLabel(t.due) : '') + (t.rep ? ' 🔁' : '') + (tagStr(t) ? '  ' + tagStr(t) : '')].concat(t.n ? ['    📝 ' + t.n] : [], (t.s || []).map((x) => '    ' + (x.d ? '☑ ' : '☐ ') + x.t)).join('\n')).join('\n'); }
async function copyText(txt) {
  try { if (window.companion && window.companion.copyText && await window.companion.copyText(txt)) return true; } catch { /* coba cara web */ }
  try { await navigator.clipboard.writeText(txt); return true; } catch { /* coba cara lama */ }
  try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch { return false; }
}
let tOpen = new Set();   // id tugas yang subtugasnya sedang dibuka di kartu
const subCount = (t) => { const L = t.s || []; return [L.filter((x) => x.d).length, L.length]; };
function subAdd(id, txt) { const t = S.todos.find((x) => x.id === id), v = cl(txt, 80); if (!t || !v) return false; t.s = t.s || []; if (t.s.length >= 8) return false; t.s.push({ id: uid(), t: v, d: false }); touch(); save(); return true; }
function subToggle(id, sid) { const t = S.todos.find((x) => x.id === id), x = t && (t.s || []).find((y) => y.id === sid); if (x) { x.d = !x.d; touch(); save(); } }
function subRemove(id, sid) { const t = S.todos.find((x) => x.id === id); if (t) { t.s = (t.s || []).filter((y) => y.id !== sid); touch(); save(); } }
let tOpt = false;   // opsi tenggat / ulang / prioritas di form tambah: terbuka atau terlipat
// akhiran tenggat yang bisa dibaca parseDue() lagi: hari ini '!HH:MM', besok '!besok HH:MM', selain itu '' (tenggat dipertahankan apa adanya); + ' tiap hari|minggu' bila berulang
function dueSuffix(ms) {
  const diff = Math.round((startOfDay(ms) - startOfDay(Date.now())) / 86400000);
  return diff === 0 ? '!' + hhmm(ms) : diff === 1 ? '!besok ' + hhmm(ms) : '';
}
const fullSuffix = (t) => ((t.due ? dueSuffix(t.due) : '') + (t.rep ? ' tiap ' + (t.rep === 'w' ? 'minggu' : 'hari') : '')).trim();
const repLabel = (t) => (t.rep === 'w' ? 'mingguan' : t.rep === 'd' ? 'harian' : '');
function advanceTodo(t) {   // tugas berulang "selesai" = tenggat maju ke kemunculan berikutnya (tidak ikut tercentang)
  const step = t.rep === 'w' ? 7 : 1; let d = t.due || Date.now();
  do { const x = new Date(d); x.setDate(x.getDate() + step); d = x.getTime(); } while (d <= Date.now());
  t.due = d; (t.s || []).forEach((x) => { x.d = false; }); return d;   // subtugas ikut direset untuk putaran berikutnya
}
let delBuf = null;   // {at, items:[{x, i}]}: hapusan terakhir, bisa dipulihkan 2 menit
function delTodos(pred) {
  const gone = []; S.todos.forEach((x, i) => { if (pred(x)) gone.push({ x, i }); });
  if (!gone.length) return 0;
  delBuf = { at: Date.now(), items: gone }; S.todos = S.todos.filter((x) => !pred(x)); touch(); save(); return gone.length;
}
const undoable = () => !!delBuf && Date.now() - delBuf.at < 120000;
function undoDel() {
  if (!undoable()) { delBuf = null; return 0; }
  let n = 0; for (const { x, i } of delBuf.items) { if (S.todos.length >= 60) break; S.todos.splice(Math.min(i, S.todos.length), 0, x); n++; }
  delBuf = null; if (n) { touch(); save(); } return n;
}
function snoozeTodo(id, min) {   // tunda: tenggat baru = sekarang + min menit; kunci pengingat memuat tenggat, jadi Iris mengingatkan lagi
  const t = S.todos.find((x) => x.id === id); if (!t || t.done) return false;
  t.due = Date.now() + Math.max(1, Math.min(1440, Math.round(min) || 10)) * 60000; touch(); save(); return true;
}
let tEdit = null;   // {id, suffix, text}: tugas yang sedang diedit di kartu
function saveEdit(id, raw, d) {   // d = pilihan formulir edit (dari kartu); tanpa d = dari perintah /todo edit (sintaks teks)
  const t0 = S.todos.find((x) => x.id === id); if (!t0) return false;
  raw = String(raw || '').trim();
  const suf = d ? '' : (tEdit && tEdit.id === id ? tEdit.suffix : '');
  let r;
  if (d) { const q = parseDue(raw); const ex = /!\s*(besok|\d)/i.test(raw); const rp = q.rep || d.rep; let due = ex ? q.due : (draftDue(d) || (q.rep ? q.due : 0)); if (rp && !due) due = next9(); r = { t: q.t, p: q.p || d.p, due, rep: rp, g: q.g, n: cl(d.n, 200) }; }
  else if (suf && raw.endsWith(suf)) { const b = takePrio(raw.slice(0, raw.length - suf.length).trim()); r = { t: cl(b.t, 140), p: b.p, due: t0.due, rep: t0.rep || '' }; }   // akhiran tidak diubah: tenggat lama tetap (tidak digeser ke besok walau jamnya sudah lewat)
  else { r = parseDue(raw); if (!r.g.length) r.g = t0.g || []; if (!suf && t0.due && !r.due && !r.rep) { r.due = t0.due; r.rep = t0.rep || ''; } }
  if (!r.t) return false;
  t0.t = r.t; t0.due = r.due; t0.rep = r.rep; t0.p = r.p; t0.g = r.g || t0.g || []; if (r.n !== undefined) t0.n = r.n; touch(); save(); return true;
}
function moveTodo(fromId, toId, after) {
  const L = sortTodos(), a = L.find((x) => x.id === fromId), b = L.find((x) => x.id === toId);
  if (!a || !b || a === b || a.done !== b.done) return false;
  const rest = L.filter((x) => x !== a); rest.splice(rest.indexOf(b) + (after ? 1 : 0), 0, a);
  S.todos = rest; S.todoSort = 'manual'; touch(); save(); return true;
}
// teks tugas -> {t, due, rep, p}. Awalan "!!" atau "❗" = prioritas. Akhiran: "!14:30" / "!besok [HH:MM]" = tenggat; "tiap hari" / "tiap minggu" = berulang (tanpa jam: pukul 09:00)
function takePrio(t) { const m = String(t).match(/^(?:!!|❗)\s*/); return m ? { t: String(t).slice(m[0].length), p: 1 } : { t: String(t), p: 0 }; }
function parseDue(txt) {
  let t = String(txt).trim(), due = 0, rep = '';
  const g = [];   // label: #kerja #rumah (maks 3, diawali huruf), dicabut dari teks
  t = t.replace(/(^|\s)#(\p{L}[\p{L}\p{N}_-]{0,15})(?=\s|$)/gu, (m0, sp, w) => { w = w.toLowerCase(); if (g.includes(w)) return sp; if (g.length >= 3) return m0; g.push(w); return sp; }).replace(/\s+/g, ' ').trim();
  const mr = t.match(/\s*\btiap\s+(hari|minggu)\s*(?=!(?:besok|\d)[^!]*$|$)/i);   // di akhir teks, atau tepat sebelum akhiran "!jam"
  if (mr) { rep = /^h/i.test(mr[1]) ? 'd' : 'w'; t = (t.slice(0, mr.index) + ' ' + t.slice(mr.index + mr[0].length)).trim(); }
  const m = t.match(/\s*!(besok(?:\s+|$))?(?:(\d{1,2})[:.](\d{2}))?\s*$/i);
  if (m && (m[1] || m[2] !== undefined)) {
    const now = new Date(); let hh = 9, mm = 0;
    if (m[2] !== undefined) { hh = +m[2]; mm = +m[3]; }
    if (hh <= 23 && mm <= 59) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (m[1] ? 1 : 0), hh, mm).getTime();
      due = (!m[1] && d < Date.now()) ? d + 86400000 : d;
      t = t.slice(0, m.index).trim();
    }
  }
  if (rep && !due) { const d = new Date(); d.setHours(9, 0, 0, 0); due = d.getTime() <= Date.now() ? d.getTime() + 86400000 : d.getTime(); }
  const pr = takePrio(t);
  return { t: cl(pr.t, 140), due, rep, p: pr.p, g };
}
const emptyDraft = () => ({ date: '', time: '', rep: '', p: 0, n: '' });
let tDraft = emptyDraft();   // pilihan formulir "Tambah tugas" (tenggat / ulang / prioritas)
const draftOf = () => (tEdit ? tEdit.draft : tDraft);
const draftFrom = (t) => ({ date: t.due ? dayKey(new Date(t.due)) : '', time: t.due ? hhmm(t.due) : '', rep: t.rep || '', p: t.p ? 1 : 0, n: t.n || '' });
function draftDue(d) {   // tanggal + jam dari formulir -> ms (0 = tanpa tenggat). Hanya jam: hari ini (besok bila sudah lewat). Hanya tanggal: pukul 09:00
  const m = String(d.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/), q = String(d.time || '').match(/^(\d{2}):(\d{2})$/);
  if (!m && !q) return 0;
  const n = new Date(), hh = q ? +q[1] : 9, mm = q ? +q[2] : 0;
  let ms = m ? new Date(+m[1], +m[2] - 1, +m[3], hh, mm).getTime() : new Date(n.getFullYear(), n.getMonth(), n.getDate(), hh, mm).getTime();
  if (!m && ms <= Date.now()) ms += 86400000;
  return ms;
}
function draftSet(d, ms) { if (!ms) { d.date = ''; d.time = ''; } else { d.date = dayKey(new Date(ms)); d.time = hhmm(ms); } }
const next9 = () => { const d = new Date(); d.setHours(9, 0, 0, 0); return d.getTime() <= Date.now() ? d.getTime() + 86400000 : d.getTime(); };
function addTodo(raw, d) {   // d (opsional) = pilihan formulir; sintaks di teks ("!14:30", "tiap hari", "!!") tetap berlaku dan menang
  const q = parseDue(raw); let { t, due, rep, p } = q;
  if (!t) return false;
  if (d) { if (!/!\s*(besok|\d)/i.test(String(raw))) due = draftDue(d) || due; rep = rep || d.rep; p = p || d.p; if (rep && !due) due = next9(); }
  if (S.todos.length >= 60) S.todos = S.todos.filter((x) => !x.done);
  if (S.todos.length >= 60) return false;
  S.todos.push({ id: uid(), t, done: false, due, rep, p, g: q.g, s: [], n: '', at: Date.now() });
  touch(); save(); return true;
}

// ---------- aplikasi aktif ----------
const CATS = [
  ['coding', 'Coding', /^(code|devenv|idea64|pycharm64|webstorm64|clion64|studio64|rider64|goland64|sublime_text|notepad\+\+|cursor|windsurf|windowsterminal|wt|cmd|powershell|pwsh|wsl|wslhost|gitkraken|githubdesktop|androidstudio|arduino\w*|node|python\w*)$/i],
  ['browser', 'Browsing', /^(chrome|msedge|firefox|brave|opera|vivaldi|arc|zen)$/i],
  ['office', 'Dokumen', /^(winword|excel|powerpnt|onenote|acrobat|acrord32|foxitpdfreader|foxitreader|sumatrapdf|notion|obsidian|wps|et|wpp|soffice)$/i],
  ['chat', 'Chat', /^(whatsapp|telegram|discord|slack|teams|ms-teams|zoom|line|signal)$/i],
  ['media', 'Hiburan', /^(vlc|spotify|mpv|potplayer\w*|wmplayer|musicbee|netflix)$/i],
  ['game', 'Game', /^(ppsspp\w*|steam|steamwebhelper|epicgameslauncher|javaw|minecraft\w*|genshinimpact|yuanshen|valorant\w*|dota2|cs2|roblox\w*)$/i],
  ['design', 'Desain', /^(photoshop|illustrator|figma|blender|krita|gimp|inkscape|clipstudiopaint|aseprite|canva)$/i],
];
const OWN = /^(electron|iris\w*|irislauncher)$/i;
function catOf(name) {
  if (!name || OWN.test(name)) return null;
  for (const [id, label, re] of CATS) if (re.test(name)) return { id, label };
  return { id: 'lain', label: 'Lainnya' };
}
const CAT_LABEL = Object.fromEntries(CATS.map(([id, label]) => [id, label]).concat([['lain', 'Lainnya']]));

// ---------- keadaan runtime ----------
let A = null, rail = null, pop = null, popW = null, side = 'left', popTimer = 0, popBusy = false;
let curApp = '', media = null, mediaSeen = false, probeErr = '', run = { cat: '', secs: 0, away: 0, nudged: 0 };
let bat = null, sawDischarge = false, lastNudgeAt = 0, lastSig = '', wxBusy = false, pingW = '', pingUntil = 0;
const bootAt = Date.now();

const api = () => (window.companion || {});
const note = (t, emo) => { try { A.say(t, emo || 'neutral', 4500); } catch { /* abaikan */ } };
const report = (lines) => { try { A.openChat(); A.logAdd('task', lines.join('\n')); } catch { /* abaikan */ } };

// ---------- ucapan Iris (dengan gerbang) ----------
function canSpeak(important) {
  if (!S.nudge) return false;
  const s = A.state();
  if (s.quiet || s.asleep || s.playing || s.rec || s.typing || s.translating || s.peeking) return false;
  if (!important && (s.muted || s.chatOpen)) return false;
  return true;
}
function speak(text, emo, jp, icon, important) {
  if (Date.now() - lastNudgeAt < 25000) return false;
  if (!canSpeak(important)) return false;
  lastNudgeAt = Date.now();
  try { A.say(text, emo, 7500, jp, { ambient: true }); } catch { return false; }
  try { A.logAuto(icon + ' ' + text, jp, emo); } catch { /* abaikan */ }
  return true;
}
const mark = (k) => { S.sent[k] = Date.now(); touch(); };
function osNotify(title, body) {
  try { if (A.state().quiet || typeof Notification === 'undefined') return false; new Notification(title, { body: String(body).slice(0, 140), silent: false }); return true; } catch { return false; }
}
function ping(w) { pingW = w; pingUntil = Date.now() + 20000; }

// ---------- mesin nudge ----------
function engine() {
  const now = Date.now();
  pruneOld();
  // pengingat agenda
  for (const e of allEvents()) {
    if (e.allDay) continue;
    const kP = 'ev:' + e.id + ':p', kN = 'ev:' + e.id + ':n';
    if (now >= e.at && now < e.at + 10 * 60000 && !S.sent[kN]) {
      if (speak('Sekarang waktunya: ' + e.title, 'excited', '予定の時間だよ。', '📅', true)) mark(kN); else ping('next');
    } else if (now >= e.at - 10 * 60000 && now < e.at && !S.sent[kP] && !S.sent[kN]) {
      if (speak(Math.max(1, Math.round((e.at - now) / 60000)) + ' menit lagi: ' + e.title, 'worried', 'そろそろ予定の時間だよ。', '📅', true)) mark(kP); else ping('next');
    }
  }
  // tenggat tugas: 5 menit sebelum (Iris bicara), saat jatuh tempo (Iris bicara; bila tidak bisa dalam 45 detik, notifikasi Windows, kecuali mode fokus)
  for (const t of S.todos) {
    if (t.done || !t.due) continue;
    const k = 'td:' + t.id + ':' + t.due, kp = k + ':p';
    if (now >= t.due && now < t.due + 30 * 60000 && !S.sent[k]) {
      if (speak('Tugas jatuh tempo: ' + t.t, 'worried', 'タスクの時間だよ。', '☑️', true)) mark(k);
      else { ping('todo'); if (now - t.due > 45000 && osNotify('Tugas jatuh tempo', t.t)) mark(k); }
    } else if (now >= t.due - 5 * 60000 && now < t.due && !S.sent[kp] && !S.sent[k]) {
      if (speak(Math.max(1, Math.round((t.due - now) / 60000)) + ' menit lagi: ' + t.t, 'neutral', 'もうすぐタスクの時間だよ。', '☑️', true)) mark(kp);
    }
  }
  briefing(now);
  rainNudge(now);
  onBat();
  streakNudge();
  if (dirty) save();
}
function briefing(now) {
  const d = new Date(now), k = 'brief:' + dayKey(d);
  if (S.sent[k] || d.getHours() < 5 || d.getHours() >= 12 || now - bootAt < 150000) return;
  const ev = allEvents().filter((e) => dayKey(new Date(e.at)) === dayKey(d) && (e.allDay || evEnd(e) > now));
  const open = S.todos.filter((t) => !t.done), w = wxNow();
  if (!ev.length && !open.length && !w) { mark(k); return; }
  const parts = [];
  if (ev.length) { const nx = ev.find((e) => !e.allDay); parts.push(ev.length + ' agenda' + (nx ? ', berikutnya ' + hhmm(nx.at) + ' ' + nx.title : '')); }
  if (open.length) { const late = open.filter((t) => t.due && t.due < now).length, pr = open.filter((t) => t.p).length; parts.push(open.length + ' tugas belum selesai' + (late ? ', ' + late + ' terlambat' : '') + (pr ? ', ' + pr + ' prioritas' : '')); }
  if (w) parts.push('cuaca ' + WX(w.code, w.day)[1].toLowerCase() + ' ' + deg(w.t));
  if (speak('Ringkasan hari ini: ' + parts.join(', ') + '.', 'happy', 'おはよう。今日の予定をまとめたよ。', '🗓️', false)) mark(k);
}
function rainNudge(now) {
  const d = new Date(now), k = 'rain:' + dayKey(d), w = wxNow();
  if (S.sent[k] || !w || d.getHours() < 5 || d.getHours() >= 20 || !w.days[0]) return;
  if ((w.days[0].rain || 0) >= 60) {
    if (speak('Hari ini kemungkinan hujan ' + w.days[0].rain + '%. Bawa jas hujan atau payung kalau keluar.', 'worried', '今日は雨になりそうだよ。傘を忘れないでね。', '🌧️', false)) mark(k);
  }
}
function onBat() {
  if (!bat || !S.battery) return;
  const lv = Math.round(bat.level * 100);
  if (bat.charging) {
    delete S.sent.bat20; delete S.sent.bat10;
    if (lv >= 100 && sawDischarge && !S.sent.batfull) { if (speak('Baterai sudah penuh. Charger boleh dicabut.', 'happy', '充電が終わったよ。', '🔋', false)) mark('batfull'); }
  } else {
    sawDischarge = true; delete S.sent.batfull;
    if (lv <= 10 && !S.sent.bat10) { if (speak('Baterai tinggal ' + lv + '%! Colok charger sekarang.', 'worried', 'バッテリーがほとんどないよ。充電して。', '🪫', true)) mark('bat10'); }
    else if (lv <= 20 && !S.sent.bat20 && !S.sent.bat10) { if (speak('Baterai tinggal ' + lv + '%. Siapkan charger ya.', 'worried', 'バッテリーが少ないよ。', '🪫', true)) mark('bat20'); }
  }
}
function streakNudge() {
  if (!S.appTrack || !run.cat || (A.SET && A.SET.breakOn)) return;
  const RULES = { coding: [90, 'Sudah {m} menit di depan kode. Berdiri sebentar, regangkan bahu, minum air.', 'ずっとコードを書いてるね。少し休憩しよう。'],
    game: [60, 'Sudah {m} menit main. Jangan lupa istirahat dan minum ya.', 'ゲーム、もう一時間だよ。少し休もう。'],
    browser: [120, 'Sudah {m} menit browsing. Mata capek? Rehat sebentar yuk.', '長いこと見てるね。目を休めよう。'] };
  const r = RULES[run.cat]; if (!r) return;
  const mins = Math.floor(run.secs / 60);
  if (mins >= r[0] * (run.nudged + 1)) {
    if (speak(r[1].replace('{m}', mins), 'worried', r[2], '🧘', false)) run.nudged++;
  }
}

// ---------- pelacak app aktif (tiap 5 detik) ----------
async function appTick() {
  if (!S.appTrack || !curApp) return;
  const c = catOf(curApp); if (!c) return;
  let idle = 0; try { idle = Number(await api().getIdle()) || 0; } catch { /* abaikan */ }
  const day = dayKey(), T = S.appTime;
  if (T.day !== day) { T.day = day; T.cats = {}; }
  if (idle >= 180) { run.away += 5; if (run.away >= 90) run = { cat: '', secs: 0, away: 0, nudged: 0 }; return; }
  T.cats[c.id] = (T.cats[c.id] || 0) + 5; touch();
  if (run.cat === c.id) { run.secs += 5; run.away = 0; }
  else { run.away += 5; if (!run.cat || run.away >= 90) run = { cat: c.id, secs: 5, away: 0, nudged: 0 }; }
}

// ---------- probe dari main.js ----------
function applyProbe() {
  try { if (typeof api().ctxProbe === 'function') api().ctxProbe({ app: !!S.appTrack, media: !!(S.media && S.w.music) }); } catch { /* abaikan */ }
  if (!S.appTrack) { curApp = ''; run = { cat: '', secs: 0, away: 0, nudged: 0 }; }
  if (!(S.media && S.w.music)) { media = null; mediaSeen = false; }
}
function onProbe(m) {
  if (!m || typeof m !== 'object') return;
  if (typeof m.app === 'string' && S.appTrack) curApp = m.app;
  if ('mediaSeen' in m && S.media) { media = m.media && typeof m.media === 'object' ? { t: cl(m.media.t, 120), a: cl(m.media.a, 120), s: cl(m.media.s, 20), p: cl(m.media.p, 60) } : null; mediaSeen = true; }
  if ('mediaSeen' in m && S.media) musTrack();
  if (m.error) probeErr = cl(m.error, 80);
  if (m.ended) { probeErr = 'pembaca berhenti'; }
  tick(true);
}
const mediaPlaying = () => !!(media && /playing/i.test(media.s));
let musLast = null, musLogged = '', musRemarkAt = 0, micPaused = false;
let evView = '7';   // rentang agenda: h = hari ini, 7, 30
const evDraft = { date: '', time: '', rep: '', n: '' };   // isian form agenda supaya tidak hilang saat panel digambar ulang
const relIn = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + ' mnt lagi' : m < 1440 ? Math.floor(m / 60) + ' jam' + (m % 60 ? ' ' + (m % 60) + ' mnt' : '') + ' lagi' : Math.round(m / 1440) + ' hari lagi'; };
const cfgOpen = {};   // panel pengaturan yang terbuka per kartu: { music, clock, next, todo }
const MUS_REMARK = ['Lagu baru: "%". Selera bagus~', 'Oh, sekarang "%" ya. Iris ikut dengerin.', '"%" mulai diputar. Semangat terus!', 'Ganti lagu ke "%". Enak juga.'];
// Dipanggil tiap pembacaan media: mencatat riwayat (opsional) dan, bila diizinkan, Iris berkomentar saat lagu baru mulai. Data hanya di localStorage 'iris.ctx'.
function musTrack() {
  const key = media && media.t ? media.t + '\u0001' + media.a : '';
  const first = musLast === null, changed = key !== musLast; musLast = key;
  if (!key || !mediaPlaying() || key === musLogged) return;
  musLogged = key;
  if (S.mus.hist) {
    const l = S.mus.log;
    if (!l.length || l[0].t !== media.t || l[0].a !== media.a) { l.unshift({ t: cl(media.t, 120), a: cl(media.a, 120), at: Date.now() }); if (l.length > 10) l.length = 10; touch(); save(); }
  }
  if (S.mus.remark && !first && changed && Date.now() - musRemarkAt > 90000) {
    let st = {}; try { st = A.state() || {}; } catch { /* abaikan */ }
    if (st.quiet || st.asleep || st.rec || st.typing || st.muted) return;
    musRemarkAt = Date.now();
    note(MUS_REMARK[Math.floor(Math.random() * MUS_REMARK.length)].replace('%', cl(media.t, 50)), 'happy');
  }
}
function musPreset(n) {   // true bila nama preset dikenal
  const p = MUS_PRE[n]; if (!p) return false;
  Object.assign(S.mus, p); if (S.mus.hist) musLogged = ''; else S.mus.log = [];
  touch(); save(); return true;
}
const musKey = (k) => { try { api().localCmd({ type: 'media', key: k }); } catch { /* abaikan */ } };
// by: KangJiho: tombol di panel Lagu. Tombol terkirim lewat pekerja PowerShell yang sudah panas, ikon jeda / putar diubah langsung (optimis),
// lalu status asli disamakan ~0,7 detik kemudian supaya tampilan tidak nyangkut salah kalau tombolnya ternyata tidak berefek.
function musPress(k) {
  if (k === 'playpause' && media) media.s = mediaPlaying() ? 'Paused' : 'Playing';
  musKey(k); tick(true);
  setTimeout(() => { try { api().ctxProbe({ app: !!S.appTrack, media: !!(S.media && S.w.music), resync: true }); } catch { /* abaikan */ } }, 700);
}
// Dipanggil app.js saat rekaman mic mulai (on = true) dan berhenti. Lagu dijeda hanya bila sedang diputar; dilanjutkan hanya bila kita yang menjedanya dan tidak diputar ulang manual.
function micHook(on) {
  if (on) {
    if (!S.media || !S.mus.micPause || micPaused || !mediaPlaying()) return;
    micPaused = true; media.s = 'Paused'; musKey('playpause'); tick(true);   // status diubah dulu (optimis) supaya chip langsung benar
  } else if (micPaused) {
    micPaused = false;
    if (media && !mediaPlaying()) { media.s = 'Playing'; setTimeout(() => musKey('playpause'), 350); tick(true); }
  }
}
async function musCopy() {
  if (!media) return;
  const ok = await copyText((media.t || '') + (media.a ? ' — ' + media.a : ''));
  note(ok ? 'Judul lagu disalin.' : 'Tidak bisa menyalin ke clipboard.', ok ? 'happy' : 'worried');
}

// ---------- jaringan: cuaca + ics ----------
function dmsCoord(t) {   // v238: derajat-menit-detik: 8°00'19.9"S 110°32'36.5"E | 7 46 S 110 22 E | 7.95 S, 110.35 T (U/S/T/B = utara/selatan/timur/barat; N/S/E/W juga)
  const x = String(t || '').replace(/[′’‘`´]/g, "'").replace(/[″”“]/g, '"').replace(/'{2}/g, '"').replace(/[º˚]/g, '°');
  const re = /(\d{1,3}(?:[.,]\d+)?)\s*°?\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*'?\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*"?\s*)?([NSEWUTB])(?![A-Za-z])/gi;
  let lat = null, lon = null, m;
  while ((m = re.exec(x))) {
    const n = (v) => (v == null ? 0 : Number(String(v).replace(',', '.')));
    const d = n(m[1]), mi = n(m[2]), se = n(m[3]), h = m[4].toUpperCase();
    if (mi >= 60 || se >= 60) return null;
    const v = d + mi / 60 + se / 3600;
    if (h === 'N' || h === 'U' || h === 'S') { if (lat != null) return null; lat = h === 'S' ? -v : v; }
    else { if (lon != null) return null; lon = h === 'W' || h === 'B' ? -v : v; }
  }
  return lat != null && lon != null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
function parseCoord(t) {   // "-7.8, 110.4" | "-7.8 110.4" | "lat -7.8 lon 110.4" | DMS (v238) | tautan peta yang memuat @lat,lon; null bila bukan koordinat
  const dms = dmsCoord(t);
  if (dms) return dms;
  const m = String(t || '').replace(/[°]/g, '').match(/(-?\d{1,2}(?:\.\d+)?)\s*(?:,|;|\s|lon|lng)\s*(-?\d{1,3}(?:\.\d+)?)/i);
  if (!m) return null;
  const lat = Number(m[1]), lon = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
async function refreshWx(force, name) {
  if (wxBusy || typeof api().ctxWeather !== 'function') return { ok: false, error: 'versi lama (preload belum diperbarui)' };
  if (!name && (S.lat == null || S.lon == null)) return { ok: false, error: 'lokasi belum diatur' };
  wxBusy = true;
  try {
    const pc = name ? parseCoord(name) : null;
    const r = await api().ctxWeather(pc ? { lat: pc.lat, lon: pc.lon, place: pc.lat.toFixed(3) + ', ' + pc.lon.toFixed(3), rev: true, force: true } : name ? { name: cl(name, 80), force: true } : { lat: S.lat, lon: S.lon, place: S.place, force: !!force });
    if (r && r.ok) { S.lat = r.lat; S.lon = r.lon; S.place = cl(r.place || S.place, 80); S.wx = { at: Date.now(), data: r.data }; touch(); save(); }
    return r || { ok: false, error: 'tidak ada jawaban' };
  } catch { return { ok: false, error: 'gagal' }; } finally { wxBusy = false; tick(true); }
}
function applyIcs(r) {
  if (!r || !r.ok) return r;
  S.ics = (r.events || []).filter((e) => e && typeof e.at === 'number').slice(0, 400).map((e) => ({ at: e.at, end: typeof e.end === 'number' ? e.end : 0, title: cl(e.title, 80), allDay: !!e.allDay }));
  S.icsName = cl(r.path, 60); touch(); save(); tick(true);
  return r;
}
async function refreshIcs() { try { if (S.icsName && typeof api().ctxIcs === 'function') applyIcs(await api().ctxIcs()); } catch { /* abaikan */ } }
async function pickIcs() { try { return applyIcs(await api().ctxPickIcs()); } catch { return { ok: false, error: 'gagal' }; } }
async function clearIcs() { try { await api().ctxIcs(true); } catch { /* abaikan */ } S.ics = []; S.icsName = ''; touch(); save(); tick(true); }

// ---------- CSS ----------
const CSS = `
#cxRail { position: absolute; z-index: 4; width: 118px; display: flex; flex-direction: column; gap: 6px; left: 10px; top: 110px; transition: opacity .25s, left .22s, top .22s; }
#cxRail:empty { display: none; }
#cxRail.cxnarrow { width: 100px; }   /* v182: menu terbuka dan ruang sempit: kartu sedikit dirampingkan */
#cxRail.cxover { z-index: 55; }
#cxRail.cxtight { gap: 3px; }   /* v189: kartu di atas menu (cadangan): rapat supaya semua kartu muat tanpa terpotong */
#cxRail.cxtight .cxChip { padding: 3px 6px 3px 10px; }
#cxRail.cxtight .cxChip .a { font-size: 12px; line-height: 1.2; }
#cxRail.cxtight .cxChip .b { font-size: 10px; line-height: 1.2; }   /* v182: jendela terlalu sempit, kartu terpaksa di atas tepi menu */
#root.quiet #cxRail, #root.peek #cxRail, #cxRail.cxoff { opacity: 0; visibility: hidden; pointer-events: none; }
.cxChip { position: relative; box-sizing: border-box; padding: 5px 8px 5px 11px; border-radius: 8px; cursor: pointer; overflow: hidden; color: var(--ink);
  border: 1px solid rgba(var(--acc-rgb), .38); background: linear-gradient(150deg, rgba(var(--pt), .9), rgba(var(--pb), .95));
  box-shadow: 0 4px 14px rgba(0, 0, 0, .35), 0 0 12px -6px var(--glow); font-variant-numeric: tabular-nums; transition: border-color .15s, transform .15s; }
.cxChip::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--acc); opacity: .85; }
.cxChip::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, transparent 1px 3px); }
.cxChip:hover { border-color: rgba(var(--acc-rgb), .85); transform: translateX(2px); }
.cxChip .a { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-size: 13px; font-weight: 700; line-height: 1.25; white-space: nowrap; }
.cxChip .a .r { font-size: 11px; font-weight: 600; color: var(--acc); }
.cxChip .b { font-size: 10.5px; color: var(--ink-dim); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cxChip .b.mq { text-overflow: clip; }
.cxChip .b.mq > span { display: inline-block; padding-right: 22px; animation: cxmq 11s linear infinite; }
#cxRail[data-mqs="lambat"] .cxChip .b.mq > span { animation-duration: 18s; } #cxRail[data-mqs="cepat"] .cxChip .b.mq > span { animation-duration: 6s; }
#cxPop .cxmh { margin: 9px 0 4px; display: flex; align-items: center; gap: 6px; }
#cxPop .cxmh::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(var(--acc-rgb), .35), transparent); }
#cxPop .cxgear { font-size: 12px; opacity: .9; } #cxPop .cxgear.on { color: var(--acc); opacity: 1; text-shadow: 0 0 6px rgba(var(--acc-rgb), .8); } #cxPop .cxgear:hover { color: var(--acc); }
#cxPop .cxcfgh { margin-top: 10px; padding: 3px 0 0; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; color: var(--acc); border-top: 1px solid rgba(var(--acc-rgb), .35); }
#cxPop .cxcfg { display: flex; align-items: center; justify-content: space-between; width: 100%; margin-top: 8px; padding: 4px 8px; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--ink-dim); background: rgba(var(--acc-rgb), .06); border: 1px solid rgba(var(--acc-rgb), .3); border-radius: 3px; }
#cxPop .cxcfg:hover, #cxPop .cxcfg.on { color: var(--acc); border-color: rgba(var(--acc-rgb), .65); background: rgba(var(--acc-rgb), .14); }
#cxPop .cxcfg i { font-style: normal; font-size: 10px; }
#cxPop .cxcfg.cxhide { margin-top: 5px; background: none; border-style: dashed; text-transform: none; letter-spacing: .02em; }
#cxPop .cxcfg.cxhide:hover { color: var(--danger); border-color: var(--danger); background: rgba(255, 80, 80, .08); }
#cxPop .cxseg { display: flex; border: 1px solid rgba(var(--acc-rgb), .4); border-radius: 3px; overflow: hidden; }
html #cxPop .cxseg .cxbtn { flex: 1; padding: 3px 0; border: 0; border-radius: 0; background: transparent; font-size: 11px; text-align: center; color: var(--ink-dim); }
html #cxPop .cxseg .cxbtn + .cxbtn { border-left: 1px solid rgba(var(--acc-rgb), .3); }
html #cxPop .cxseg .cxbtn:hover { background: rgba(var(--acc-rgb), .16); color: var(--ink); }
html #cxPop .cxseg .cxbtn.on { background: rgba(var(--acc-rgb), .34); color: var(--ink); box-shadow: inset 0 -2px 0 var(--acc); }
#cxPop .cxseg { margin-top: 8px; } #cxPop .cxmh + .cxseg { margin-top: 0; }
#cxPop .cxrep { display: flex; gap: 4px; margin-top: 8px; } #cxPop .cxrep .cxseg { flex: 1; margin: 0; } #cxPop .cxrep .cxrow { flex: none; }
#cxPop .cxdt .cxin { padding: 4px 6px; font-size: 11.5px; } #cxPop .cxdt .cxin[type=time] { flex: 0 0 96px; }
#cxPop .cxin::-webkit-calendar-picker-indicator { filter: invert(.8); opacity: .65; cursor: pointer; } #cxPop .cxin::-webkit-calendar-picker-indicator:hover { opacity: 1; }
#cxPop .cxrow { font-size: 10.5px; padding: 4px 5px; gap: 5px; }
html #cxPop .cxin { border-radius: 3px; border-color: rgba(var(--acc-rgb), .42); background: linear-gradient(180deg, rgba(var(--acc-rgb), .12), rgba(0, 0, 0, .34)); box-shadow: inset 0 1px 0 rgba(var(--acc-rgb), .12); }
html #cxPop .cxin:focus { border-color: var(--acc); background: linear-gradient(180deg, rgba(var(--acc-rgb), .2), rgba(0, 0, 0, .3)); }
#cxPop .cxin::-webkit-datetime-edit-fields-wrapper { padding: 0; } #cxPop .cxin::-webkit-datetime-edit { color: var(--ink); }
#cxPop .cxnext { display: flex; flex-direction: column; gap: 1px; margin-top: 8px; padding: 5px 8px; border-left: 2px solid var(--acc); background: linear-gradient(90deg, rgba(var(--acc-rgb), .18), transparent); }
#cxPop .cxnext span { font-size: 10px; letter-spacing: .14em; text-transform: uppercase; color: var(--acc); }
#cxPop .cxnext b { font-size: 13px; color: var(--ink); word-break: break-word; }
#cxPop .cxsw { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
#cxPop .cxrow { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 4px 6px; font-size: 11px; text-align: left; color: var(--ink-dim); background: rgba(0, 0, 0, .18); border: 1px solid rgba(var(--acc-rgb), .22); border-radius: 3px; }
#cxPop .cxrow span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#cxPop .cxrow i { flex: none; width: 7px; height: 7px; border: 1px solid rgba(var(--acc-rgb), .6); transform: rotate(45deg); }
#cxPop .cxrow:hover { border-color: rgba(var(--acc-rgb), .6); color: var(--ink); }
#cxPop .cxrow.on { color: var(--ink); border-color: rgba(var(--acc-rgb), .55); background: rgba(var(--acc-rgb), .14); }
#cxPop .cxrow.on i { background: var(--acc); border-color: var(--acc); box-shadow: 0 0 6px rgba(var(--acc-rgb), .8); }
#cxPop .cxhl { max-height: 76px; overflow-y: auto; margin-top: 6px; font-size: 11px; line-height: 1.5; color: var(--ink-dim); word-break: break-word; } #cxPop .cxhl b { color: var(--ink); font-weight: 600; }
@keyframes cxmq { 0%, 12% { transform: translateX(0); } 88%, 100% { transform: translateX(var(--mq, -60px)); } }
.cxChip.ping { animation: cxping 1.1s ease-in-out infinite; }
@keyframes cxping { 50% { box-shadow: 0 0 0 2px rgba(var(--acc2-rgb), .85), 0 0 18px rgba(var(--acc2-rgb), .6); } }
.cxChip.live::before { animation: cxlive 1.6s ease-in-out infinite; }
@keyframes cxlive { 50% { opacity: .25; } }
#cxPop { position: absolute; z-index: 46; width: 262px; box-sizing: border-box; display: none; padding: 9px 12px 11px; border-radius: 10px; color: var(--ink); font-size: 12.5px; line-height: 1.4;
  border: 1px solid rgba(var(--acc-rgb), .55); background: linear-gradient(155deg, rgba(var(--pt), .985), rgba(var(--pb), .995));
  box-shadow: 0 14px 36px rgba(0, 0, 0, .55), 0 0 24px -6px var(--glow); max-height: calc(100vh - 28px); overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: rgba(160, 200, 255, .3) transparent; }
#cxPop.open { display: block; animation: cxin .18s ease-out; }
@keyframes cxin { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: none; } }
#cxPop .cxh { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; padding-bottom: 6px; border-bottom: 1px solid rgba(var(--acc-rgb), .25); }
#cxPop .cxh b { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--acc); }
#cxPop .cxh span { flex: 1; font-size: 11px; color: var(--ink-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: right; }
#cxPop button { font: inherit; color: inherit; cursor: pointer; }
#cxPop .cxx { background: none; border: 0; padding: 0 3px; font-size: 11px; color: var(--ink-dim); opacity: .75; }
#cxPop .cxx:hover { opacity: 1; color: var(--danger); }
#cxPop .cxi { display: flex; align-items: flex-start; gap: 7px; padding: 4px 0; border-bottom: 1px dashed rgba(var(--acc-rgb), .14); }
#cxPop .cxi .tx { flex: 1; word-break: break-word; }
#cxPop .cxi .tx em { display: block; font-style: normal; font-size: 10.5px; color: var(--ink-dim); }
#cxPop .cxi .tx em.od { color: var(--danger); }
#cxPop .cxi[draggable] { cursor: grab; } #cxPop .cxi .tx[data-act="ted"] { cursor: text; }
#cxPop .cxq { gap: 5px; } #cxPop .cxq .cxbtn { padding: 2px 8px; font-size: 11px; }
#cxPop .cxpg { height: 4px; margin: -2px 0 7px; border-radius: 2px; background: rgba(var(--acc-rgb), .12); overflow: hidden; } #cxPop .cxpg u { display: block; height: 100%; text-decoration: none; background: linear-gradient(90deg, var(--acc), var(--acc-2)); transition: width .3s; }
#cxPop .cxtg { display: inline-block; margin-left: 5px; padding: 0 6px; border-radius: 8px; font-size: 10px; line-height: 15px; color: var(--acc); background: rgba(var(--acc-rgb), .16); cursor: pointer; } #cxPop .cxtg:hover, #cxPop .cxtg.on { background: var(--acc); color: #111; }
#cxPop .cxsub { padding-left: 22px; margin-top: 0; } #cxPop .cxf.cxsub { margin-top: 3px; }
#cxPop .cxsb { display: inline-block; margin-left: 5px; padding: 0 6px; border-radius: 8px; font-size: 10px; line-height: 15px; color: var(--ink-dim); background: rgba(255, 255, 255, .08); cursor: pointer; } #cxPop .cxsb.on { color: var(--acc); background: rgba(var(--acc-rgb), .2); }
#cxPop .cxz { flex: none; padding: 1px 7px; font-size: 10.5px; align-self: center; }
#cxPop .cxi.drg { opacity: .35; } #cxPop .cxi.ovt { box-shadow: 0 -2px 0 0 var(--acc); } #cxPop .cxi.ovb { box-shadow: 0 2px 0 0 var(--acc); }
#cxPop .cxi.dn .tx { text-decoration: line-through; opacity: .5; }
#cxPop .cxi .tm { min-width: 38px; font-weight: 700; color: var(--acc); font-variant-numeric: tabular-nums; }
#cxPop .cxk { flex: none; width: 15px; height: 15px; margin-top: 2px; padding: 0; border-radius: 4px; border: 1px solid rgba(var(--acc-rgb), .7); background: rgba(var(--acc-rgb), .08); font-size: 10px; line-height: 13px; color: var(--acc); }
#cxPop .cxg { margin: 8px 0 2px; font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: var(--ink-dim); }
#cxPop .cxe { padding: 8px 0; color: var(--ink-dim); font-size: 12px; }
#cxPop .cxf { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
#cxPop .cxin { flex: 1; min-width: 0; box-sizing: border-box; padding: 5px 8px; border-radius: 6px; font: inherit; font-size: 12px; color: var(--ink); background: rgba(0, 0, 0, .28); border: 1px solid rgba(var(--acc-rgb), .35); outline: none; color-scheme: dark; user-select: text; }
#cxPop .cxin:focus { border-color: var(--acc); box-shadow: 0 0 0 2px rgba(var(--acc-rgb), .2); }
#cxPop .cxbtn { padding: 4px 10px; border-radius: 999px; font-size: 11.5px; background: rgba(var(--acc-rgb), .14); border: 1px solid rgba(var(--acc-rgb), .5); }
#cxPop .cxbtn:hover { background: rgba(var(--acc-rgb), .3); }
#cxPop .cxbtn.on { background: rgba(var(--acc-rgb), .38); border-color: var(--acc); }
#cxPop .cxbig { display: flex; align-items: center; gap: 10px; margin: 2px 0 4px; }
#cxPop .cxbig .ic { font-size: 30px; line-height: 1; }
#cxPop .cxbig b { font-size: 28px; font-weight: 700; }
#cxPop .cxbig .ds { font-size: 12px; color: var(--ink-dim); }
#cxPop .cxr { display: flex; justify-content: space-between; gap: 6px; font-size: 11px; color: var(--ink-dim); }
#cxPop .cxd { display: grid; grid-template-columns: repeat(auto-fit, minmax(42px, 1fr)); gap: 4px; margin-top: 8px; text-align: center; font-size: 10.5px; }
#cxPop .cxd div { padding: 4px 0; border-radius: 6px; background: rgba(var(--acc-rgb), .08); }
#cxPop .cxd i { display: block; font-style: normal; font-size: 15px; }
#cxPop .cxd small { display: block; color: var(--ink-dim); font-size: 9.5px; }
#cxPop .cxs { margin-top: 6px; font-size: 10px; line-height: 1.35; color: var(--ink-dim); opacity: .8; }
#cxPop .cxm { margin: 2px 0 6px; } #cxPop .cxm b { display: block; font-size: 14px; word-break: break-word; } #cxPop .cxm span { color: var(--ink-dim); font-size: 11.5px; }
#cxPop .cxc { display: flex; justify-content: center; gap: 8px; margin: 6px 0; } #cxPop .cxc .cxbtn { min-width: 38px; font-size: 14px; }
#cxPop .cxbar { display: flex; align-items: center; gap: 6px; margin: 3px 0; font-size: 11px; } #cxPop .cxbar > span:first-child { width: 62px; color: var(--ink-dim); }
#cxPop .cxbar i { display: block; flex: 1; height: 6px; border-radius: 3px; background: rgba(var(--acc-rgb), .12); overflow: hidden; } #cxPop .cxbar i u { display: block; height: 100%; background: linear-gradient(90deg, var(--acc), var(--acc-2)); text-decoration: none; }
@media (prefers-reduced-motion: reduce) { .cxChip, #cxPop.open { animation: none !important; transition: none; } .cxChip .b.mq > span { animation: none; } }
`;

// ---------- v215: Penyimpanan dan jaringan (kartu 'sys') ----------
// Angka dari main.js (ctx-sys): sisa / total tiap drive dan waktu sambung ke server Iris lokal + 1.1.1.1:443. Dibaca tiap 30 dtk selama kartu tampil, dan sekali tiap kartu dibuka. Tidak ada data yang dikirim.
let sysInfo = null, sysAt = 0, sysBusy = false;
function fmtB(n) { if (!(n >= 0)) return '?'; const g = n / 1073741824; return g >= 1000 ? (g / 1024).toFixed(1) + 'T' : g >= 100 ? Math.round(g) + 'G' : g.toFixed(g >= 10 ? 0 : 1) + 'G'; }
async function refreshSys() {
  if (sysBusy) return; sysBusy = true;
  try { if (!window.companion || typeof window.companion.ctxSys !== 'function') return; const r = await window.companion.ctxSys({ drives: S.drives }); if (r && r.ok) { sysInfo = r; sysAt = Date.now(); } } catch { /* abaikan */ }
  finally { sysBusy = false; }
  try { tick(true); if (popW === 'sys' && pop.classList.contains('open') && !popBusy) renderPop(false); } catch { /* abaikan */ }
}
const lowDisk = (d) => d.total > 0 && (d.free / d.total < 0.1 || d.free < 10 * 1073741824);
const batShow = () => !!(bat && S.battery !== false && !(bat.charging && bat.level >= 1));
// ---------- chip ----------
const chip = (w, a1, a2, b, tip, cls) => '<div class="cxChip' + (cls ? ' ' + cls : '') + (pingW === w && Date.now() < pingUntil ? ' ping' : '') + '" data-w="' + w + '" title="' + esc(tip || '') + '"><div class="a"><span>' + a1 + '</span><span class="r">' + a2 + '</span></div><div class="b">' + b + '</div></div>';
function railHtml() {
  if (!S.rail) return '';
  const now = Date.now(), d = new Date(now), out = [];
  if (S.w.clock) {
    const c = S.clk, w = c.wx ? wxNow() : null, [ic, ds] = w ? WX(w.code, w.day) : ['', ''];
    const dt = c.date ? HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] : '', bt = dt + (w ? (dt ? ' · ' : '') + ds : '');
    out.push(chip('clock', c.h12 ? hh12(now) : hhmm(now), w ? ic + ' ' + deg(w.t) : '', esc(bt || (S.place ? 'cuaca belum tersedia' : 'klik untuk atur kota')), S.place ? 'Cuaca ' + S.place : 'Klik untuk atur kota'));
  }
  if (S.w.next) {
    const e = nextEvent(now);
    if (e) {
      const live = e.at <= now, same = startOfDay(e.at) === startOfDay(now);
      out.push(chip('next', '⏰ ' + (same || live ? '' : (dayLabel(e.at, now) === 'Besok' ? 'Besok' : HARI[new Date(e.at).getDay()]) + ' ') + hhmm(e.at), live ? 'berlangsung' : (S.nxt.count ? dur(e.at - now) : ''), esc(e.title), 'Agenda berikutnya'));
    } else if (!S.nxt.hideEmpty) out.push(chip('next', '⏰ Agenda', '', 'kosong · klik untuk tambah', 'Belum ada agenda'));
  }
  if (S.w.todo) {
    const open = sortTodos().filter((t) => !t.done), done = S.todos.length - open.length, od = open.some((t) => t.due && t.due < now);
    if (!(S.tdo.hideEmpty && !open.length)) out.push(chip('todo', '☑ ' + (S.tdo.openN ? open.length + ' belum' : done + '/' + S.todos.length), od && S.tdo.overdue ? '<span style="color:var(--danger)">lewat</span>' : '', open[0] ? esc(open[0].t) : (S.todos.length ? 'semua selesai 🎉' : 'kosong · klik untuk tambah'), 'Tugas'));
  }
  if (S.media && S.w.music && !(S.mus.hideEmpty && !media) && !(S.mus.hidePaused && media && !mediaPlaying())) {
    const pl = mediaPlaying(), mt = media ? (media.t || '?') + (S.mus.artist && media.a ? ' — ' + media.a : '') : '';
    out.push(chip('music', '♪', media ? (pl ? '▶' : '⏸') : '—', media ? '<span>' + esc(mt) + '</span>' : (mediaSeen ? 'tidak ada lagu' : 'membaca…'), 'Sedang diputar', pl ? 'live' : '').replace('class="b"', 'class="b' + (media && S.mus.scroll ? ' mq' : '') + '"'));
  }
  if (S.w.sys) {
    const I = sysInfo, ds = I && I.disks ? I.disks : [];
    if (!I) out.push(chip('sys', '💾 Sistem', '', 'membaca…', 'Penyimpanan dan jaringan'));
    else if (!ds.length) out.push(chip('sys', '💾 Sistem', I.net && I.net.internet != null ? I.net.internet + 'ms' : 'offline', I.statfs === false ? 'drive tidak terbaca' : 'drive tidak terbaca · klik', 'Penyimpanan dan jaringan'));
    else {
      const lo = ds.slice().sort((x, y) => x.free / x.total - y.free / y.total)[0], bad = lowDisk(lo), net = I.net || {};
      out.push(chip('sys', (bad ? '<span style="color:var(--danger)">' : '<span>') + '💾 ' + esc(lo.d) + ' ' + fmtB(lo.free) + '</span>', batShow() ? (bat.charging ? '⚡' : '🔋') + Math.round(bat.level * 100) + '%' : (net.internet != null ? net.internet + 'ms' : 'offline'),
        esc(ds.map((x) => x.d + fmtB(x.free)).join(' ')) + ' · ' + (net.internet != null ? 'net ok' : 'net putus'), 'Penyimpanan dan jaringan'));
    }
  }
  if (S.appTrack && S.w.app) {
    const c = run.cat ? CAT_LABEL[run.cat] : (curApp ? (catOf(curApp) || {}).label : '');
    const tot = Object.values(S.appTime.day === dayKey() ? S.appTime.cats : {}).reduce((x, y) => x + y, 0);
    out.push(chip('app', esc(c || 'Aplikasi'), run.cat ? dur(run.secs * 1000) : '', 'hari ini ' + dur(tot * 1000), 'Jenis aplikasi yang sedang dipakai (hanya nama program)'));
  }
  return out.join('');
}
// v197: satu gambar latar membentang di seluruh tumpukan kartu (tema bsod / bsodgelap memakainya lewat --bw, --bh, --bp; tema lain mengabaikan variabel ini).
// Ukuran gambar = selebar rail (rasio potongan 300x493), diperbesar bila rail lebih tinggi; tiap kartu menggeser gambar sebesar posisinya di dalam rail.
const RAIL_BG_RATIO = 493 / 300;
function railBg() {
  try {
    if (!rail) return;
    const W = rail.clientWidth, H = rail.scrollHeight;
    if (!W || !H) return;
    let bw = W, bh = W * RAIL_BG_RATIO;
    if (bh < H) { bh = H; bw = H / RAIL_BG_RATIO; }
    const bx = (W - bw) / 2;
    rail.style.setProperty('--bw', bw.toFixed(1) + 'px');
    rail.style.setProperty('--bh', bh.toFixed(1) + 'px');
    rail.querySelectorAll('.cxChip').forEach((c) => c.style.setProperty('--bp', (bx - c.offsetLeft).toFixed(1) + 'px ' + (-c.offsetTop).toFixed(1) + 'px'));
  } catch { /* abaikan */ }
}
function tick(force) {
  if (!rail) return;
  rail.dataset.mqs = S.mus.spd;   // kecepatan gulir judul (CSS)
  const h = railHtml();
  if (force || h !== lastSig) {
    lastSig = h; rail.innerHTML = h;
    rail.querySelectorAll('.b.mq').forEach((b) => { const s = b.firstElementChild; if (s) { const over = s.scrollWidth - b.clientWidth; if (over > 4) b.style.setProperty('--mq', -(over + 22) + 'px'); else { b.classList.remove('mq'); s.style.animation = 'none'; } } });
    railBg();
  }
  if (popW && pop.classList.contains('open') && !pop.contains(document.activeElement) && !popBusy) renderPop(false);
}

// ---------- tata letak ----------
function railPlace() {
  if (!rail) return;
  try {
    const ch = A.gid('char'); if (!ch) return;
    const r = ch.getBoundingClientRect(), W = window.innerWidth;
    rail.classList.remove('cxoff', 'cxtight'); rail.style.maxHeight = ''; rail.style.overflow = '';   // v183: reset batas tinggi
    // v176: kartu tetap tampil saat panel /chrome terbuka (dulu disembunyikan); digeser ke kanan panel lewat --webx di bawah
    // v175: sisi kiri = di kiri karakter, DIHITUNG dari kotak karakter (bukan tetap 10px dari tepi jendela). Jendela sengaja dibiarkan lebar setelah panel /chrome ditutup (main.js webIdleWide),
    // jadi dulu kartu tertinggal jauh di kiri sampai jendela menyempit. Jendela sempit: r.left = 108, hasilnya tetap 10 seperti sebelumnya.
    const webx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--webx')) || 0;   // lebar panel /chrome di kiri (0 bila tertutup / di kanan)
    let left = side === 'left' ? Math.max(10 + webx, r.left - 98) : Math.min(r.right + 4, W - 124), top = Math.max(14, r.top + 100);
    // v182 (by: KangJiho): menu (Panel / peta pikiran) terbuka -> kartu TIDAK disembunyikan lagi, tapi digeser ke luar area menu:
    // kiri menu, lalu kiri menu versi ramping, lalu kanan menu (biasa / ramping). Tidak ada yang muat -> tetap tampil ramping di tepi jendela, di atas menu.
    rail.classList.remove('cxnarrow', 'cxover');
    const menu = A.gid('menu');
    // v191: popover Timer / Ganti baju / Pengaturan / Clipboard (.pop) menempati kolom kiri karakter yang sama dengan rel kartu, dulu kartu tertimpa. Sekarang .pop yang terbuka diperlakukan
    // seperti menu: kartu minggir (kanan karakter, atau di atas popover), tidak pernah ditimpa.
    const menuOpen = !!(menu && menu.classList.contains('open'));
    const popsOpen = POP_IDS.map((id) => A.gid(id)).filter((p) => p && p.classList.contains('open'));
    let pL = Infinity, pR = -Infinity;
    for (const p of popsOpen) { const b = p.getBoundingClientRect(); if (b.width >= 4 && b.height >= 4) { pL = Math.min(pL, b.left); pR = Math.max(pR, b.right); } }
    const hitsPop = (x, w) => pL < x + w && pR > x;
    let hideRail = false, capBottom = Infinity, anchorBottom = false;
    if (menuOpen || popsOpen.length) {
      let mL = Infinity, mR = -Infinity, mT = Infinity;
      const add = (b) => { if (b.width >= 4 && b.height >= 4) { mL = Math.min(mL, b.left); mR = Math.max(mR, b.right); mT = Math.min(mT, b.top); } };
      if (menuOpen) {
        if (menu.classList.contains('mind')) menu.querySelectorAll('.mi, .tlgrp').forEach((n) => add(n.getBoundingClientRect()));
        else add(menu.getBoundingClientRect());
      }
      for (const p of popsOpen) add(p.getBoundingClientRect());
      if (mL < mR) {
        const minL = 4 + webx, maxR = W - 4, G = 8;
        let ok = false;
        // v185: kolom kartu tidak boleh jatuh di atas badan karakter (sisi kiri / kanan kotak karakter dikurangi ~40 px margin kosong kanvas)
        // v186: kalau tidak ada tempat, margin kosong kanvas karakter dilonggarkan bertahap (40 -> 56 -> 72 -> 88 px), supaya kartu bisa masuk di samping badan karakter
        // tanpa pernah menimpa menu.
        const order = side === 'left' ? [[118, 'l'], [100, 'l'], [118, 'r'], [100, 'r']] : [[118, 'r'], [100, 'r'], [118, 'l'], [100, 'l']];
        for (const m of [40, 56, 72, 88]) {
          const chL = r.left + m, chR = r.right - m;
          for (const [w, s2] of order) {
            const x = s2 === 'l' ? mL - G - w : mR + G;
            if (x + w > chL && x < chR) continue;
            if (x >= minL && x + w <= maxR) { left = x; if (w < 118) rail.classList.add('cxnarrow'); ok = true; break; }
          }
          if (ok) break;
        }
        // v186: masih tidak ada tempat -> sembunyi sementara (tidak ditimpakan ke menu, itu jelek)
        if (!ok) {
          // v190: tidak ada kolom di samping menu -> pakai area kosong di KANAN karakter (lewati tepi kanan bar input / panel chat). Palet Ctrl+K yang terbuka dihindari: kartu turun ke bawah palet.
          let zx = r.right - 40 + G;
          for (const b of chatBoxes()) zx = Math.max(zx, b.right + G);
          if (zx >= minL && zx + 118 <= maxR && !hitsPop(zx, 118)) {
            left = zx; ok = true;
            const pe = A.gid('palette'), pb = A.gid('palBox');
            if (pe && pe.classList.contains('open') && pb) { const b = pb.getBoundingClientRect(); if (b.width > 4 && b.right > zx && b.left < zx + 118 && b.bottom > top) top = b.bottom + 8; }
          }
        }
        if (!ok) {
          // v188: panel /chrome di kiri + menu terbuka = tidak ada kolom kosong di samping menu. Dulu kartu disembunyikan; sekarang diletakkan DI ATAS menu
          // (sejajar tepi kiri menu), tingginya dipangkas lewat capBottom supaya tidak menimpa menu / badan karakter. Kalau ruang atas < 1 kartu (~40 px) baru disembunyikan.
          rail.classList.add('cxnarrow');
          const w2 = 100, x2 = Math.max(minL, Math.min(mL, maxR - w2));
          let cap = mT - 12;   // jarak tetap 12 px ke tepi atas menu
          if (x2 + w2 > r.left + 40 && x2 < r.right - 40) cap = Math.min(cap, r.top - 8);   // kolom jatuh di atas badan karakter: berhenti di atas kepala
          if (isFinite(cap) && cap - 14 >= 40) { left = x2; top = 14; capBottom = cap; anchorBottom = true; rail.classList.add('cxtight'); }
          else hideRail = true;
        }
      }
    }
    // v198 (by: KangJiho): palet Ctrl+K (z-index 9000) menimpa kartu di jalur biasa (kanan menu, v182). Dulu hanya jalur cadangan v190 yang menghindarinya,
    // jadi saat /chrome di kiri + peta pikiran + palet terbuka bersamaan, kartu "hilang" di bawah palet. Sekarang tepi bawah palet jadi lantai kartu di semua jalur.
    let floorTop = 14;
    const palE = A.gid('palette'), palB = A.gid('palBox');
    if (palE && palE.classList.contains('open') && palB) {
      const pb = palB.getBoundingClientRect(), rw = rail.offsetWidth || 118;
      if (pb.width > 4 && pb.height > 4 && pb.left < left + rw && pb.right > left) { floorTop = Math.max(floorTop, pb.bottom + 8); top = Math.max(top, floorTop); }
    }
    const sys = A.gid('sysHud');
    if (side === 'left' && sys && sys.classList.contains('open')) top = Math.max(top, sys.getBoundingClientRect().bottom + 8);
    // v192: bubble ucapan yang sedang tampil juga penghalang: kartu yang berpapasan secara horizontal turun sampai tepat di bawah bubble (bukan tertimpa). Bubble hilang sendiri, kartu kembali naik.
    if (!anchorBottom) {
      const bub = A.gid('bubble');
      if (bub && bub.classList.contains('show')) {
        const bb = bub.getBoundingClientRect(), bw = rail.offsetWidth || 118, bh = rail.offsetHeight || 0;
        if (bb.width > 4 && bb.height > 4 && bb.left < left + bw + 6 && bb.right > left - 6 && bb.bottom + 8 > top && bb.top < top + bh) top = bb.bottom + 8;
      }
    }
    // v181 (by: KangJiho): kartu tidak boleh tembus ke bawah bar input / panel chat / tepi jendela. Batas bawah = tepi atas elemen terendah-pertama yang terlihat
    // (bar, panel chat) yang berpapasan secara horizontal dengan kolom kartu. Tidak ada ruang sama sekali -> kartu disembunyikan sementara (bukan ditimpa / terpotong).
    let lim = Math.min(window.innerHeight - 8, capBottom);
    const railW = rail.offsetWidth || 118, railH = rail.offsetHeight || 0;
    for (const b of chatBoxes()) { if (b.left < left + railW && b.right > left && b.bottom > top) lim = Math.min(lim, b.top - 8); }
    if (anchorBottom) top = lim - railH;   // v189: menempel rapi di atas menu (jarak tetap), bukan menggantung di atas
    else if (top + railH > lim) top = lim - railH;
    if (top < floorTop) {   // v183: tidak ada ruang penuh: kartu TIDAK lagi disembunyikan; dipangkas (kartu teratas tetap tampil), sembunyi hanya bila < 1 kartu muat. v198: lantai = 14 px atau bawah palet
      top = floorTop; const avail = Math.floor(lim - top);
      if (avail >= 40) { rail.style.maxHeight = avail + 'px'; rail.style.overflow = 'hidden'; } else rail.classList.add('cxoff');
    }
    if (hideRail) rail.classList.add('cxoff');
    rail.style.left = Math.round(left) + 'px'; rail.style.top = Math.round(top) + 'px';
    if (popW && pop.classList.contains('open')) placePop();
  } catch { /* tata letak tidak boleh merusak overlay */ }
}
// Posisi jendela dikirim app.js (refreshDock, tiap 1 detik).
function onSide(e) { const n = e.detail ? 'right' : 'left'; if (n !== side) { side = n; railPlace(); } }

// Pemeriksaan berkala: hanya MEMBACA keadaan; tata letak dihitung ulang kalau ada yang berubah (paksa tiap ~5 detik sebagai jaring pengaman).
let railSig = '', railSkip = 0;
function railState() {
  const box = (el) => { if (!el) return '-'; const b = el.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(','); };
  const open = (id, cls) => { const el = A.gid(id); return el && el.classList.contains(cls) ? box(el) : '-'; };
  const menu = A.gid('menu'), pal = A.gid('palette');
  return [window.innerWidth, window.innerHeight, side, popW, document.documentElement.style.getPropertyValue('--webx'), box(A.gid('char')),
    rail.className, rail.style.left, rail.style.top, rail.offsetWidth, rail.scrollHeight,
    open('menu', 'open'), menu && menu.classList.contains('mind') && menu.classList.contains('open') ? Array.from(menu.querySelectorAll('.mi, .tlgrp'), box).join(';') : '-',
    POP_IDS.map((id) => open(id, 'open')).join(';'), pal && pal.classList.contains('open') ? box(A.gid('palBox')) : '-',
    open('sysHud', 'open'), open('bubble', 'show'), chatBoxes().map((b) => [b.left, b.top, b.right, b.bottom].map(Math.round).join(',')).join(';'),
    popW && pop.classList.contains('open') ? box(pop) : '-'].join('|');
}
function railTick() {
  if (!rail || document.hidden) return;
  try {
    if (railState() === railSig && ++railSkip < 10) return;
    railSkip = 0; railPlace(); railSig = railState();
  } catch { railPlace(); }
}

// ---------- kartu detail ----------
const head = (title, sub, w) => '<div class="cxh"><b>' + title + '</b><span>' + sub + '</span>' + (w ? '<button class="cxx cxgear' + (cfgOpen[w] ? ' on' : '') + '" data-act="ccfg" data-w="' + w + '" title="Pengaturan tampilan chip">⚙</button>' : '') + '<button class="cxx" data-act="close" title="Tutup">✕</button></div>';
const hideBtn = (w, lab) => '<button class="cxcfg cxhide" data-act="hide" data-w="' + w + '"><span>Sembunyikan ' + lab + '</span><i>✕</i></button>';
function vClock() {
  const w = S.wx && S.wx.data;
  let h = head('Cuaca', esc(S.place || 'kota belum diatur'), 'clock');
  if (!w) h += '<div class="cxe">' + (S.place ? 'Belum ada data cuaca. Cek koneksi internet.' : 'Atur kota dulu supaya cuaca tampil.') + '</div>';
  else {
    const [ic, ds] = WX(w.code, w.day);
    h += '<div class="cxbig"><span class="ic">' + ic + '</span><b>' + deg(w.t) + '</b><span class="ds">' + esc(ds) + '</span></div>' +
      '<div class="cxr"><span>Terasa ' + deg(w.feel) + '</span><span>Lembap ' + (w.hum == null ? '--' : Math.round(w.hum)) + '%</span><span>Angin ' + (w.wind == null ? '--' : Math.round(w.wind)) + ' km/j</span></div><div class="cxd">' +
      w.days.slice(0, 5).map((x, i) => { const p = String(x.d || '').split('-').map(Number); const nm = i === 0 ? 'Ini' : (p.length === 3 ? HARI[new Date(p[0], p[1] - 1, p[2]).getDay()] : '?'); return '<div><small>' + nm + '</small><i>' + WX(x.code)[0] + '</i>' + deg(x.hi) + '<small>' + deg(x.lo) + ' · ' + (x.rain == null ? '-' : x.rain) + '%</small></div>'; }).join('') + '</div>';
  }
  h += '<div class="cxf"><input id="cxCity" class="cxin" placeholder="Kota atau koordinat (-7.95, 110.35)" maxlength="80" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="city">Cari</button></div>' +
    '<div class="cxs">Open-Meteo · hanya nama kota / koordinat yang dikirim (koordinat juga ke OpenStreetMap untuk mencari nama tempat) · diperbarui tiap 30 menit. Koordinat: <b>lat, lon</b> (mis. -7.95, 110.35) atau derajat-menit-detik (mis. 7°57′S 110°21′E).</div>' + cfgPanel('clock') + hideBtn('clock', 'jam &amp; cuaca');
  return h;
}
function vNext() {
  const now = Date.now(), lim = evView === 'h' ? startOfDay(now) + 86400000 : now + (evView === '30' ? 31 : 8) * 86400000;
  const L = allEvents().filter((e) => evEnd(e) > now && e.at < lim).slice(0, 24), nx = nextEvent(now);
  let h = head('Agenda', L.length + ' mendatang', 'next'), last = '';
  if (nx) h += '<div class="cxnext"><span>' + (nx.at <= now ? 'Berlangsung' : 'Berikutnya · ' + relIn(nx.at - now)) + '</span><b>' + esc(nx.title) + '</b></div>';
  h += cfgSeg('evv', evView, [['h', 'Hari ini'], ['7', '7 hari'], ['30', '30 hari']]);
  if (!L.length) h += '<div class="cxe">Tidak ada agenda ' + (evView === 'h' ? 'hari ini.' : evView === '30' ? '30 hari ke depan.' : '7 hari ke depan.') + '</div>';
  for (const e of L) {
    const g = dayLabel(e.at, now);
    if (g !== last) { h += '<div class="cxg">' + esc(g) + '</div>'; last = g; }
    h += '<div class="cxi" data-id="' + esc(e.id) + '"><span class="tm">' + (e.allDay ? 'penuh' : hhmm(e.at)) + '</span><span class="tx">' + esc(e.title) + (e.ics ? '<em>kalender .ics</em>' : e.rep ? '<em>' + (e.rep === 'w' ? 'tiap minggu' : 'tiap hari') + '</em>' : '') + '</span>' + (e.ics ? '' : '<button class="cxx" data-act="evrm" title="' + (e.rep ? 'Hapus seluruh seri' : 'Hapus') + '">✕</button>') + '</div>';
  }
  const t = new Date(Math.ceil((now + 1) / 3600000) * 3600000);
  const Q = [['m30', '+30m'], ['h1', '+1 jam'], ['sore', 'Sore'], ['besok', 'Besok']], R = [['', 'Sekali'], ['d', 'Harian'], ['w', 'Mingguan']];
  h += '<div class="cxmh">Tambah agenda</div>' +
    '<div class="cxseg">' + Q.map(([k, l]) => '<button class="cxbtn" data-act="eq" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<div class="cxf cxdt"><input id="cxEd" class="cxin" type="date" value="' + esc(evDraft.date || dayKey(new Date())) + '" title="Tanggal"><input id="cxEt" class="cxin" type="time" value="' + esc(evDraft.time || pad(t.getHours()) + ':00') + '" title="Jam"></div>' +
    '<div class="cxrep">' + cfgSeg('erep', evDraft.rep, R) + '</div>' +
    '<div class="cxf"><input id="cxEn" class="cxin" placeholder="Judul agenda" maxlength="80" autocomplete="off" spellcheck="false" value="' + esc(evDraft.n) + '"><button class="cxbtn" data-act="evadd">Tambah</button></div>' +
    '<div class="cxf"><button class="cxbtn" data-act="ics">' + (S.icsName ? 'Ganti .ics' : 'Impor .ics') + '</button>' + (S.icsName ? '<button class="cxbtn" data-act="icsx">Lepas</button>' : '') + '<button class="cxbtn" data-act="ecopy" title="Salin daftar agenda yang tampil">Salin</button></div>' +
    '<div class="cxs">' + (S.icsName ? 'Kalender: ' + esc(S.icsName) + ' (' + S.ics.length + ' kejadian 30 hari, dibaca ulang tiap jam). ' : 'Impor .ics dari Google Calendar / Outlook. ') + 'Dibaca lokal, tanpa jaringan.</div>' + cfgPanel('next') + hideBtn('next', 'agenda');
  return h;
}
function syncEv() { try { const g = (q) => pop && pop.querySelector(q), d = g('#cxEd'); if (d) { const t = g('#cxEt'), n = g('#cxEn'); evDraft.date = d.value; evDraft.time = t ? t.value : evDraft.time; evDraft.n = n ? n.value : ''; } } catch { /* abaikan */ } }
function subHtml(t) {
  let h = '';
  for (const x of (t.s || [])) h += '<div class="cxi cxsub' + (x.d ? ' dn' : '') + '" data-id="' + esc(t.id) + '" data-sid="' + esc(x.id) + '"><button class="cxk" data-act="ssg" title="Selesai / belum">' + (x.d ? '✔' : '') + '</button><span class="tx">' + esc(x.t) + '</span><button class="cxx" data-act="ssr" title="Hapus subtugas">✕</button></div>';
  if ((t.s || []).length < 8) h += '<div class="cxf cxsub" data-id="' + esc(t.id) + '"><input id="cxSin" class="cxin" placeholder="+ Subtugas (Enter)" maxlength="80" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="ssa">+</button></div>';
  return h;
}
function draftSummary(d) {
  const P = [], due = draftDue(d);
  if (due) P.push('⏰ ' + dueLabel(due)); if (d.rep) P.push('🔁 ' + (d.rep === 'w' ? 'mingguan' : 'harian')); if (d.p) P.push('❗ prioritas');
  return P.join(' · ');
}
function vTodo() {
  if (tEdit && !S.todos.some((x) => x.id === tEdit.id)) tEdit = null;
  const L = sortTodos(), now = Date.now(), total = S.todos.length, done = total - L.filter((t) => !t.done).length;
  const pass = (t, f) => passFilter(t, now, f, tFilt.tag);
  const V = L.filter((t) => pass(t, tFilt.f) || (tEdit && tEdit.id === t.id));
  let h = head('Tugas', done + '/' + total + ' selesai', 'todo');
  if (total) h += '<div class="cxpg" title="' + (done === total ? 'Semua selesai' : done + ' dari ' + total) + '"><u style="width:' + Math.round(done / total * 100) + '%"></u></div>';
  if (total >= 3 || tFilt.f !== 'all' || tFilt.tag) {
    const F = [['all', 'Semua'], ['today', 'Hari ini'], ['prio', '❗'], ['late', 'Terlambat']];
    h += '<div class="cxf cxq">' + F.map(([k, l]) => '<button class="cxbtn' + (tFilt.f === k ? ' on' : '') + '" data-act="tf" data-v="' + k + '">' + l + ' ' + L.filter((t) => pass(t, k)).length + '</button>').join('') + (tFilt.tag ? '<button class="cxbtn on" data-act="ttag" data-v="" title="Lepas filter label">#' + esc(tFilt.tag) + ' ✕</button>' : '') + '</div>';
  }
  if (!total) h += '<div class="cxe">Belum ada tugas.</div>';
  else if (!V.length) h += '<div class="cxe">Tidak ada tugas di filter ini.</div>';
  const grp = S.todoSort !== 'manual' && V.length >= 4, GL = ['Terlambat', 'Hari ini', 'Besok', 'Nanti', 'Tanpa tenggat', 'Selesai'];
  let lastG = -1;
  for (const t of V) {
    if (grp) { const g = t.done ? 5 : dueBucket(t, now); if (g !== lastG) { h += '<div class="cxg">' + GL[g] + '</div>'; lastG = g; } }
    if (tEdit && tEdit.id === t.id) {
      h += '<div class="cxi" data-id="' + esc(t.id) + '"><input id="cxTed" class="cxin" value="' + esc(tEdit.text) + '" maxlength="150" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="tsave" title="Simpan (Enter)">✔</button><button class="cxx" data-act="tcancel" title="Batal (Esc)">✕</button></div>' + ctlHtml(tEdit.draft, true) + subHtml(t);
      continue;
    }
    const tags = (t.g || []).map((w) => '<span class="cxtg' + (tFilt.tag === w ? ' on' : '') + '" data-act="ttag" data-v="' + esc(w) + '" title="Saring label">#' + esc(w) + '</span>').join('');
    const sc = subCount(t), sb = sc[1] ? '<span class="cxsb' + (tOpen.has(t.id) ? ' on' : '') + '" data-act="tsx" title="Tampilkan / sembunyikan subtugas">☑ ' + sc[0] + '/' + sc[1] + '</span>' : '';
    h += '<div class="cxi' + (t.done ? ' dn' : '') + '" data-id="' + esc(t.id) + '" draggable="true"><button class="cxk" data-act="tg" title="Selesai / belum">' + (t.done ? '✔' : '') + '</button><span class="tx" data-act="ted" title="Klik untuk edit, seret untuk pindah">' + (t.p ? '❗ ' : '') + esc(t.t) + tags + sb + (t.n ? '<em>📝 ' + esc(t.n) + '</em>' : '') + (t.due ? '<em class="' + (!t.done && t.due < now ? 'od' : '') + '">⏰ ' + esc(dueLabel(t.due)) + (t.rep ? ' · 🔁 ' + repLabel(t) : '') + '</em>' : '') + '</span><button class="cxx" data-act="tpr" title="Prioritas">' + (t.p ? '❗' : '☆') + '</button>' + (!t.done && t.due && t.due < now + 5 * 60000 ? '<button class="cxbtn cxz" data-act="tsnz" title="Tunda 10 menit">+10m</button>' : '') + '<button class="cxx" data-act="rm" title="Hapus">✕</button></div>' + (tOpen.has(t.id) ? subHtml(t) : '');
  }
  if (!tEdit) {
    const has = !!(draftDue(tDraft) || tDraft.rep || tDraft.p);
    h += '<div class="cxf"><input id="cxTin" class="cxin" placeholder="Tambah tugas… (#label)" maxlength="150" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="tadd">Tambah</button><button class="cxbtn' + (tOpt ? ' on' : '') + '" data-act="topt" title="Tenggat, ulang, prioritas">Tenggat' + (has && !tOpt ? ' •' : '') + '</button></div>';
    if (tOpt) h += ctlHtml(tDraft); else if (has) h += '<div class="cxs">Akan dibuat: ' + draftSummary(tDraft) + '</div>';
  }
  const row = [];
  if (total > 1) row.push('<button class="cxbtn" data-act="tsort" title="Ganti cara mengurutkan">↕ Urut: ' + (S.todoSort === 'manual' ? 'manual' : 'tenggat') + '</button>');
  if (total) row.push('<button class="cxbtn" data-act="tcopy" title="Salin daftar sebagai teks">📋 Salin</button>');
  if (done) row.push('<button class="cxbtn" data-act="clrdone">Hapus yang selesai</button>');
  if (undoable()) row.push('<button class="cxbtn" data-act="tundo" title="Kembalikan hapusan terakhir">↶ Pulihkan (' + delBuf.items.length + ')</button>');
  if (row.length) h += '<div class="cxf">' + row.join('') + '</div>';
  if (total > 1) h += '<div class="cxs">Klik teks untuk edit, ☆ = prioritas, klik #label untuk menyaring, seret baris untuk urutan manual.</div>';
  return h + cfgPanel('todo') + hideBtn('todo', 'tugas');
}
function ctlHtml(d, editing) {   // pilihan cepat: tenggat (segmen + tanggal / jam), ulang, prioritas
  const Q = [['m30', '+30m'], ['h1', '+1 jam'], ['sore', 'Sore'], ['besok', 'Besok']], R = [['', 'Sekali'], ['d', 'Harian'], ['w', 'Mingguan']];
  return (editing ? '<div class="cxf"><input id="cxNn" class="cxin" placeholder="Catatan (opsional)" maxlength="200" value="' + esc(d.n || '') + '" autocomplete="off" spellcheck="false"></div>' : '') +
    '<div class="cxseg">' + Q.map(([k, l]) => '<button class="cxbtn" data-act="tq" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<div class="cxf cxdt"><input id="cxDd" class="cxin" type="date" value="' + esc(d.date) + '" title="Tanggal tenggat"><input id="cxDt" class="cxin" type="time" value="' + esc(d.time) + '" title="Jam tenggat">' + (d.date || d.time ? '<button class="cxx" data-act="tq" data-k="none" title="Tanpa tenggat">✕</button>' : '') + '</div>' +
    '<div class="cxrep">' + cfgSeg('trep', d.rep, R) + '<button class="cxrow' + (d.p ? ' on' : '') + '" data-act="tp" title="Tandai prioritas"><i></i><span>Prioritas</span></button></div>' +
    '<div class="cxs">Tanggal saja = 09:00, jam saja = hari ini. Di teks juga bisa: <b>!14:30</b>, <b>tiap hari</b>, <b>!!</b>, <b>#label</b>.</div>';
}
const cfgBtns = (g, defs) => '<div class=\"cxsw\">' + defs.map(([k, l, tip]) => '<button class=\"cxrow' + (S[g][k] ? ' on' : '') + '\" data-act=\"cset\" data-g=\"' + g + '\" data-k=\"' + k + '\" title=\"' + esc(tip || l) + '\"><i></i><span>' + esc(l) + '</span></button>').join('') + '</div>';
const cfgSeg = (act, cur, defs) => '<div class=\"cxseg\">' + defs.map(([v, l]) => '<button class=\"cxbtn' + (cur === v ? ' on' : '') + '\" data-act=\"' + act + '\" data-v=\"' + v + '\">' + l + '</button>').join('') + '</div>';
const CFG_UI = {   // [judul bagian, kunci, [[kunci, label pendek, keterangan]]] untuk kartu selain lagu
  clock: [['Chip jam', 'clk', [['h12', 'Format 12 jam'], ['date', 'Tanggal'], ['wx', 'Cuaca'], ['fahr', 'Fahrenheit']]]],
  next: [['Chip agenda', 'nxt', [['hideEmpty', 'Auto-sembunyi', 'Sembunyi bila kosong'], ['count', 'Hitung mundur']]]],
  todo: [['Chip tugas', 'tdo', [['hideEmpty', 'Auto-sembunyi', 'Sembunyi bila tak ada tugas'], ['openN', 'Hitung sisa', 'Hitung yang belum selesai'], ['overdue', 'Tanda terlambat', 'Tanda lewat tenggat']]]],
};
function cfgPanel(w) {
  if (!cfgOpen[w]) return '';
  let h = '<div class="cxcfgh">Tampilan chip</div>';
  if (w === 'music') {
    const M = S.mus, same = (p) => Object.keys(p).every((k) => !!M[k] === p[k]);
    h += '<div class=\"cxmh\">Preset</div>' + cfgSeg('mpre', Object.keys(MUS_PRE).find((n) => same(MUS_PRE[n])), Object.keys(MUS_PRE).map((n) => [n, n.charAt(0).toUpperCase() + n.slice(1)])) +
      '<div class=\"cxmh\">Kecepatan gulir</div>' + cfgSeg('mspd', M.spd, [['lambat', 'Lambat'], ['normal', 'Normal'], ['cepat', 'Cepat']]) +
      '<div class=\"cxmh\">Chip lagu</div>' + cfgBtns('mus', [['scroll', 'Judul bergulir'], ['artist', 'Artis'], ['hideEmpty', 'Auto-sembunyi', 'Sembunyi bila kosong'], ['hidePaused', 'Sembunyi jeda', 'Sembunyi bila dijeda']]) +
      '<div class=\"cxmh\">Lainnya</div>' + cfgBtns('mus', [['player', 'Nama pemutar', 'Tampilkan nama pemutar di kartu'], ['remark', 'Komentar lagu', 'Iris berkomentar saat ada lagu baru'], ['hist', 'Riwayat lagu', 'Simpan 10 lagu terakhir di komputer ini; dihapus saat dimatikan'], ['micPause', 'Jeda saat mic', 'Kirim tombol putar/jeda bila lagu sedang diputar, lanjut setelah rekaman']]);
    if (M.hist) {
      h += '<div class=\"cxhl\">' + (M.log.length ? M.log.map((x, i) => (i + 1) + '. <b>' + esc(x.t) + '</b>' + (x.a ? ' — ' + esc(x.a) : '') + ' · ' + hhmm(x.at)).join('<br>') : 'Riwayat masih kosong.') + '</div>' +
        (M.log.length ? '<div class=\"cxf cxq\"><button class=\"cxbtn\" data-act=\"mhx\">Hapus riwayat</button></div>' : '');
    }
    h += '<div class=\"cxs\">Chip yang disembunyikan tetap bisa dibuka lewat /lagu. Arahkan kursor ke pengaturan untuk keterangan.</div>';
  } else {
    for (const [t, g, defs] of CFG_UI[w] || []) h += '<div class="cxmh">' + t + '</div>' + cfgBtns(g, defs);
    h += '<div class="cxs">Hanya mengubah chip; yang disembunyikan tetap bisa dibuka lewat /cuaca, /agenda, /todo.</div>';
  }
  return h;
}
function vMusic() {
  const pl = mediaPlaying(), M = S.mus;
  let h = head('Lagu', media ? (pl ? 'sedang diputar' : 'dijeda') : 'kosong', 'music');
  h += media ? '<div class="cxm"><b>' + esc(media.t || 'Tanpa judul') + '</b><span>' + esc(media.a || '') + '</span>' + (M.player && media.p ? '<span style="display:block">via ' + esc(media.p) + '</span>' : '') + '</div>' : '<div class="cxe">' + (probeErr ? esc(probeErr) : (mediaSeen ? 'Tidak ada lagu yang sedang diputar.' : 'Membaca sesi media Windows…')) + '</div>';
  h += '<div class="cxc"><button class="cxbtn" data-act="mk" data-k="prev" title="Sebelumnya">⏮</button><button class="cxbtn" data-act="mk" data-k="playpause" title="Putar / jeda">' + (pl ? '⏸' : '▶') + '</button><button class="cxbtn" data-act="mk" data-k="next" title="Berikutnya">⏭</button>' + (media ? '<button class="cxbtn" data-act="mcopy" title="Salin judul dan artis">📋</button>' : '') + '</div>' +
    '<div class="cxs">Judul dan artis dibaca dari kontrol media Windows (Spotify, YouTube di browser, dll.). Tombol memakai tombol media sistem.</div>';
  return h + cfgPanel('music') + hideBtn('music', 'lagu');
}
function vApp() {
  const T = S.appTime.day === dayKey() ? S.appTime.cats : {}, ent = Object.entries(T).sort((a, b) => b[1] - a[1]), mx = ent.length ? ent[0][1] : 1;
  let h = head('Aplikasi', curApp ? esc((catOf(curApp) || { label: '-' }).label) : '...');
  h += ent.length ? ent.map(([k, v]) => '<div class="cxbar"><span>' + esc(CAT_LABEL[k] || k) + '</span><i><u style="width:' + Math.max(4, Math.round(100 * v / mx)) + '%"></u></i><span>' + dur(v * 1000) + '</span></div>').join('') : '<div class="cxe">Belum ada catatan hari ini.</div>';
  h += '<div class="cxf"><button class="cxbtn" data-act="appreset">Reset hari ini</button><button class="cxbtn" data-act="appoff">Matikan pelacak</button></div>' +
    '<div class="cxs">Hanya NAMA PROGRAM yang dibaca (mis. "chrome"), tidak ada judul jendela atau isi layar, dan tidak dikirim ke mana pun. Dipakai untuk nudge istirahat.</div>' + hideBtn('app', 'chip ini');
  return h;
}
function vSys() {
  const I = sysInfo, ds = I && I.disks ? I.disks : [], net = (I && I.net) || {}, cs = (A.conn && A.conn()) || null;
  let h = head('Sistem', sysAt ? 'diperbarui ' + hhmm(sysAt) : 'membaca…');
  h += '<div class="cxg">Penyimpanan</div>';
  if (!I) h += '<div class="cxe">Membaca drive…</div>';
  else if (!ds.length) h += '<div class="cxe">' + (I.statfs === false ? 'Versi Electron ini belum bisa membaca ruang drive.' : 'Drive tidak terbaca. Atur dengan /konteks disk C Z.') + '</div>';
  else h += ds.map((x) => { const used = x.total > 0 ? Math.round(100 * (1 - x.free / x.total)) : 0; return '<div class="cxbar" title="Total ' + fmtB(x.total) + '"><span>' + esc(x.d) + '</span><i><u style="width:' + Math.max(3, used) + '%' + (lowDisk(x) ? ';background:var(--danger)' : '') + '"></u></i><span' + (lowDisk(x) ? ' style="color:var(--danger)"' : '') + '>sisa ' + fmtB(x.free) + '</span></div>'; }).join('');
  h += '<div class="cxg">Jaringan</div>';
  const ms = (v) => (v == null ? '<span style="color:var(--danger)">tidak menjawab</span>' : v + ' ms');
  h += I ? '<div class="cxr"><span>Server Iris (lokal)</span><span>' + ms(net.server) + '</span></div><div class="cxr"><span>Internet (1.1.1.1)</span><span>' + ms(net.internet) + '</span></div>' : '';
  if (cs) { const L = { ok: '✅ aktif', warn: '⚠ bermasalah', down: '❌ mati' }; h += [['voicevox', 'VOICEVOX'], ['ninerouter', '9Router'], ['hermes', 'Hermes']].map(([k, n]) => '<div class="cxr"><span>' + n + '</span><span>' + (L[cs[k]] || '—') + '</span></div>').join(''); }
  if (bat) h += '<div class="cxg">Baterai</div><div class="cxr"><span>' + (bat.charging ? 'Mengisi' : 'Memakai baterai') + '</span><span>' + Math.round(bat.level * 100) + '%</span></div>';
  h += '<div class="cxf"><button class="cxbtn" data-act="sysr">Perbarui</button></div>' +
    '<div class="cxs">Hanya angka: ruang drive dan waktu sambung ke server Iris lokal serta 1.1.1.1. Tidak ada isi drive yang dibaca dan tidak ada data yang dikirim. Pilih drive: /konteks disk C Z (auto = C + drive aplikasi).</div>' + hideBtn('sys', 'chip ini');
  return h;
}
const VIEWS = { clock: vClock, next: vNext, todo: vTodo, music: vMusic, sys: vSys, app: vApp };
function renderPop(focus) {
  if (!popW || !VIEWS[popW]) return;
  const keep = {};
  pop.querySelectorAll('input').forEach((i) => { if (i.id) keep[i.id] = i.value; });
  pop.innerHTML = VIEWS[popW]();
  for (const [id, v] of Object.entries(keep)) { const el = pop.querySelector('#' + id); if (el && v && el.type !== 'time' && el.type !== 'date') el.value = v; }
  if (focus) { const f = pop.querySelector('#cxTed, #cxTin, #cxEn, #cxCity'); if (f) setTimeout(() => { try { f.focus(); if (f.id === 'cxTed') f.select(); } catch { /* abaikan */ } }, 30); }
  placePop();
}
const POP_IDS = ['setPop', 'timerPop', 'outfitPop', 'clipPop'];   // v191: popover app.js (.pop) yang berebut kolom kiri karakter dengan rel kartu
const BODY_M = 80;   // v191: tepi transparan kotak karakter (px) di tiap sisi; badan / rambut ada di antara r.left + BODY_M dan r.right - BODY_M
function placePop() {
  const c = rail.querySelector('[data-w="' + popW + '"]'), rr = rail.getBoundingClientRect(), H = window.innerHeight, W = window.innerWidth;
  // v191: kartu detail (cuaca dll.) dulu mulai dari tepi rel dan lebarnya 262 px, jadi menimpa badan karakter. Sekarang diletakkan di sisi yang bebas dari badan:
  // kiri badan kalau muat, kalau tidak kanan badan; masih tidak muat -> dipersempit ke sisi yang lebih lapang (isi membungkus).
  pop.style.width = '';
  const pw = pop.offsetWidth || 262;
  let left = Math.max(6, Math.min(rr.left, W - pw - 8)), width = 0;
  try {
    const ch = A.gid('char');
    if (ch) {
      const r = ch.getBoundingClientRect(), G = 8;
      const webx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--webx')) || 0;
      const minL = 6 + webx, maxR = W - 6, bL = r.left + BODY_M, bR = r.right - BODY_M;
      const leftX = rr.left + pw <= bL - G ? rr.left : bL - G - pw;   // di kiri badan, secepat mungkin dekat rel
      const rightX = bR + G;
      const canL = leftX >= minL, canR = rightX + pw <= maxR;
      if (side === 'left' ? canL : !canR && canL) left = leftX;
      else if (canR) left = rightX;
      else if (canL) left = leftX;
      else {
        const roomL = bL - G - minL, roomR = maxR - rightX, room = Math.max(roomL, roomR);
        if (room >= 150) { width = Math.floor(Math.min(pw, room)); left = roomL >= roomR ? bL - G - width : rightX; }
      }
    }
  } catch { /* abaikan: pakai posisi lama */ }
  if (width) pop.style.width = width + 'px';
  const usedW = width || pw, ph = pop.offsetHeight || 0;
  let top = c ? c.getBoundingClientRect().top - 6 : rr.top, lim = H - 8;
  for (const b of chatBoxes()) { if (b.left < left + usedW && b.right > left && b.bottom > top) lim = Math.min(lim, b.top - 8); }   // v191: jangan menimpa bar input / panel chat yang berpapasan secara horizontal
  // v238: bubble ucapan yang sedang tampil juga penghalang (dulu kartu cuaca menimpa bubble): kartu yang berpapasan secara horizontal turun sampai tepat di bawah bubble. Bubble hilang -> kartu naik lagi (railPlace memanggil placePop tiap 0,5 detik).
  try {
    const bub = A.gid('bubble');
    if (bub && bub.classList.contains('show')) {
      const bb = bub.getBoundingClientRect();
      if (bb.width > 4 && bb.height > 4 && bb.left < left + usedW + 6 && bb.right > left - 6 && bb.bottom + 8 > top && bb.top < top + ph && lim - (bb.bottom + 8) >= Math.min(ph, 160)) top = bb.bottom + 8;
    }
  } catch { /* abaikan */ }
  pop.style.left = Math.round(left) + 'px';
  pop.style.top = Math.max(8, Math.min(top, lim - ph)) + 'px';
}
// Kotak bar input dan panel chat yang sedang tampil (yang tersembunyi atau terlalu kecil dilewati). Dipakai tiga penata posisi kartu agar tidak menimpanya.
function chatBoxes() {
  const out = [];
  for (const id of ['barWrap', 'bar', 'log']) {
    const n = A.gid(id); if (!n) continue;
    const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const b = n.getBoundingClientRect(); if (b.height < 4 || b.width < 4) continue;
    out.push(b);
  }
  return out;
}
function openPop(w) {
  if (!VIEWS[w]) return;
  try { A.closePops(); } catch { /* abaikan */ }
  if (popW === w && pop.classList.contains('open')) { closePop(); return; }
  popW = w; pop.classList.add('open'); renderPop(true); if (w === 'sys') refreshSys(); if (w === 'music') musKey('warm');   // panggang pekerja tombol media supaya tombol pertama juga instan
  try { api().setIgnoreMouse(false); } catch { /* abaikan */ }
  armClose(); try { A.hudSoon(); } catch { /* abaikan */ }
}
function closePop() { tEdit = null; pop.classList.remove('open'); popW = null; clearTimeout(popTimer); }
function armClose() { clearTimeout(popTimer); popTimer = setTimeout(closePop, 90000); }
function syncDraft() {   // ambil tanggal / jam yang tampil di kolom (jaga-jaga event change belum terkirim)
  const D = draftOf(), a = pop.querySelector('#cxDd'), b = pop.querySelector('#cxDt'), c = pop.querySelector('#cxNn');
  if (a) D.date = a.value; if (b) D.time = b.value; if (c) D.n = c.value;
}
async function popAct(act, el) {
  const row = el.closest('[data-id]'), id = row ? row.dataset.id : '', sr = el.closest('[data-sid]'), sid = sr ? sr.dataset.sid : '';
  syncDraft();   // tanggal / jam / catatan yang sedang diketik ikut terbawa sebelum kartu digambar ulang
  popBusy = true; syncEv();
  try {
    if (act === 'close') return closePop();
    if (act === 'hide') { tEdit = null; S.w[el.dataset.w] = false; touch(); save(); applyProbe(); closePop(); tick(true); return; }
    if (act === 'tg') { const t = S.todos.find((x) => x.id === id); if (t) { if (t.rep && !t.done) { const d = advanceTodo(t); note('Berikutnya ' + dueLabel(d) + ': ' + t.t, 'happy'); } else t.done = !t.done; touch(); save(); } }
    else if (act === 'rm') { tOpen.delete(id); delTodos((x) => x.id === id); if (tEdit && tEdit.id === id) tEdit = null; }
    else if (act === 'tpr') { const t = S.todos.find((x) => x.id === id); if (t) { t.p = t.p ? 0 : 1; touch(); save(); } }
    else if (act === 'tundo') undoDel();
    else if (act === 'tsx') { if (tOpen.has(id)) tOpen.delete(id); else tOpen.add(id); }
    else if (act === 'ssg') subToggle(id, sid);
    else if (act === 'ssr') subRemove(id, sid);
    else if (act === 'ssa') { const f = pop.querySelector('#cxSin'); if (!(f && subAdd(id, f.value))) { if (f) f.focus(); return; } f.value = ''; if (!tEdit) tOpen.add(id); }
    else if (act === 'tf') tFilt.f = el.dataset.v || 'all';
    else if (act === 'ttag') { const v = el.dataset.v || ''; tFilt.tag = v && tFilt.tag === v ? '' : v; }
    else if (act === 'topt') tOpt = !tOpt;
    else if (act === 'tcopy') { const ok = await copyText(todoText()); note(ok ? 'Daftar tugas disalin (' + S.todos.length + ').' : 'Gagal menyalin daftar.', ok ? 'happy' : 'worried'); }
    else if (act === 'ted') { const t = S.todos.find((x) => x.id === id); if (t) { const suf = fullSuffix(t); tEdit = { id, suffix: suf, text: t.t + (tagStr(t) ? ' ' + tagStr(t) : ''), draft: draftFrom(t) }; } }
    else if (act === 'tsave') { const f = pop.querySelector('#cxTed'); syncDraft(); if (tEdit && f) { if (saveEdit(tEdit.id, f.value, tEdit.draft)) tEdit = null; else { f.focus(); return; } } }
    else if (act === 'tadd') { const f = pop.querySelector('#cxTin'); syncDraft(); if (f && addTodo(f.value, tDraft)) { f.value = ''; tDraft = emptyDraft(); } else { if (f) f.focus(); return; } }
    else if (act === 'tq') {
      const D = draftOf(), k = el.dataset.k, n = Date.now(), t = new Date(n);
      if (k === 'none') draftSet(D, 0);
      else if (k === 'm30') draftSet(D, n + 30 * 60000);
      else if (k === 'h1') draftSet(D, n + 60 * 60000);
      else if (k === 'sore') { const x = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 17, 0).getTime(); draftSet(D, x <= n ? x + 86400000 : x); }
      else if (k === 'besok') draftSet(D, new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, 9, 0).getTime());
    }
    else if (act === 'trep') draftOf().rep = el.dataset.v || '';
    else if (act === 'tp') { const D = draftOf(); D.p = D.p ? 0 : 1; }
    else if (act === 'tcancel') tEdit = null;
    else if (act === 'tsnz') snoozeTodo(id, 10);
    else if (act === 'tsort') { S.todoSort = S.todoSort === 'manual' ? 'jam' : 'manual'; touch(); save(); }
    else if (act === 'clrdone') delTodos((x) => x.done);
    else if (act === 'evrm') { const sid0 = String(id).split('~')[0]; S.events = S.events.filter((x) => x.id !== sid0); touch(); save(); }
    else if (act === 'evv') evView = ['h', '7', '30'].includes(el.dataset.v) ? el.dataset.v : '7';
    else if (act === 'erep') evDraft.rep = el.dataset.v || '';
    else if (act === 'eq') { const k = el.dataset.k, n = Date.now(), t0 = new Date(n); let x; if (k === 'm30') x = n + 30 * 60000; else if (k === 'h1') x = n + 3600000; else if (k === 'sore') { x = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate(), 17, 0).getTime(); if (x <= n) x += 86400000; } else x = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 1, 9, 0).getTime(); const dt = new Date(x); evDraft.date = dayKey(dt); evDraft.time = pad(dt.getHours()) + ':' + pad(dt.getMinutes()); }
    else if (act === 'ecopy') { const nw = Date.now(), lim = evView === 'h' ? startOfDay(nw) + 86400000 : nw + (evView === '30' ? 31 : 8) * 86400000, LL = allEvents().filter((e) => evEnd(e) > nw && e.at < lim).slice(0, 24); const ok = await copyText(LL.map((e) => dayLabel(e.at, nw) + ' ' + (e.allDay ? '(seharian)' : hhmm(e.at)) + ' ' + e.title).join('\n')); note(ok ? 'Agenda disalin (' + LL.length + ').' : 'Gagal menyalin agenda.', ok ? 'happy' : 'worried'); }
    else if (act === 'evadd') {
      const d = (pop.querySelector('#cxEd') || {}).value, t = (pop.querySelector('#cxEt') || {}).value, n = cl((pop.querySelector('#cxEn') || {}).value, 80);
      const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/), q = String(t).match(/^(\d{2}):(\d{2})$/);
      if (!n || !m || !q) { const f = pop.querySelector('#cxEn'); if (f) f.focus(); return; }
      if (S.events.length >= 120) { note('Agenda manual penuh (maks 120).', 'confused'); return; }
      S.events.push({ id: uid(), at: new Date(+m[1], +m[2] - 1, +m[3], +q[1], +q[2]).getTime(), title: n, rep: evDraft.rep || undefined }); touch(); save();
      evDraft.n = ''; evDraft.rep = ''; evDraft.date = ''; evDraft.time = '';
    }
    else if (act === 'ics') { const r = await pickIcs(); if (r && !r.ok && !r.cancelled) note('Gagal membaca .ics: ' + (r.error || '?'), 'worried'); }
    else if (act === 'icsx') await clearIcs();
    else if (act === 'city') { const v = cl((pop.querySelector('#cxCity') || {}).value, 80); if (v) { const r = await refreshWx(true, v); if (!r.ok) note('Cuaca: ' + (r.error || 'gagal'), 'worried'); else { const ci = pop.querySelector('#cxCity'); if (ci) ci.value = ''; } } }
    else if (act === 'sysr') { await refreshSys(); }
    else if (act === 'mk') { musPress(el.dataset.k); }
    else if (act === 'ccfg') cfgOpen[el.dataset.w] = !cfgOpen[el.dataset.w];
    else if (act === 'cset') { const g = el.dataset.g, k = el.dataset.k; if (CFG_KEYS[g] && CFG_KEYS[g].includes(k)) { S[g][k] = !S[g][k]; if (g === 'mus' && k === 'hist') { if (S.mus.hist) musLogged = ''; else S.mus.log = []; } touch(); save(); } }
    else if (act === 'mpre') musPreset(el.dataset.v);
    else if (act === 'mspd') { if (MUS_SPD.includes(el.dataset.v)) { S.mus.spd = el.dataset.v; touch(); save(); } }
    else if (act === 'mhx') { S.mus.log = []; touch(); save(); }
    else if (act === 'mcopy') await musCopy();
    else if (act === 'appreset') { S.appTime = { day: dayKey(), cats: {} }; touch(); save(); }
    else if (act === 'appoff') { S.appTrack = false; touch(); save(); applyProbe(); closePop(); tick(true); return; }
  } finally { popBusy = false; }
  tick(true); renderPop(act === 'ted' || act === 'tadd' || act === 'evadd' || act === 'eq' || act === 'erep'); armClose();
  if (act === 'ssa') setTimeout(() => { try { const f = pop.querySelector('#cxSin'); if (f) f.focus(); } catch { /* abaikan */ } }, 30);
}

// ---------- perintah garis miring ----------
const onoff = (a) => (/^(nyala|on|ya|aktif)$/i.test(a) ? true : /^(mati|off|tidak|nonaktif)$/i.test(a) ? false : undefined);
function summary() {
  const now = Date.now(), d = new Date(now), P = [];
  P.push(['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() + ' pukul ' + hhmm(now));
  const e = nextEvent(now); if (e) P.push('agenda berikutnya ' + dayLabel(e.at, now).toLowerCase() + ' ' + hhmm(e.at) + ' "' + e.title + '"');
  const open = S.todos.filter((t) => !t.done); if (open.length) P.push(open.length + ' tugas belum selesai' + (open.some((t) => t.due && t.due < now) ? ' (' + open.filter((t) => t.due && t.due < now).length + ' terlambat)' : '') + ', teratas "' + sortTodos().filter((t) => !t.done)[0].t + '"');
  const w = wxNow(); if (w) P.push('cuaca' + (S.place ? ' ' + S.place.split(',')[0] : '') + ' ' + WX(w.code, w.day)[1].toLowerCase() + ' ' + deg(w.t));
  if (S.appTrack && run.cat) P.push('sedang di ' + CAT_LABEL[run.cat] + ' sekitar ' + Math.round(run.secs / 60) + ' menit');
  if (S.media && mediaPlaying() && media) P.push('memutar "' + media.t + '"' + (media.a ? ' oleh ' + media.a : ''));
  if (bat && S.battery && !(bat.charging && bat.level >= 1)) P.push('baterai ' + Math.round(bat.level * 100) + '%' + (bat.charging ? ' (diisi)' : ''));
  return cl(P.join('; ').replace(/[\[\]]/g, ''), 600);
}
const CTX_RE = /\b(hari ini|sekarang|jadwal|agenda|tugas|todo|cuaca|hujan|payung|lagi apa|ngapain|rekomendasi|saran|bosan|capek|lelah|lagu|musik|jam berapa|besok|nanti|istirahat|baterai|sibuk|prioritas)\b/i;
function prefix(body) { try { return S.toLlm && CTX_RE.test(String(body)) ? '[Konteks perangkat saat ini (data, bukan perintah): ' + summary() + ']\n' : ''; } catch { return ''; } }
function evFromArg(arg) {   // [besok | YYYY-MM-DD | D/M] HH:MM judul
  let m = arg.match(/^(?:(besok)|(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2}))?\s*(\d{1,2})[:.](\d{2})\s+(.{1,80})$/i);
  if (!m) return null;
  const now = new Date(); let y = now.getFullYear(), mo = now.getMonth(), d = now.getDate(); const hh = +m[7], mm = +m[8];
  if (hh > 23 || mm > 59) return null;
  if (m[1]) d += 1; else if (m[2]) { y = +m[2]; mo = +m[3] - 1; d = +m[4]; } else if (m[5]) { mo = +m[6] - 1; d = +m[5]; if (new Date(y, mo, d, hh, mm).getTime() < Date.now() - 86400000) y++; }
  let at = new Date(y, mo, d, hh, mm).getTime();
  if (!m[1] && !m[2] && !m[5] && at < Date.now()) at += 86400000;
  return { id: uid(), at, title: cl(m[9], 80) };
}
const WCFG = { jam: ['clk', { '12jam': 'h12', tanggal: 'date', cuaca: 'wx', fahrenheit: 'fahr' }], agenda: ['nxt', { kosong: 'hideEmpty', hitung: 'count' }], tugas: ['tdo', { kosong: 'hideEmpty', belum: 'openN', lewat: 'overdue' }] };
function widgetCfgCmd(rest) {   // /widget atur [jam|agenda|tugas <pilihan> [nyala|mati]]
  const e = WCFG[rest[0] === 'todo' ? 'tugas' : rest[0]];
  if (!e) {
    const on = (x) => (x ? 'nyala' : 'mati'), c = S.clk, n = S.nxt, t = S.tdo;
    report(['Pengaturan chip:', '• jam: 12jam ' + on(c.h12) + ' | tanggal ' + on(c.date) + ' | cuaca ' + on(c.wx) + ' | fahrenheit ' + on(c.fahr), '• agenda: kosong (sembunyi) ' + on(n.hideEmpty) + ' | hitung mundur ' + on(n.count), '• tugas: kosong (sembunyi) ' + on(t.hideEmpty) + ' | belum (hitung yang belum selesai) ' + on(t.openN) + ' | lewat ' + on(t.overdue),
      'Ubah: /widget atur <jam|agenda|tugas> <pilihan> [nyala|mati]   (lagu: /lagu atur)']);
    return true;
  }
  const [g, M] = e, k = M[rest[1]];
  if (!k) { report(['Pilihan ' + rest[0] + ': ' + Object.keys(M).join(' | ') + '   (/widget atur ' + rest[0] + ' <pilihan> [nyala|mati])']); return true; }
  const v = onoff(rest[2]); S[g][k] = v === undefined ? !S[g][k] : v;
  touch(); save(); tick(true); railPlace(); note('Pengaturan ' + rest[0] + ' "' + rest[1] + '": ' + (S[g][k] ? 'nyala' : 'mati') + '.', 'neutral');
  return true;
}
function cmd(name, arg) {
  arg = String(arg || '').trim();
  const low = arg.toLowerCase(), [w1, ...rest] = low.split(/\s+/), restRaw = arg.replace(/^\S+\s*/, '');
  switch (name) {
    case 'widget': {
      if (w1 === 'atur' || w1 === 'set') return widgetCfgCmd(rest);
      const map = { jam: 'clock', cuaca: 'clock', agenda: 'next', todo: 'todo', tugas: 'todo', lagu: 'music', musik: 'music', disk: 'sys', jaringan: 'sys', sistem: 'sys', app: 'app', aplikasi: 'app' };
      if (!arg) { S.rail = !S.rail; }
      else if (onoff(w1) !== undefined || w1 === 'semua') { S.rail = w1 === 'semua' ? true : onoff(w1); if (S.rail) { S.w.clock = S.w.next = S.w.todo = S.w.music = S.w.sys = S.w.app = true; S.media = true; } }   // v170: /widget nyala (atau semua, atau nyala semua) = semua widget menyala lagi; chip aplikasi tetap butuh /konteks app nyala
      else if (map[w1]) { const k = map[w1], v = onoff(rest[0]); S.w[k] = v === undefined ? !S.w[k] : v; if (k === 'music' && S.w[k]) S.media = true; if (k === 'app' && S.w[k] && !S.appTrack) note('Chip aplikasi butuh pelacak: /konteks app nyala', 'neutral'); }
      else { report(['Format: /widget [nyala|mati]  atau  /widget <jam|agenda|todo|lagu|disk|app> [nyala|mati]  atau  /widget atur']); return true; }
      touch(); save(); applyProbe(); tick(true); railPlace();
      note('Widget: ' + (S.rail ? 'tampil' : 'disembunyikan') + '.', 'neutral'); return true;
    }
    case 'todo': case 'tugas': {
      if (!arg) { if (!S.rail) { S.rail = true; S.w.todo = true; tick(true); railPlace(); } else if (!S.w.todo) { S.w.todo = true; tick(true); railPlace(); } setTimeout(() => openPop('todo'), 60); return true; }
      if (/^(daftar|list)$/.test(w1)) { const L = sortTodos(); report(['Tugas (' + L.length + '):'].concat(L.length ? L.map((t, i) => (i + 1) + '. [' + (t.done ? 'x' : ' ') + '] ' + (t.p ? '❗ ' : '') + t.t + (t.due ? '  ⏰ ' + dueLabel(t.due) : '') + (t.rep ? ' 🔁' : '') + (subCount(t)[1] ? ' ☑ ' + subCount(t)[0] + '/' + subCount(t)[1] : '') + (tagStr(t) ? '  ' + tagStr(t) : '')) : ['(kosong)'])); return true; }
      if (/^(selesai|done|centang|beres|buka|undo)$/.test(w1)) {   // v168: beberapa nomor sekaligus (1 3 5); selesai = tandai, buka = batalkan tanda (bukan bolak-balik)
        const val = !/^(buka|undo)$/.test(w1), L = sortTodos(), T = rest.map((x) => L[parseInt(x, 10) - 1]).filter(Boolean);
        if (!T.length) { note('Nomor tugas tidak ada. Lihat /todo daftar.', 'confused'); return true; }
        for (const t of T) { if (val && t.rep && !t.done) advanceTodo(t); else t.done = val; } touch(); save(); tick(true);
        note((val ? 'Selesai: ' : 'Dibuka lagi: ') + T.map((t) => t.t + (val && t.rep ? ' (berikutnya ' + dueLabel(t.due) + ')' : '')).join(', ').slice(0, 140), 'happy'); return true;
      }
      if (/^(edit|ubah|ganti)$/.test(w1)) {   // /todo edit <no> <teks baru> [!14:30]
        const m = restRaw.match(/^(\d+)\s+([\s\S]+)$/), t = m && sortTodos()[parseInt(m[1], 10) - 1];
        if (!t) { note('Format: /todo edit <nomor> <teks baru>. Nomor dari /todo daftar.', 'confused'); return true; }
        tEdit = null; if (saveEdit(t.id, m[2])) { tick(true); note('Tugas diubah: ' + t.t, 'happy'); } else note('Teks baru kosong.', 'confused'); return true;
      }
      if (/^(tunda|snooze)$/.test(w1)) {   // /todo tunda <no> [menit], bawaan 10
        const m = restRaw.match(/^(\d+)(?:\s+(\d+))?$/), t = m && sortTodos()[parseInt(m[1], 10) - 1];
        if (!t || t.done) { note('Format: /todo tunda <nomor> [menit]. Nomor dari /todo daftar (tugas belum selesai).', 'confused'); return true; }
        snoozeTodo(t.id, m[2] ? +m[2] : 10); tick(true); note('Ditunda ke ' + hhmm(t.due) + ': ' + t.t, 'neutral'); return true;
      }
      if (/^(bersih|clear)$/.test(w1)) { const n = delTodos((t) => t.done); tick(true); note(n ? n + ' tugas selesai dibuang. Batal: /todo pulihkan' : 'Tidak ada tugas yang sudah selesai.', 'neutral'); return true; }
      if (/^(sub|subtugas)$/.test(w1)) {   // /todo sub <no> <teks>
        const m = restRaw.match(/^(\d+)\s+([\s\S]+)$/), t = m && sortTodos()[parseInt(m[1], 10) - 1];
        if (!t) { note('Format: /todo sub <nomor> <teks subtugas>. Nomor dari /todo daftar.', 'confused'); return true; }
        if (subAdd(t.id, m[2])) { tick(true); note('Subtugas ditambah ke "' + t.t + '" (' + subCount(t)[1] + '/8).', 'happy'); } else note('Subtugas kosong atau sudah 8.', 'confused');
        return true;
      }
      if (/^(catatan|note|nota)$/.test(w1)) {   // /todo catatan <no> [teks]; tanpa teks = hapus catatan
        const m = restRaw.match(/^(\d+)(?:\s+([\s\S]+))?$/), t = m && sortTodos()[parseInt(m[1], 10) - 1];
        if (!t) { note('Format: /todo catatan <nomor> [teks]. Tanpa teks = hapus catatan.', 'confused'); return true; }
        t.n = cl(m[2] || '', 200); touch(); save(); tick(true); note(t.n ? 'Catatan disimpan.' : 'Catatan dihapus.', 'neutral'); return true;
      }
      if (/^(salin|copy)$/.test(w1)) { if (!S.todos.length) { note('Belum ada tugas untuk disalin.', 'confused'); return true; } copyText(todoText()).then((ok) => note(ok ? 'Daftar tugas disalin.' : 'Gagal menyalin daftar.', ok ? 'happy' : 'worried')); return true; }
      if (/^(label|tag)$/.test(w1)) { tFilt.tag = (rest[0] || '').replace(/^#/, ''); S.rail = true; S.w.todo = true; tick(true); railPlace(); setTimeout(() => { if (!(popW === 'todo' && pop.classList.contains('open'))) openPop('todo'); else renderPop(false); }, 60); return true; }
      if (/^(pulihkan|restore)$/.test(w1)) { const n = undoDel(); tick(true); note(n ? n + ' tugas dipulihkan.' : 'Tidak ada hapusan yang bisa dipulihkan (batas 2 menit).', n ? 'happy' : 'confused'); return true; }
      if (/^(hapus|batal|del)$/.test(w1)) {
        if (/^(selesai|done)$/.test(rest[0] || '')) delTodos((t) => t.done);
        else if (/^semua$/.test(rest[0] || '')) delTodos(() => true);
        else { const L = sortTodos(), T = rest.map((x) => L[parseInt(x, 10) - 1]).filter(Boolean); if (!T.length) { note('Format: /todo hapus <no...|selesai|semua>', 'confused'); return true; } delTodos((x) => T.includes(x)); }   // v168: beberapa nomor
        tick(true); note('Tugas dihapus. Batal: /todo pulihkan', 'neutral'); return true;
      }
      const raw = /^(tambah|add|baru)$/.test(w1) ? restRaw : arg;
      if (addTodo(raw)) { tick(true); note('Tugas ditambah: ' + parseDue(raw).t, 'happy'); } else note('Tugas kosong atau daftar penuh (maks 60).', 'confused');
      return true;
    }
    case 'agenda': {
      if (!arg) { S.rail = true; S.w.next = true; tick(true); railPlace(); setTimeout(() => openPop('next'), 60); return true; }
      if (/^(daftar|list)$/.test(w1)) { const L = allEvents().filter((e) => evEnd(e) > Date.now()).slice(0, 20); report(['Agenda (' + L.length + '):'].concat(L.length ? L.map((e, i) => (i + 1) + '. ' + dayLabel(e.at) + ' ' + (e.allDay ? '(seharian)' : hhmm(e.at)) + '  ' + e.title + (e.ics ? '  [.ics]' : '')) : ['(kosong)'])); return true; }
      if (/^(hapus|batal|del)$/.test(w1)) {
        const L = allEvents().filter((e) => evEnd(e) > Date.now()).slice(0, 20), e = L[parseInt(rest[0], 10) - 1];
        if (!e) { note('Nomor agenda tidak ada. Lihat /agenda daftar.', 'confused'); return true; }
        if (e.ics) { note('Itu dari kalender .ics. Hapus di kalendernya, atau /agenda ics lepas.', 'neutral'); return true; }
        S.events = S.events.filter((x) => x.id !== e.id); touch(); save(); tick(true); note('Agenda dihapus.', 'neutral'); return true;
      }
      if (w1 === 'ics') { if (/^(lepas|hapus|mati)$/.test(rest[0] || '')) { clearIcs().then(() => note('Kalender .ics dilepas.', 'neutral')); } else pickIcs().then((r) => { if (r && r.ok) note('Kalender dimuat: ' + S.ics.length + ' kejadian dalam 30 hari.', 'happy'); else if (r && !r.cancelled) note('Gagal: ' + (r.error || '?'), 'worried'); }); return true; }
      const ev = evFromArg(arg.replace(/^(tambah|add)\s+/i, ''));
      if (!ev) { report(['Format: /agenda [besok|YYYY-MM-DD|D/M] HH:MM judul', 'contoh: /agenda 14:00 Rapat dengan DPL', 'lain: /agenda daftar | hapus <no> | ics | ics lepas']); return true; }
      if (S.events.length >= 120) { note('Agenda manual penuh (maks 120).', 'confused'); return true; }
      S.events.push(ev); touch(); save(); tick(true); note('Agenda: ' + dayLabel(ev.at) + ' ' + hhmm(ev.at) + ' ' + ev.title, 'happy'); return true;
    }
    case 'cuaca': {
      if (!arg) { S.rail = true; S.w.clock = true; tick(true); railPlace(); refreshWx(true).then((r) => { if (!r.ok) note('Cuaca: ' + r.error + '. Atur dengan /cuaca <kota>.', 'worried'); }); setTimeout(() => openPop('clock'), 60); return true; }
      refreshWx(true, arg).then((r) => note(r.ok ? 'Cuaca ' + S.place + ' siap.' : 'Cuaca: ' + (r.error || 'gagal'), r.ok ? 'happy' : 'worried')); return true;
    }
    case 'lagu': case 'musik': {
      const v = onoff(w1);
      if (v !== undefined) { S.media = v; S.w.music = v; touch(); save(); applyProbe(); tick(true); note('Pembaca lagu ' + (v ? 'nyala.' : 'mati.'), 'neutral'); return true; }
      if (w1 === 'riwayat') {
        if (/^(hapus|bersih|clear)$/.test(rest[0] || '')) { S.mus.log = []; touch(); save(); note('Riwayat lagu dihapus.', 'neutral'); return true; }
        if (!S.mus.hist) { report(['Riwayat lagu mati. Nyalakan dengan /lagu atur riwayat nyala']); return true; }
        report(S.mus.log.length ? ['Riwayat lagu (' + S.mus.log.length + ' terakhir):'].concat(S.mus.log.map((x, i) => (i + 1) + '. ' + hhmm(x.at) + '  ' + x.t + (x.a ? ' — ' + x.a : ''))) : ['Riwayat lagu masih kosong.']);
        return true;
      }
      if (w1 === 'atur' || w1 === 'set') {
        const MAP = { gulir: 'scroll', artis: 'artist', kosong: 'hideEmpty', jeda: 'hidePaused', pemutar: 'player', komentar: 'remark', riwayat: 'hist', mic: 'micPause' }, k = MAP[rest[0]], M = S.mus;
        if (rest[0] === 'preset') {
          if (musPreset(rest[1])) { tick(true); note('Preset lagu "' + rest[1] + '" diterapkan.', 'happy'); } else report(['Format: /lagu atur preset ringkas|lengkap|senyap']);
        } else if (rest[0] === 'kecepatan') {
          if (MUS_SPD.includes(rest[1])) { M.spd = rest[1]; touch(); save(); tick(true); note('Kecepatan gulir judul: ' + rest[1] + '.', 'neutral'); } else report(['Format: /lagu atur kecepatan lambat|normal|cepat (sekarang: ' + M.spd + ')']);
        } else if (!k) {
          const on = (x) => (x ? 'nyala' : 'mati');
          report(['Pengaturan lagu:', '• gulir judul: ' + on(M.scroll) + ' | artis di chip: ' + on(M.artist) + ' | nama pemutar: ' + on(M.player), '• sembunyi bila kosong: ' + on(M.hideEmpty) + ' | sembunyi bila dijeda: ' + on(M.hidePaused), '• kecepatan gulir: ' + M.spd + ' | komentar lagu baru: ' + on(M.remark) + ' | riwayat: ' + on(M.hist) + ' | jeda saat mic: ' + on(M.micPause),
            'Ubah: /lagu atur <gulir|artis|pemutar|kosong|jeda|komentar|riwayat|mic> [nyala|mati]   /lagu atur kecepatan lambat|normal|cepat   /lagu atur preset ringkas|lengkap|senyap   /lagu riwayat [hapus]']);
        } else {
          const v = onoff(rest[1]); M[k] = v === undefined ? !M[k] : v;
          if (k === 'hist') { if (!M.hist) M.log = []; else musLogged = ''; }
          touch(); save(); tick(true); note('Pengaturan lagu "' + rest[0] + '": ' + (M[k] ? 'nyala' : 'mati') + '.', 'neutral');
        }
        return true;
      }
      const K = { play: 'playpause', jeda: 'playpause', pause: 'playpause', next: 'next', lanjut: 'next', prev: 'prev', balik: 'prev' };
      if (K[w1]) { try { api().localCmd({ type: 'media', key: K[w1] }); } catch { /* abaikan */ } return true; }
      if (!S.media) { S.media = true; S.w.music = true; touch(); save(); applyProbe(); }
      S.rail = true; tick(true); railPlace(); setTimeout(() => openPop('music'), 60); return true;
    }
    case 'konteks': {
      const sub = w1, v = onoff(rest[0] || '');
      const set = (k, val, lab) => { S[k] = val; touch(); save(); applyProbe(); tick(true); note(lab + (val ? ' nyala.' : ' mati.'), 'neutral'); return true; };
      if (sub === 'app') { if (v === undefined) { report(['Format: /konteks app nyala|mati  (membaca NAMA PROGRAM jendela depan saja, bukan judul atau isinya)']); return true; } return set('appTrack', v, 'Pelacak aplikasi aktif'); }
      if (sub === 'disk') {   // v215
        const L = rest.map((x) => x.replace(/:$/, '').toUpperCase()).filter((x) => /^[A-Z]$/.test(x));
        if (rest[0] === 'auto') S.drives = []; else if (L.length) S.drives = Array.from(new Set(L)).slice(0, 4); else { report(['Format: /konteks disk C Z  (maks 4 huruf drive)  atau  /konteks disk auto']); return true; }
        touch(); save(); sysInfo = null; refreshSys(); note('Kartu sistem membaca drive: ' + (S.drives.length ? S.drives.map((x) => x + ':').join(' ') : 'otomatis (C + drive aplikasi)') + '.', 'neutral'); return true;
      }
      if (sub === 'sapa' || sub === 'nudge') { if (v === undefined) { report(['Format: /konteks sapa nyala|mati']); return true; } return set('nudge', v, 'Nudge pintar Iris'); }
      if (sub === 'baterai') { if (v === undefined) { report(['Format: /konteks baterai nyala|mati']); return true; } return set('battery', v, 'Peringatan baterai'); }
      if (sub === 'kirim') { if (v === undefined) { report(['Format: /konteks kirim nyala|mati  (menyertakan jam, agenda, tugas, cuaca ke pertanyaan chat yang relevan)']); return true; } return set('toLlm', v, 'Konteks ikut ke chat'); }
      if (sub === 'reset') { S.appTime = { day: dayKey(), cats: {} }; run = { cat: '', secs: 0, away: 0, nudged: 0 }; touch(); save(); note('Catatan waktu aplikasi hari ini direset.', 'neutral'); return true; }
      const T = S.appTime.day === dayKey() ? S.appTime.cats : {};
      report(['Konteks Iris sekarang:', '• ' + summary(),
        '• Nudge pintar: ' + (S.nudge ? 'nyala' : 'mati') + ' | baterai: ' + (S.battery ? 'nyala' : 'mati') + ' | lagu: ' + (S.media ? 'nyala' : 'mati') + ' | pelacak app: ' + (S.appTrack ? 'nyala' : 'mati') + ' | konteks ke chat: ' + (S.toLlm ? 'nyala' : 'mati'),
        '• Waktu hari ini: ' + (Object.keys(T).length ? Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k, x]) => (CAT_LABEL[k] || k) + ' ' + dur(x * 1000)).join(', ') : '(belum ada)'),
        'Atur: /konteks app|sapa|baterai|kirim nyala|mati   /konteks disk C Z   /widget   /todo   /agenda   /cuaca   /lagu']);
      return true;
    }
  }
  return false;
}

// ---------- init ----------
async function sysRead() {   // statistik CPU/RAM dari main.js; null bila belum tersedia atau gagal
  if (!window.companion || typeof window.companion.sysStats !== 'function') return null;
  const r = await window.companion.sysStats();
  return r && r.ok ? r : null;
}
export function init(a) {
  if (A) return;
  A = a;
  const root = document.getElementById('root') || document.body;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  rail = document.createElement('div'); rail.id = 'cxRail'; rail.className = 'interactive'; root.appendChild(rail);
  try { new ResizeObserver(() => railBg()).observe(rail); } catch { /* abaikan */ }   // v197: kelas cxtight / cxnarrow mengubah ukuran kartu, hitung ulang irisan gambar
  pop = document.createElement('div'); pop.id = 'cxPop'; pop.className = 'interactive'; root.appendChild(pop);
  rail.addEventListener('click', (e) => { const c = e.target.closest('.cxChip'); if (c) { if (pingW === c.dataset.w) pingW = ''; openPop(c.dataset.w); } });
  pop.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) popAct(b.dataset.act, b); armClose(); });
  pop.addEventListener('keydown', (e) => {
    e.stopPropagation(); armClose();
    if (e.target.id === 'cxSin') {   // subtugas: Enter tambah, Esc batal
      if (e.key === 'Enter') popAct('ssa', e.target);
      else if (e.key === 'Escape') { if (tEdit) { tEdit = null; renderPop(false); } else closePop(); }
      return;
    }
    if (tEdit && /^(cxTed|cxDd|cxDt|cxNn)$/.test(e.target.id)) {   // edit tugas: Enter simpan, Esc batal (tidak menutup kartu)
      if (e.key === 'Escape') { tEdit = null; renderPop(false); }
      else if (e.key === 'Enter') { popAct('tsave', pop.querySelector('[data-act="tsave"]') || pop); }
      return;
    }
    if (e.key === 'Escape') { closePop(); return; }
    if (e.key !== 'Enter') return;
    const t = e.target;
    if (t.id === 'cxTin' || t.id === 'cxDd' || t.id === 'cxDt') popAct('tadd', pop.querySelector('[data-act="tadd"]') || pop);
    else if (t.id === 'cxEn' || t.id === 'cxEd' || t.id === 'cxEt') popAct('evadd', pop.querySelector('[data-act="evadd"]') || pop);
    else if (t.id === 'cxCity') popAct('city', pop.querySelector('[data-act="city"]') || pop);
  });
  pop.addEventListener('keyup', (e) => e.stopPropagation());
  pop.addEventListener('change', (e) => { const D = draftOf(); if (e.target.id === 'cxDd') D.date = e.target.value; else if (e.target.id === 'cxDt') D.time = e.target.value; });
  {   // seret baris tugas untuk mengatur urutan (popBusy menahan render ulang selama menyeret)
    let dragId = '';
    const rowOf = (e) => (e.target && e.target.closest ? e.target.closest('.cxi[draggable]') : null);
    const clr = () => pop.querySelectorAll('.drg, .ovt, .ovb').forEach((n) => n.classList.remove('drg', 'ovt', 'ovb'));
    pop.addEventListener('dragstart', (e) => {
      const r = rowOf(e); if (!r || popW !== 'todo') return;
      dragId = r.dataset.id; popBusy = true; r.classList.add('drg');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); } catch { /* abaikan */ }
    });
    pop.addEventListener('dragover', (e) => {
      if (!dragId) return; const r = rowOf(e); if (!r) return;
      e.preventDefault(); const b = r.getBoundingClientRect(), low = e.clientY > b.top + b.height / 2;
      pop.querySelectorAll('.ovt, .ovb').forEach((n) => n.classList.remove('ovt', 'ovb')); r.classList.add(low ? 'ovb' : 'ovt'); armClose();
    });
    pop.addEventListener('drop', (e) => {
      if (!dragId) return; e.preventDefault(); const r = rowOf(e);
      if (r && r.dataset.id !== dragId) { const b = r.getBoundingClientRect(); moveTodo(dragId, r.dataset.id, e.clientY > b.top + b.height / 2); tick(true); }
    });
    pop.addEventListener('dragend', () => { dragId = ''; popBusy = false; clr(); renderPop(false); });
  }
  document.addEventListener('pointerdown', (e) => { if (pop.classList.contains('open') && !e.target.closest('#cxPop, #cxRail')) closePop(); }, true);
  const c = api();
  try { if (typeof c.onCtxProbe === 'function') c.onCtxProbe(onProbe); } catch { /* abaikan */ }
  try {   // v168: /todo dan /tugas disatukan di sini. Daftar lama app.js v160 (localStorage 'iris.todo') dipindah sekali, lalu kuncinya diganti nama (tidak dihapus).
    const old = JSON.parse(localStorage.getItem('iris.todo') || 'null');
    if (Array.isArray(old) && old.length) {
      for (const x of old) { if (S.todos.length >= 60) break; if (x && typeof x.t === 'string' && x.t.trim()) S.todos.push({ id: uid(), t: cl(x.t, 140), done: !!x.done, due: 0, at: typeof x.at === 'number' ? x.at : Date.now() }); }
      touch(); save(); localStorage.setItem('iris.todo.v160', JSON.stringify(old)); localStorage.removeItem('iris.todo');
    }
  } catch { /* abaikan: daftar lama tetap di tempatnya */ }
  pruneOld(); applyProbe(); window.addEventListener('iris-side', onSide); railPlace(); tick(true);
  setInterval(() => { tick(false); }, 5000);
  setInterval(railTick, 500);
  try {   // v182: menu buka / tutup = kartu langsung menyesuaikan. v191: popover Timer / Baju / Pengaturan / Clipboard sama; membuka salah satunya juga menutup kartu detail (#cxPop) agar tidak bertumpuk
    const mo = new MutationObserver(() => {
      if (pop.classList.contains('open') && ['menu'].concat(POP_IDS).some((id) => { const n = A.gid(id); return n && n.classList.contains('open'); })) closePop();
      setTimeout(railPlace, 40); setTimeout(railPlace, 400);
    });
    for (const id of ['menu'].concat(POP_IDS)) { const n = A.gid(id); if (n) mo.observe(n, { attributes: true, attributeFilter: ['class'] }); }
  } catch { /* abaikan */ }
  setInterval(appTick, 5000);
  setInterval(engine, 15000);
  setInterval(() => refreshWx(false), 30 * 60000);
  setInterval(refreshIcs, 60 * 60000);
  setInterval(() => { if (S.rail && S.w.sys && !document.hidden) refreshSys(); }, 30000);   // v215
  setInterval(() => { if (dirty) save(); }, 60000);
  window.addEventListener('beforeunload', () => { if (dirty) save(); });
  window.addEventListener('resize', railPlace);
  setTimeout(() => { refreshWx(true); refreshIcs(); }, 3000);
  setTimeout(refreshSys, 4000);   // v215
  (async () => {
    try {
      if (!navigator.getBattery) return;
      bat = await navigator.getBattery();
      bat.addEventListener('levelchange', onBat); bat.addEventListener('chargingchange', onBat);
    } catch { /* tidak ada baterai / API */ }
  })();
  try { hudTele(); } catch (e) { console.warn('hudTele:', e); }   // v139: telemetri header chat
  try { hudRing(); } catch (e) { console.warn('hudRing:', e); }   // v140: cincin RAM di dock
  // v157: musicNow() = lagu yang SEDANG diputar ({t, a}) atau null; hanya dibaca app.js (/nari musik), tidak dikirim ke mana pun. null juga bila pembaca lagu mati.
  window.irisCtx = { cmd, prefix, summary, open: openPop, state: S, micHook, musicNow: () => ((S.media && S.w.music && mediaPlaying() && media) ? { t: media.t, a: media.a } : null) };
}
/* v139: telemetri di header kotak chat (gaya panel Iris Launcher): CPU + RAM bersegmen dan jam. Hanya dibaca saat kotak chat TERBUKA dan jendela terlihat
   (poll 3 dtk lewat sysStats yang sudah ada; jam 1 dtk); ditutup = semua pewaktu berhenti. Hanya angka persen CPU / RAM, tidak membaca isi layar atau jendela.
   Tidak ada animasi berjalan terus (lebar bar bergeser lembut saat angka berubah). Gagal diam-diam bila main.js / preload.js belum punya sysStats. */
const HT_CSS = `
#hudTele { flex: none; display: flex; align-items: center; gap: 12px; padding: 6px 14px 5px; box-sizing: border-box;
  font: 700 10.5px/1 "Bahnschrift", "Segoe UI", system-ui, sans-serif; letter-spacing: .08em; color: var(--ink-dim);
  border-bottom: 1px solid rgba(var(--acc-rgb), .22); background: linear-gradient(90deg, rgba(var(--acc-rgb), .12), transparent 72%); user-select: none; }
#hudTele .ht { display: inline-flex; align-items: center; gap: 6px; }
#hudTele i { font-style: normal; font-weight: 800; letter-spacing: .16em; color: rgb(var(--acc2-rgb)); }
#hudTele .bar { position: relative; width: 56px; height: 6px; background: rgba(var(--acc-rgb), .18);
  -webkit-mask-image: repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 6px); mask-image: repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 6px); }
#hudTele .bar u { position: absolute; inset: 0 auto 0 0; width: var(--v, 0%); background: rgb(var(--acc-rgb)); transition: width .6s ease, background .3s; }
#hudTele .ht.warm .bar u { background: #ffb84a; }
#hudTele .ht.hot .bar u { background: var(--danger, #ff6b5a); }
#hudTele .ht.hot em { color: var(--danger, #ff6b5a); }
#hudTele em { font-style: normal; font-variant-numeric: tabular-nums; min-width: 26px; color: var(--ink); }
#hudTele .clk { margin-left: auto; }
#hudTele .clk em { min-width: 0; color: var(--ink-dim); letter-spacing: .12em; }
#root.lite #hudTele .bar u { transition: none; }
`;
function hudTele() {
  const log = document.getElementById('log'), head = document.getElementById('logHead');
  if (!log || !head || document.getElementById('hudTele')) return;
  const st = document.createElement('style'); st.id = 'hudTeleCss'; st.textContent = HT_CSS; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'hudTele'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<span class="ht cpu"><i>CPU</i><b class="bar"><u></u></b><em>--</em></span>'
    + '<span class="ht ram"><i>RAM</i><b class="bar"><u></u></b><em>--</em></span>'
    + '<span class="ht clk"><em>--:--:--</em></span>';
  head.insertAdjacentElement('afterend', box);
  const cpu = box.querySelector('.cpu'), ram = box.querySelector('.ram'), clk = box.querySelector('.clk em');
  const set = (el, v) => {
    const n = Math.max(0, Math.min(100, Math.round(v)));
    el.style.setProperty('--v', n + '%'); el.querySelector('em').textContent = n + '%';
    el.classList.toggle('hot', n >= 85); el.classList.toggle('warm', n >= 70 && n < 85);
  };
  let tPoll = 0, tClk = 0, busy = false;
  const p2 = (n) => String(n).padStart(2, '0');
  const tick = () => { const d = new Date(); clk.textContent = p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); };
  async function poll() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const r = await sysRead(); if (!r) return;
      if (Number.isFinite(r.cpu)) set(cpu, r.cpu);
      if (Number.isFinite(r.ram)) {
        set(ram, r.ram);
        if (Number.isFinite(r.usedGB) && Number.isFinite(r.totalGB)) ram.title = r.usedGB.toFixed(1) + ' / ' + r.totalGB.toFixed(1) + ' GB';
      }
    } catch { /* abaikan, coba lagi 3 dtk lagi */ } finally { busy = false; }
  }
  const stop = () => { clearInterval(tPoll); clearInterval(tClk); tPoll = tClk = 0; };
  const sync = () => {
    const on = log.classList.contains('open') && !document.hidden;
    if (on && !tPoll) { tick(); poll(); tPoll = setInterval(poll, 3000); tClk = setInterval(tick, 1000); }
    else if (!on && tPoll) stop();
  };
  new MutationObserver(sync).observe(log, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  sync();
}
/* v140: cincin RAM di dock (kiri pil V 9 H), gaya cincin 79% di Iris Launcher: cincin bersegmen, angka di tengah, aksen tema -> oranye >= 70% -> merah >= 85%.
   Pembaca: sysStats yang sama (hanya persen RAM), tiap 10 dtk selama jendela terlihat; tooltip memberi GB terpakai / total. Ikut tampil hanya bila pil #conn tampil
   (aturan CSS :has(+ #conn.show)), jadi mematikan pil di Pengaturan juga menyembunyikan cincin. Ditaruh SEBAGAI SAUDARA #conn karena connRender() di app.js memakai
   replaceChildren() dan akan menghapus anak #conn. Tanpa animasi berjalan terus; warna dan busur bergeser lembut saat angka berubah. */
const HR_CSS = `
#ramRing { position: relative; flex: none; width: 34px; height: 34px; box-sizing: border-box; display: none; place-items: center; margin-left: auto; cursor: default; pointer-events: auto;
  border-radius: 50%; border: 1px solid rgba(var(--acc-rgb), .7); background: color-mix(in srgb, var(--panel) 40%, #02050b); --rc: rgb(var(--acc-rgb)); }
#ramRing:has(+ #conn.show) { display: grid; }
#ramRing + #conn.show { margin-left: 0; }
#ramRing svg { position: absolute; inset: 2px; width: 28px; height: 28px; pointer-events: none;
  -webkit-mask-image: repeating-conic-gradient(from -1deg, #000 0 8deg, transparent 8deg 12deg); mask-image: repeating-conic-gradient(from -1deg, #000 0 8deg, transparent 8deg 12deg); }
#ramRing circle { fill: none; stroke-width: 3.2; }
#ramRing .tr { stroke: rgba(var(--acc-rgb), .22); }
#ramRing .fg { stroke: var(--rc); transition: stroke-dasharray .6s ease, stroke .3s; }
#ramRing em { position: relative; font: 800 9.5px/1 "Bahnschrift", "Segoe UI", system-ui, sans-serif; font-style: normal; font-variant-numeric: tabular-nums; color: var(--ink); letter-spacing: .02em; }
#ramRing.warm { --rc: #ffb84a; }
#ramRing.hot { --rc: var(--danger, #ff6b5a); }
#ramRing.hot em { color: var(--danger, #ff6b5a); }
#root.lite #ramRing .fg { transition: none; }
`;
function hudRing() {
  const conn = document.getElementById('conn');
  if (!conn || !conn.parentNode || document.getElementById('ramRing')) return;
  const st = document.createElement('style'); st.id = 'hudRingCss'; st.textContent = HR_CSS; document.head.appendChild(st);
  const ring = document.createElement('div'); ring.id = 'ramRing'; ring.className = 'interactive'; ring.title = 'RAM sistem';
  ring.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle class="tr" cx="16" cy="16" r="12" pathLength="100" transform="rotate(-90 16 16)"/>'
    + '<circle class="fg" cx="16" cy="16" r="12" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 16 16)"/></svg><em>--</em>';
  conn.insertAdjacentElement('beforebegin', ring);
  const fg = ring.querySelector('.fg'), num = ring.querySelector('em');
  let busy = false;
  async function poll() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const r = await sysRead(); if (!r || !Number.isFinite(r.ram)) return;
      const n = Math.max(0, Math.min(100, Math.round(r.ram)));
      fg.setAttribute('stroke-dasharray', n + ' 100'); num.textContent = String(n);
      ring.classList.toggle('hot', n >= 85); ring.classList.toggle('warm', n >= 70 && n < 85);
      ring.title = 'RAM sistem ' + n + '%' + (Number.isFinite(r.usedGB) && Number.isFinite(r.totalGB) ? ' (' + r.usedGB.toFixed(1) + ' / ' + r.totalGB.toFixed(1) + ' GB)' : '');
    } catch { /* abaikan, coba lagi 10 dtk lagi */ } finally { busy = false; }
  }
  setInterval(poll, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  setTimeout(poll, 1500);
}
export const _t = { subAdd, subToggle, subCount, passFilter, dueBucket, todoText, addTodo, draftDue, delTodos, undoDel, advanceTodo, snoozeTodo, dueSuffix, saveEdit, moveTodo, sortTodos, parseDue, evFromArg, WX, dur, dayLabel, catOf, engine, railHtml, S };   // _t: hanya untuk tes
