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
// Pembaca lagu mengambil judul + artis (dan posisi lagu) dari kontrol media Windows. Lirik: judul + artis dikirim ke lrclib.net hanya saat kartu Lagu dibuka, atau selama lagu diputar bila Lirik di chip nyala (bisa dimatikan: /lagu atur lirik mati). Cuaca hanya mengirim nama kota / koordinat ke Open-Meteo.
// Semua data (tugas, agenda, catatan waktu) hanya disimpan di localStorage 'iris.ctx'.
'use strict';

const KEY = 'iris.ctx';
const MUS_BOOL = ['scroll', 'artist', 'hideEmpty', 'hidePaused', 'player', 'remark', 'hist', 'micPause', 'lyrics', 'lyChip'], MUS_SPD = ['lambat', 'normal', 'cepat'], LY_MAX = 30000;   // batas geseran lirik per lagu (ms)
// Kelompok pengaturan chip (S.mus = lagu, S.clk = jam & cuaca, S.nxt = agenda, S.tdo = tugas). Hanya kunci di sini yang diterima dari localStorage, tombol, dan perintah.
const CFG_KEYS = { mus: MUS_BOOL, clk: ['h12', 'date', 'wx', 'fahr'], nxt: ['hideEmpty', 'count', 'allday', 'ics', 'today', 'h12', 'remind', 'nxBox', 'seg', 'form', 'src'], tdo: ['hideEmpty', 'openN', 'overdue', 'prio', 'due', 'bar', 'group', 'hideDone', 'notes', 'labels', 'snz', 'remind'], sys: ['disk', 'net', 'svc', 'bat', 'cpu', 'ram', 'up', 'pct'] };
// v242: pilihan bertingkat kartu Sistem (S.sys): sisi kanan chip, ambang disk merah (GB), jeda pembaruan (detik), server ping
const SYS_ENUM = { right: ['auto', 'net', 'bat', 'cpu', 'ram', 'none'], warn: [5, 10, 20, 50], every: [15, 30, 60, 120], target: ['cf', 'google', 'quad9'] };
const SYS_TGT = { cf: '1.1.1.1', google: '8.8.8.8', quad9: '9.9.9.9' };
// v243: pilihan bertingkat chip / kartu Tugas (S.tdo): angka di chip, tugas yang ditampilkan di chip, tanda segera (menit), maks baris kartu
// v244: pilihan bertingkat chip / kartu Agenda (S.nxt): sisi kanan chip, menit pengingat sebelum acara, rentang awal kartu, maks baris
const NXT_ENUM = { right: ['auto', 'hitung', 'jumlah', 'none'], lead: [5, 10, 15, 30], view: ['h', '7', '30'], max: [10, 24, 50] };
const evT = (ms) => (S.nxt.h12 ? hh12(ms) : hhmm(ms));   // jam agenda: 24 atau 12 jam
const TDO_ENUM = { fmt: ['auto', 'persen', 'hari', 'prio'], top: ['urut', 'prio', 'tenggat', 'baru'], soon: [0, 30, 60, 180], limit: [0, 5, 10, 20] };
const MUS_PRE = {   // preset kartu lagu: kecepatan gulir dan jeda-saat-mic tidak ikut diubah
  ringkas: { scroll: false, artist: false, hideEmpty: true, hidePaused: false, player: false, remark: false, hist: false, lyrics: false, lyChip: false },
  lengkap: { scroll: true, artist: true, hideEmpty: false, hidePaused: false, player: true, remark: true, hist: true, lyrics: true, lyChip: true },
  senyap: { scroll: false, artist: true, hideEmpty: true, hidePaused: true, player: false, remark: false, hist: false, lyrics: false, lyChip: false },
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
  rail: true, w: { clock: true, timer: true, iris: false, next: true, todo: true, music: true, sys: true, app: true }, drives: [],
  nudge: true, appTrack: false, media: true, battery: true, toLlm: false,
  mus: { scroll: true, spd: 'normal', artist: true, hideEmpty: false, hidePaused: false, player: true, remark: false, hist: false, micPause: false, lyrics: true, lyChip: false, lyMap: {}, lyPick: {}, log: [], fav: [], lyTr: 'mati' },   // pengaturan kartu lagu
  clk: { h12: false, date: true, wx: true, fahr: false }, nxt: { hideEmpty: false, count: true, allday: false, ics: true, today: false, h12: false, remind: true, nxBox: true, seg: true, form: true, src: true, right: 'auto', lead: 10, view: '7', max: 24 }, tdo: { hideEmpty: false, openN: false, overdue: true, prio: false, due: false, bar: true, group: true, hideDone: false, notes: true, labels: true, snz: true, remind: true, fmt: 'auto', top: 'urut', soon: 0, limit: 0 },   // pengaturan chip jam, agenda, tugas
  sys: { disk: true, net: true, svc: true, bat: true, cpu: false, ram: false, up: false, pct: false, right: 'auto', warn: 10, every: 30, target: 'cf' },   // v242: kartu Sistem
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
    d.drives = (Array.isArray(o.drives) ? o.drives : []).map((x) => String(x).toUpperCase()).filter((x) => /^[A-Z]$/.test(x)).slice(0, 6);   // v215, v242: maks 6 drive
    if (typeof o.lat === 'number' && typeof o.lon === 'number' && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180) { d.lat = o.lat; d.lon = o.lon; }
    if (o.wx && typeof o.wx === 'object' && typeof o.wx.at === 'number' && o.wx.data && typeof o.wx.data === 'object' && Array.isArray(o.wx.data.days)) d.wx = o.wx;
    const arr = (x, n) => (Array.isArray(x) ? x : []).filter((e) => e && typeof e === 'object').slice(0, n);
    d.todos = arr(o.todos, 60).filter((x) => typeof x.t === 'string').map((x) => ({ id: cl(x.id, 16) || uid(), t: cl(x.t, 140), done: !!x.done, doneAt: typeof x.doneAt === 'number' ? x.doneAt : 0, due: typeof x.due === 'number' ? x.due : 0, rep: x.rep === 'd' || x.rep === 'w' ? x.rep : '', p: x.p ? 1 : 0, s: Array.isArray(x.s) ? x.s.filter((y) => y && typeof y.t === 'string').slice(0, 8).map((y) => ({ id: cl(y.id, 16) || uid(), t: cl(y.t, 80), d: !!y.d })) : [], n: cl(x.n, 200), g: Array.isArray(x.g) ? x.g.map((w) => cl(w, 16).toLowerCase()).filter(Boolean).slice(0, 3) : [], at: typeof x.at === 'number' ? x.at : Date.now() }));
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
      if (['mati', 'romaji', 'indo'].includes(o.mus.lyTr)) d.mus.lyTr = o.mus.lyTr;   // v249: tampilan lirik: asli / romaji / terjemah Indonesia
      if (o.mus.lyMap && typeof o.mus.lyMap === 'object' && !Array.isArray(o.mus.lyMap)) for (const [k, v] of Object.entries(o.mus.lyMap).slice(0, 100)) if (k !== '__proto__' && k.length <= 250 && typeof v === 'number' && v !== 0 && Math.abs(v) <= LY_MAX) d.mus.lyMap[k] = Math.round(v / 100) * 100;   // v248: geseran lirik per lagu (ms); lyOff tunggal dari v247 tidak dipakai lagi
      if (o.mus.lyPick && typeof o.mus.lyPick === 'object' && !Array.isArray(o.mus.lyPick)) for (const [k, v] of Object.entries(o.mus.lyPick).slice(0, 100)) if (k !== '__proto__' && k.length <= 250 && v && typeof v === 'object' && typeof v.s === 'string') d.mus.lyPick[k] = { s: cl(v.s, 120), k: Number.isInteger(v.k) && v.k >= 0 && v.k < 8 ? v.k : 0 };   // v248d: pilihan lirik per lagu: pencarian manual (s) dan nomor versi lain (k)
      d.mus.fav = arr(o.mus.fav, 30).filter((x) => x && typeof x.t === 'string' && x.t).map((x) => ({ t: cl(x.t, 120), a: cl(x.a, 120), at: Number(x.at) || 0 }));   // v249: lagu favorit (maks 30)
      d.mus.log = d.mus.hist ? arr(o.mus.log, 10).filter((x) => typeof x.t === 'string' && typeof x.at === 'number').map((x) => ({ t: cl(x.t, 120), a: cl(x.a, 120), at: x.at })) : [];
    }
    for (const g of ['clk', 'nxt', 'tdo', 'sys']) if (o[g] && typeof o[g] === 'object') for (const k of CFG_KEYS[g]) if (typeof o[g][k] === 'boolean') d[g][k] = o[g][k];
    if (o.sys && typeof o.sys === 'object') for (const [k, L] of Object.entries(SYS_ENUM)) { const v = (k === 'warn' || k === 'every') ? Number(o.sys[k]) : o.sys[k]; if (L.includes(v)) d.sys[k] = v; }   // v242
    if (o.tdo && typeof o.tdo === 'object') for (const [k, L] of Object.entries(TDO_ENUM)) { const v = (k === 'soon' || k === 'limit') ? Number(o.tdo[k]) : o.tdo[k]; if (L.includes(v)) d.tdo[k] = v; }   // v243
    if (o.nxt && typeof o.nxt === 'object') for (const [k, L] of Object.entries(NXT_ENUM)) { const v = (k === 'lead' || k === 'max') ? Number(o.nxt[k]) : o.nxt[k]; if (L.includes(v)) d.nxt[k] = v; }   // v244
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
// v251: data cuaca dianggap lama bila refresh terakhir gagal atau umurnya > 75 menit (refresh otomatis tiap 30 menit, jadi 75 = dua kali gagal berturut-turut)
const WX_STALE = 75 * 60000;
const wxAge = () => (S.wx && S.wx.at ? Math.max(0, Date.now() - S.wx.at) : 0);
const wxStale = () => !!(S.wx && S.wx.data && (wxErr || wxAge() > WX_STALE));
// v252: data per jam. Waktu cuaca adalah waktu SETEMPAT lokasi (tanpa zona); dibandingkan sebagai angka UTC "naif": jam sekarang di lokasi = w.cur + selisih sejak data diambil.
const nvT = (x) => { const m = String(x || '').match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : NaN; };
const wxLocNow = (w) => (w && w.cur && S.wx && S.wx.at ? nvT(w.cur) + (Date.now() - S.wx.at) : NaN);
function wxHours(w) {   // jam yang belum lewat (jam yang sedang berjalan ikut); kosong bila data lama tanpa data per jam
  const now = wxLocNow(w);
  if (!w || !Array.isArray(w.hours) || !Number.isFinite(now)) return [];
  return w.hours.filter((x) => x && nvT(x.t) + 3600000 > now);
}
const wxNextRain = (w, n) => wxHours(w).slice(0, n || 12).find((x) => (x.rain || 0) >= 50) || null;
const uvLab = (u) => (u >= 11 ? 'ekstrem' : u >= 8 ? 'sangat tinggi' : u >= 6 ? 'tinggi' : u >= 3 ? 'sedang' : 'rendah');
const wxNow = () => (S.wx && S.wx.data && Date.now() - S.wx.at < 3 * 3600000 ? S.wx.data : null);

// ---------- agenda ----------
function allEvents() {
  const ics = S.nxt.ics === false ? [] : S.ics.map((e) => ({ id: 'i' + e.at + hash(e.title), at: e.at, end: e.end, title: e.title, ics: true, allDay: e.allDay }));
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
  if (d) { const q = parseDue(raw); const ex = /!\s*(besok|lusa|\+\d|\d)/i.test(raw); const rp = q.rep || d.rep; let due = ex ? q.due : (draftDue(d) || (q.rep ? q.due : 0)); if (rp && !due) due = next9(); r = { t: q.t, p: q.p || d.p, due, rep: rp, g: q.g, n: cl(d.n, 200) }; }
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
  const mr = t.match(/\s*\btiap\s+(hari|minggu)\s*(?=!(?:besok|lusa|\+\d|\d)[^!]*$|$)/i);   // di akhir teks, atau tepat sebelum akhiran "!jam"
  if (mr) { rep = /^h/i.test(mr[1]) ? 'd' : 'w'; t = (t.slice(0, mr.index) + ' ' + t.slice(mr.index + mr[0].length)).trim(); }
  const m = t.match(/\s*!(?:(besok|lusa|\+\d{1,3})(?:\s+|$))?(?:(\d{1,2})[:.](\d{2}))?\s*$/i);   // v250: !besok, !lusa, !+N (N hari lagi) selain !HH:MM
  if (m && (m[1] || m[2] !== undefined)) {
    const now = new Date(); let hh = 9, mm = 0;
    if (m[2] !== undefined) { hh = +m[2]; mm = +m[3]; }
    const offD = !m[1] ? 0 : /^b/i.test(m[1]) ? 1 : /^l/i.test(m[1]) ? 2 : Math.min(366, parseInt(m[1].slice(1), 10) || 0);
    if (hh <= 23 && mm <= 59) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offD, hh, mm).getTime();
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
  if (d) { if (!/!\s*(besok|lusa|\+\d|\d)/i.test(String(raw))) due = draftDue(d) || due; rep = rep || d.rep; p = p || d.p; if (rep && !due) due = next9(); }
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
let bat = null, sawDischarge = false, lastNudgeAt = 0, lastSig = '', icsAt = 0, wxBusy = false, wxErr = '', pingW = '', pingUntil = 0;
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
    if (e.allDay || !S.nxt.remind) continue;
    const kP = 'ev:' + e.id + ':p', kN = 'ev:' + e.id + ':n';
    if (now >= e.at && now < e.at + 10 * 60000 && !S.sent[kN]) {
      if (speak('Sekarang waktunya: ' + e.title, 'excited', '予定の時間だよ。', '📅', true)) mark(kN); else ping('next');
    } else if (now >= e.at - S.nxt.lead * 60000 && now < e.at && !S.sent[kP] && !S.sent[kN]) {
      if (speak(Math.max(1, Math.round((e.at - now) / 60000)) + ' menit lagi: ' + e.title, 'worried', 'そろそろ予定の時間だよ。', '📅', true)) mark(kP); else ping('next');
    }
  }
  // tenggat tugas: 5 menit sebelum (Iris bicara), saat jatuh tempo (Iris bicara; bila tidak bisa dalam 45 detik, notifikasi Windows, kecuali mode fokus)
  for (const t of S.todos) {
    if (t.done || !t.due || !S.tdo.remind) continue;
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
  const hs = wxHours(w).slice(0, 7);   // v252: bila ada data per jam, hanya mengingatkan bila hujan diperkirakan dalam ~6 jam ke depan (bukan sekadar maksimum harian)
  if (hs.length) {
    const nr = hs.find((x) => (x.rain || 0) >= 60);
    if (nr && speak('Sekitar jam ' + nr.t.slice(11, 13) + '.00 kemungkinan hujan ' + nr.rain + '%. Bawa jas hujan atau payung kalau keluar.', 'worried', 'もうすぐ雨が降りそうだよ。傘を忘れないでね。', '🌧️', false)) mark(k);
    return;
  }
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
// v256: aturan nudge istirahat dipakai juga oleh chip Aplikasi (bilah menuju istirahat berikutnya)
const NUDGE_RULES = { coding: [90, 'Sudah {m} menit di depan kode. Berdiri sebentar, regangkan bahu, minum air.', 'ずっとコードを書いてるね。少し休憩しよう。'],
    game: [60, 'Sudah {m} menit main. Jangan lupa istirahat dan minum ya.', 'ゲーム、もう一時間だよ。少し休もう。'],
    browser: [120, 'Sudah {m} menit browsing. Mata capek? Rehat sebentar yuk.', '長いこと見てるね。目を休めよう。'] };
function nudgeInfo() {   // null bila pelacak mati, nudge dimatikan, atau jenis aplikasi tanpa aturan
  if (!S.appTrack || !run.cat || (A.SET && A.SET.breakOn)) return null;
  const r = NUDGE_RULES[run.cat]; if (!r) return null;
  const mins = run.secs / 60, frac = Math.max(0, Math.min(1, (mins - r[0] * run.nudged) / r[0]));
  return { frac, left: Math.max(0, Math.ceil(r[0] * (run.nudged + 1) - mins)) };
}
function streakNudge() {
  if (!S.appTrack || !run.cat || (A.SET && A.SET.breakOn)) return;
  const RULES = NUDGE_RULES;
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
  if (!(S.media && S.w.music)) { media = null; mediaSeen = false; mediaPos = null; lyReset(''); }
}
// v248b: nama pemutar dari sesi media Windows biasanya ID paket mentah ("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify", "chrome.exe"); dirapikan jadi nama yang bisa dibaca.
const PLAYER_NAMES = [[/spotify/i, 'Spotify'], [/chrome/i, 'Chrome'], [/msedge|edge/i, 'Edge'], [/firefox/i, 'Firefox'], [/brave/i, 'Brave'], [/opera/i, 'Opera'], [/zune|mediaplayer|wmplayer/i, 'Media Player'], [/applemusic|itunes/i, 'Apple Music'], [/vlc/i, 'VLC'], [/musicbee/i, 'MusicBee'], [/potplayer/i, 'PotPlayer'], [/foobar/i, 'foobar2000'], [/youtubemusic|ytmusic/i, 'YouTube Music'], [/amazonmusic/i, 'Amazon Music'], [/deezer/i, 'Deezer'], [/tidal/i, 'TIDAL']];
function playerName(raw) {
  let p = String(raw || '').trim();
  if (!p) return '';
  for (const [re, n] of PLAYER_NAMES) if (re.test(p)) return n;
  if (p.includes('!')) p = p.split('!').pop();                    // "PackageFamilyName!AppId" -> AppId
  p = p.replace(/\.exe$/i, '').replace(/_[a-z0-9]{13}$/i, '');     // buang .exe dan hash keluarga paket
  if (p.includes('.')) p = p.split('.').pop();                     // "Penerbit.Aplikasi" -> Aplikasi
  p = p.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return p ? p.charAt(0).toUpperCase() + p.slice(1) : '';
}
function onProbe(m) {
  if (!m || typeof m !== 'object') return;
  if (m.pos && typeof m.pos === 'object') { if (S.media) { mediaPos = { p: Number(m.pos.p) || 0, d: Number(m.pos.d) || 0, u: Number(m.pos.u) || 0, at: Date.now() }; lyTick(); } return; }   // posisi lagu: hanya menyelaraskan lirik, tidak menggambar ulang kartu
  if (typeof m.app === 'string' && S.appTrack) curApp = m.app;
  if ('mediaSeen' in m && S.media) { media = m.media && typeof m.media === 'object' ? { t: cl(m.media.t, 120), a: cl(m.media.a, 120), s: cl(m.media.s, 20), p: cl(playerName(m.media.p), 60) } : null; mediaSeen = true; }
  if ('mediaSeen' in m && S.media) musTrack();
  if (m.error) probeErr = cl(m.error, 80);
  if (m.ended) { probeErr = 'pembaca berhenti'; }
  tick(true);
}
const mediaPlaying = () => !!(media && /playing/i.test(media.s));
// ---------- lirik ----------
// Lirik diambil dari LRCLIB lewat main.js (ctx-lyrics) HANYA saat kartu Lagu terbuka dan S.mus.lyrics nyala. Baris berwaktu (synced) disorot sesuai posisi lagu
// (dibaca dari kontrol media Windows, diinterpolasi di sini); tanpa posisi yang bisa dipercaya, lirik tampil penuh. Tidak disimpan ke localStorage.
let mediaPos = null, lyTimer = null;
const ly = { key: '', st: 'idle', lines: [], synced: false, instr: false, err: '', idx: -9, tm: 0, meta: null, alt: { i: 0, n: 1 }, comp: null };
const lyForm = { open: false, q: '' }, lySugSkip = new Set();   // v248d: form cari manual; lagu yang saran geserannya diabaikan (hanya sesi ini)
let lyForce = false;
function lyReset(key) { clearTimeout(ly.tm); Object.assign(ly, { key, st: 'idle', lines: [], synced: false, instr: false, err: '', idx: -9, tm: 0, meta: null, alt: { i: 0, n: 1 }, comp: null }); }
const lySync = () => ly.st === 'ok' && ly.synced && !ly.instr && !!mediaPos && mediaPos.d > 0;
const fmtP = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
function musicFrac() { if (!media || !mediaPos || !(mediaPos.d > 0)) return null; const p = rawPos(); return p >= 0 ? p / mediaPos.d : null; }   // v256
function rawPos() {   // posisi lagu apa adanya (ms), -1 bila pemutar tidak melaporkan
  if (!mediaPos) return -1;
  let ms = mediaPos.p;
  if (mediaPlaying()) ms += mediaPos.u + (Date.now() - mediaPos.at);
  if (mediaPos.d > 0) ms = Math.min(ms, mediaPos.d);
  return ms;
}
// v248: geseran lirik per lagu. Kunci = judul + artis (huruf kecil); disimpan di S.mus.lyMap (localStorage), maks 100 lagu, yang terlama dibuang dulu.
const lyKeyNow = () => (media && media.t ? media.t + '\u0001' + media.a : '');
const songKey = () => lyKeyNow().toLowerCase().slice(0, 250);
const curOff = () => { const k = songKey(); return k && S.mus.lyMap[k] ? S.mus.lyMap[k] : 0; };
const fmtOff = (v) => (v > 0 ? '+' : '') + (v / 1000).toFixed(1).replace('.', ',') + ' dtk';
function lySetOff(ms) {
  const k = songKey(); if (!k) return false;
  const v = Math.max(-LY_MAX, Math.min(LY_MAX, Math.round(ms / 100) * 100)), M = S.mus.lyMap;
  delete M[k];
  if (v) { M[k] = v; const ks = Object.keys(M); for (let i = 0; i < ks.length - 100; i++) delete M[ks[i]]; }
  ly.idx = -9; lyChipSeen = ''; touch(); save(); return true;
}
const curPick = () => { const k = songKey(); return k && S.mus.lyPick[k] ? S.mus.lyPick[k] : null; };
function lySetPick(p) {   // p = {s, k} atau null (kembali otomatis); disimpan per lagu, maks 100
  const k = songKey(); if (!k) return;
  const M = S.mus.lyPick; delete M[k];
  if (p && (p.s || p.k)) { M[k] = { s: cl(p.s, 120), k: Math.max(0, Math.min(7, p.k | 0)) }; const ks = Object.keys(M); for (let i = 0; i < ks.length - 100; i++) delete M[ks[i]]; }
  touch(); save();
}
// v249: lirik romaji / terjemah Indonesia (opt-in). Teks lirik dikirim ke 9Router lokal lewat ctx-main.js; hasilnya sejajar dengan ly.lines dan hanya disimpan di memori.
const LY_CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const lyTrS = { key: '', st: 'idle', lines: [], err: '' };
const lyHasCjk = () => ly.lines.some((x) => LY_CJK.test(x.s));
const lyTrKey = () => ly.key + '|' + (ly.alt ? ly.alt.i : 0) + '|' + ly.lines.length + '|' + (ly.lines[0] ? ly.lines[0].s.length : 0) + '|' + S.mus.lyTr;
function lyTrReset() { lyTrS.key = ''; lyTrS.st = 'idle'; lyTrS.lines = []; lyTrS.err = ''; }
const lyTrAt = (i) => (S.mus.lyTr !== 'mati' && lyTrS.st === 'ok' && lyTrS.key === lyTrKey() && lyTrS.lines[i]) || '';
function lyTrEnsure() {
  const mode = S.mus.lyTr;
  if (mode === 'mati' || !S.mus.lyrics || ly.st !== 'ok' || !ly.lines.length || ly.instr) { if (lyTrS.st !== 'idle') lyTrReset(); return; }
  const key = lyTrKey(); if (key === lyTrS.key) return;
  lyTrReset(); lyTrS.key = key;
  if (!lyHasCjk()) { lyTrS.st = 'na'; return; }   // lirik Latin: tidak perlu
  lyTrS.st = 'load';
  const src = ly.lines.map((x) => x.s);
  let pr; try { pr = typeof api().ctxLyricsTr === 'function' ? api().ctxLyricsTr({ mode, lines: src }) : Promise.resolve({ ok: false, error: 'aplikasi belum mendukung' }); } catch { pr = Promise.resolve({ ok: false, error: 'gagal' }); }
  pr.catch(() => ({ ok: false, error: 'gagal' })).then((r) => {
    if (lyTrS.key !== key) return;   // lagu / mode sudah berganti
    if (r && r.ok && Array.isArray(r.lines)) { lyTrS.lines = r.lines.map((x) => cl(x, 240)); lyTrS.st = 'ok'; } else { lyTrS.st = 'err'; lyTrS.err = cl(r && r.error, 80) || 'gagal'; }
    ly.idx = -9; lyChipSeen = '';
    if (popW === 'music' && pop.classList.contains('open') && !popBusy && !pop.contains(document.activeElement)) renderPop(false);
    tick();
  });
}
const TR_LABEL = { mati: 'Asli', romaji: 'Romaji', indo: 'Indonesia' };
function lySetTr(m) {
  S.mus.lyTr = m; lyTrReset(); touch(); save();
  if (m !== 'mati' && S.mus.lyrics) { if (ly.st === 'idle') lyEnsure(); lyTrEnsure(); }
  ly.idx = -9; lyChipSeen = ''; tick(true);
}
function lyRefetch() { lyReset(''); lyEnsure(); }
function lySuggest() {   // v248d: durasi video lebih panjang dari rilisan lirik -> kemungkinan ada intro; tawarkan geseran (hanya tebakan, bisa juga outro)
  if (ly.st !== 'ok' || !ly.synced || ly.instr || !ly.meta || !ly.meta.d || !mediaPos || !(mediaPos.d > 0) || curOff() !== 0 || lySugSkip.has(songKey())) return null;
  const web = !!(media && /^(Chrome|Edge|Firefox|Brave|Opera)$/.test(media.p || '')), delta = mediaPos.d / 1000 - ly.meta.d;
  if (delta < 3 || delta > (web ? 30 : 12)) return null;
  return { ms: -Math.round(delta * 10) * 100, s: delta };
}
function curPos() {
  const r = rawPos();
  return r < 0 ? -1 : r + curOff();
}
function lyIdx(pos) { let i = -1; for (let k = 0; k < ly.lines.length; k++) { if (ly.lines[k].t <= pos) i = k; else break; } return i; }
function lyWin(idx) {
  if (idx === undefined) idx = lyIdx(curPos());
  ly.idx = idx;
  const c = Math.max(idx, 1), out = [];
  for (let j = c - 2; j <= c + 2; j++) {
    const x = ly.lines[j];
    if (!x) { out.push('<div class="cl">&nbsp;</div>'); continue; }
    const cur = j === idx, near = Math.abs(j - idx) === 1 || (idx < 0 && j === 0);
    const tr = lyTrAt(j);
    out.push('<div class="cl' + (cur ? ' cur' : near ? ' nr' : '') + '"' + (tr ? ' title="' + esc(x.s) + '"' : '') + '>' + ((tr || x.s) ? esc(tr || x.s) : (cur ? '♪' : '&nbsp;')) + '</div>');
  }
  return out.join('');
}
function lyTick() {   // dipanggil tiap 250 ms saat kartu Lagu terbuka dan tiap pembacaan posisi; hanya mengganti isi kotak lirik bila barisnya berganti
  if (popW !== 'music' || !lySync()) return;
  const el = pop.querySelector('#cxLy'); if (!el) return;
  const idx = lyIdx(curPos()); if (idx === ly.idx) return;
  el.innerHTML = lyWin(idx);
}
async function lyFetch(key, t, a) {
  let r = null;
  const pk = curPick(), fo = lyForce; lyForce = false;
  try { r = typeof api().ctxLyrics === 'function' ? await api().ctxLyrics({ t, a, d: mediaPos ? mediaPos.d : 0, b: media && /^(Chrome|Edge|Firefox|Brave|Opera)$/.test(media.p || '') ? 1 : 0, s: pk ? pk.s : '', k: pk ? pk.k : 0, f: fo ? 1 : 0 }) : { ok: false, error: 'aplikasi belum mendukung lirik' }; } catch { r = { ok: false, error: 'gagal' }; }
  if (ly.key !== key) return;   // lagu sudah berganti selama menunggu
  if (r && r.ok && r.found) {
    ly.st = 'ok'; ly.synced = r.synced === true; ly.instr = r.instrumental === true;
    ly.meta = r.meta && typeof r.meta === 'object' ? { n: cl(r.meta.n, 80), a: cl(r.meta.a, 80), d: Number(r.meta.d) > 0 ? Number(r.meta.d) : 0 } : null;
    ly.alt = r.alt && Number(r.alt.n) > 0 ? { i: Number(r.alt.i) | 0, n: Number(r.alt.n) | 0 } : { i: 0, n: 1 };
    ly.lines = (Array.isArray(r.lines) ? r.lines : []).slice(0, 600).map((x) => ({ t: Number.isFinite(Number(x && x.t)) ? Number(x.t) : -1, s: cl(x && x.s, 200) }));
  } else if (r && r.ok) { ly.st = 'none'; ly.comp = r.comp && typeof r.comp === 'object' ? { a: cl(r.comp.a, 60) } : null; }   // v249b: comp = video kompilasi / album penuh
  else { ly.st = 'err'; ly.err = cl(r && r.error, 60) || 'jaringan'; }
  ly.idx = -9;
  if (popW === 'music' && pop.classList.contains('open') && !popBusy && !pop.contains(document.activeElement)) renderPop(false);
  lyTrEnsure();   // v249
  tick();   // v248: chip lagu ikut diperbarui bila Lirik di chip nyala
}
// v248: lirik di chip lagu. Opt-in (S.mus.lyChip, bawaan mati). Selama menyala, judul + artis dikirim ke lrclib.net setiap lagu berganti dan lagu sedang diputar, juga saat kartu tertutup.
const lyChipOn = () => !!(S.mus.lyrics && S.mus.lyChip && S.media && S.w.music && media && media.t);
const lyChipWant = () => lyChipOn() && mediaPlaying();
let lyChipT = null, lyChipSeen = '';
function lyChipLine() {   // baris lirik yang sedang dinyanyikan, atau '' bila belum / tidak ada (chip kembali menampilkan judul)
  if (!lyChipWant() || ly.st !== 'ok' || ly.key !== lyKeyNow() || !lySync()) return '';
  const ix = lyIdx(curPos()), x = ly.lines[ix];
  return x && x.s ? (lyTrAt(ix) || x.s) : '';
}
function lyChipTick() { const l = lyChipLine(); if (l !== lyChipSeen) { lyChipSeen = l; tick(); } }
function lyChipSync() {   // dipanggil dari tick(): pewaktu 250 ms hanya jalan saat dibutuhkan
  if (lyChipWant()) { if (!lyChipT) lyChipT = setInterval(lyChipTick, 250); }
  else if (lyChipT) { clearInterval(lyChipT); lyChipT = null; lyChipSeen = ''; }
}
function lyEnsure() {   // dipanggil saat kartu Lagu terbuka / lagu berganti
  if (!S.mus.lyrics || !media || !media.t) { if (ly.key) lyReset(''); return; }
  const key = media.t + '\u0001' + media.a;
  if (key === ly.key) return;
  lyReset(key); ly.st = 'load';
  const t = media.t, a = media.a;
  ly.tm = setTimeout(() => lyFetch(key, t, a), 600);   // tunggu sebentar supaya panjang lagu (untuk mencocokkan versi) sudah terbaca
}
const lyClip = (x, n) => (String(x).length > n ? String(x).slice(0, n - 1) + '…' : String(x));
function lyTools() {   // v248d: cari manual / versi lain / kembali otomatis; saran geseran dari selisih durasi
  if (ly.st === 'load' || ly.st === 'idle') return '';
  const pk = curPick();
  let h = '';
  const sg = lySuggest();
  if (sg) h += '<div class="cxlsg"><span>Video ' + sg.s.toFixed(1).replace('.', ',') + ' dtk lebih panjang dari rilisan lirik, mungkin ada intro (bisa juga outro).</span><span class="cxlt"><button class="cxbtn" data-act="lysug" title="Geser lirik lagu ini">Geser ' + fmtOff(sg.ms) + '</button><button class="cxbtn" data-act="lysx" title="Jangan tawarkan lagi untuk lagu ini">Abaikan</button></span></div>';
  if (lyForm.open) return h + '<div class="cxf cxlq"><input id="cxLyQ" class="cxin" placeholder="Artis - Judul (Enter untuk cari)" maxlength="120" autocomplete="off" spellcheck="false" value="' + esc(lyForm.q) + '"><button class="cxbtn" data-act="lygo">Cari</button><button class="cxbtn" data-act="lyno" title="Batal">✕</button></div>';
  const hasTr = lyHasCjk() && !ly.instr, trTxt = S.mus.lyTr === 'mati' ? '' : lyTrS.st === 'load' ? ' …' : lyTrS.st === 'err' ? ' ⚠' : '';
  h += '<div class="cxlt">' + (hasTr ? '<button class="cxbtn" data-act="lytr" title="Ganti tampilan lirik: asli, romaji, atau terjemah Indonesia (teks lirik dikirim ke 9Router lokal)">Aa ' + TR_LABEL[S.mus.lyTr] + trTxt + '</button>' : '') + '<button class="cxbtn" data-act="lyform" title="Cari lirik dengan judul / artis lain">✎ Cari manual</button>' +
    (ly.alt && ly.alt.n > 1 ? '<button class="cxbtn" data-act="lyalt" title="Pakai hasil LRCLIB berikutnya">↻ Versi lain (' + (ly.alt.i + 1) + '/' + ly.alt.n + ')</button>' : '') +
    (pk ? '<button class="cxbtn" data-act="lyclr" title="Lupakan pilihan untuk lagu ini">Otomatis</button>' : '') + '</div>';
  return h;
}
function lyHtml() {
  if (!S.mus.lyrics || !media) return '';
  const sync = lySync();
  let b;
  if (ly.st === 'load' || ly.st === 'idle') b = '<div class="cxe">Mencari lirik…</div>';
  else if (ly.st === 'err') b = '<div class="cxe">Lirik gagal diambil (' + esc(ly.err) + '). <button class="cxbtn" data-act="lyre">Coba lagi</button></div>';
  else if (ly.st === 'none') b = ly.comp ? '<div class="cxe">Ini video kompilasi / album penuh (banyak lagu dalam satu video), jadi tidak ada satu lirik yang cocok. Klik <b>✎ Cari manual</b> dan ketik judul lagu yang sedang diputar' + (ly.comp.a ? ' (sudah diisi nama "' + esc(ly.comp.a) + '")' : '') + '.</div>' : '<div class="cxe">Lirik untuk lagu ini tidak ditemukan.</div>';
  else if (ly.instr) b = '<div class="cxe">♪ Instrumental ♪</div>';
  else if (sync) b = '<div class="cxly" id="cxLy">' + lyWin() + '</div>';
  else b = '<div class="cxly pl" id="cxLy">' + ly.lines.map((x, i) => { const tr = lyTrAt(i); return '<p' + (tr ? ' title="' + esc(x.s) + '"' : '') + '>' + ((tr || x.s) ? esc(tr || x.s) : '&nbsp;') + '</p>'; }).join('') + '</div>';
  const off = curOff(), nm = ly.meta && ly.meta.n ? lyClip((ly.meta.a ? ly.meta.a + ' — ' : '') + ly.meta.n, 36) : '';
  const foot = ly.st === 'ok' && !ly.instr
    ? '<div class="cxlf"><span' + (nm ? ' title="' + esc((ly.meta.a ? ly.meta.a + ' — ' : '') + ly.meta.n) + '"' : '') + '>' + (ly.synced && !sync ? 'Posisi lagu tidak terbaca pemutar ini, lirik ditampilkan penuh.' : 'Lirik: LRCLIB' + (nm ? ' · ' + esc(nm) : '')) + '</span>' +
      (sync ? '<span class="cxlo"><button class="cxbtn" data-act="lyoff" data-v="-500" title="Lirik tampil lebih lambat">−</button><i>' + fmtOff(off) + '</i><button class="cxbtn" data-act="lyoff" data-v="500" title="Lirik tampil lebih cepat">+</button></span>' : '') + '</div>'
    : '';
  const trErr = S.mus.lyTr !== 'mati' && lyTrS.st === 'err' ? '<div class="cxs">' + (S.mus.lyTr === 'romaji' ? 'Romaji' : 'Terjemahan') + ' gagal: ' + esc(lyTrS.err) + '. Klik tombol Aa untuk ganti mode atau coba lagi.</div>' : '';
  return '<div class="cxlw">' + b + foot + trErr + lyTools() + '</div>';
}
let musLast = null, musLogged = '', musRemarkAt = 0, micPaused = false;
let evView = S.nxt.view;   // v244: rentang awal kartu agenda bisa diatur   // rentang agenda: h = hari ini, 7, 30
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
// v249: pembantu perintah /lagu tambahan.
const songLabel = () => (media && media.t ? media.t + (media.a ? ' — ' + media.a : '') : '');
const favIdx = () => S.mus.fav.findIndex((x) => media && x.t.toLowerCase() === media.t.toLowerCase() && x.a.toLowerCase() === (media.a || '').toLowerCase());
const lyPlain = () => ly.lines.map((x) => x.s).join('\n').replace(/\n{3,}/g, '\n\n').trim();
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
  if (wxBusy) return { ok: false, error: 'masih memperbarui, coba lagi sebentar' };   // v251: dulu memakai pesan "versi lama" yang menyesatkan
  if (typeof api().ctxWeather !== 'function') return { ok: false, error: 'versi lama (preload belum diperbarui)' };
  if (!name && (S.lat == null || S.lon == null)) return { ok: false, error: 'lokasi belum diatur' };
  wxBusy = true;
  try {
    const pc = name ? parseCoord(name) : null;
    const r = await api().ctxWeather(pc ? { lat: pc.lat, lon: pc.lon, place: pc.lat.toFixed(3) + ', ' + pc.lon.toFixed(3), rev: true, force: true } : name ? { name: cl(name, 80), force: true } : { lat: S.lat, lon: S.lon, place: S.place, force: !!force });
    if (r && r.ok) { S.lat = r.lat; S.lon = r.lon; S.place = cl(r.place || S.place, 80); S.wx = { at: Date.now(), data: r.data }; wxErr = ''; touch(); save(); }
    else if (!name) wxErr = cl((r && r.error) || 'gagal', 60);   // v251: pencarian kota baru yang gagal tidak menandai data kota lama sebagai basi
    return r || { ok: false, error: 'tidak ada jawaban' };
  } catch { if (!name) wxErr = 'gagal'; return { ok: false, error: 'gagal' }; } finally { wxBusy = false; tick(true); }
}
function applyIcs(r) {
  if (!r || !r.ok) return r;
  S.ics = (r.events || []).filter((e) => e && typeof e.at === 'number').slice(0, 400).map((e) => ({ at: e.at, end: typeof e.end === 'number' ? e.end : 0, title: cl(e.title, 80), allDay: !!e.allDay }));
  S.icsName = cl(r.path, 60); icsAt = Date.now(); touch(); save(); tick(true);
  return r;
}
async function refreshIcs() { try { if (S.icsName && typeof api().ctxIcs === 'function') return applyIcs(await api().ctxIcs()); } catch { /* abaikan */ } return null; }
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
/* v255: tampilan lebih hidup, hanya memakai variabel tema (--acc, --acc-rgb, --glow) supaya semua tema tetap cocok */
.cxChip .cxm { position: absolute; left: 0; bottom: 0; height: 2px; max-width: 100%; background: linear-gradient(90deg, rgba(var(--acc-rgb), .35), var(--acc)); box-shadow: 0 0 6px var(--glow); transition: width .5s linear; pointer-events: none; }
.cxChip:hover { box-shadow: 0 6px 18px rgba(0, 0, 0, .42), 0 0 16px -4px var(--glow); }
#cxPop .cxbar span { font-variant-numeric: tabular-nums; }
.cxChip.bad::before { background: #ff4d5e; box-shadow: 0 0 8px rgba(255, 77, 94, .8); } .cxChip.warn::before { background: #ffb020; box-shadow: 0 0 8px rgba(255, 176, 32, .7); }
.cxdot { display: inline-block; width: 7px; height: 7px; margin-left: 4px; border-radius: 50%; vertical-align: middle; background: #6b7280; }
.cxdot.ok { background: #3ddc84; box-shadow: 0 0 6px rgba(61, 220, 132, .85); } .cxdot.warn { background: #ffb020; box-shadow: 0 0 6px rgba(255, 176, 32, .85); }
.cxdot.down { background: #ff4d5e; box-shadow: 0 0 7px rgba(255, 77, 94, .95); animation: cxlive 1.6s ease-in-out infinite; }
#cxPop::before, #cxPop::after { content: ''; position: absolute; width: 10px; height: 10px; pointer-events: none; border: 0 solid var(--acc); opacity: .85; }
#cxPop::before { top: 3px; left: 3px; border-top-width: 1px; border-left-width: 1px; } #cxPop::after { bottom: 3px; right: 3px; border-bottom-width: 1px; border-right-width: 1px; }
#cxPop .cxr { padding: 1px 3px; margin: 0 -3px; border-radius: 4px; transition: background .12s; } #cxPop .cxr:hover { background: rgba(var(--acc-rgb), .08); }
#cxPop .cxd.cxhr div { position: relative; padding-bottom: 7px; background: linear-gradient(to top, rgba(90, 170, 255, calc(var(--r, 0) / 100 * .32)), rgba(var(--acc-rgb), .07)); }
#cxPop .cxd.cxhr div::after { content: ''; position: absolute; left: 4px; right: 4px; bottom: 2px; height: 2px; border-radius: 2px; background: rgba(90, 170, 255, .95); transform-origin: left; transform: scaleX(calc(var(--r, 0) / 100)); }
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
#cxPop .cxd.cxhr { grid-template-columns: repeat(6, 1fr); gap: 3px; }   /* v252: 6 kolom jam */
#cxPop .cxs { margin-top: 6px; font-size: 10px; line-height: 1.35; color: var(--ink-dim); opacity: .8; }
#cxPop .cxm { margin: 2px 0 6px; } #cxPop .cxm b { display: block; font-size: 14px; word-break: break-word; } #cxPop .cxm span { color: var(--ink-dim); font-size: 11.5px; }
#cxPop .cxlw { margin: 4px 0 2px; padding: 4px 0 2px; border-top: 1px solid rgba(var(--acc-rgb), .22); border-bottom: 1px solid rgba(var(--acc-rgb), .22); }
#cxPop .cxly { height: 104px; display: flex; flex-direction: column; justify-content: center; gap: 2px; overflow: hidden; text-align: center; font-size: 12px; line-height: 1.35; user-select: text; }
#cxPop .cxly .cl { padding: 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--ink-dim); opacity: .4; }
#cxPop .cxly .cl.nr { opacity: .72; }
#cxPop .cxly .cl.cur { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--ink); opacity: 1; font-weight: 700; font-size: 13.5px; text-shadow: 0 0 10px rgba(var(--acc-rgb), .55); }
#cxPop .cxly.pl { display: block; height: auto; max-height: 150px; overflow-y: auto; text-align: left; padding-right: 4px; } #cxPop .cxly.pl p { margin: 0 0 4px; color: var(--ink); }
#cxPop .cxlt { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 4px; } #cxPop .cxlt .cxbtn { padding: 1px 7px; font-size: 10px; }
#cxPop .cxlsg { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 4px; padding: 3px 6px; border: 1px dashed rgba(var(--acc-rgb), .45); font-size: 10px; line-height: 1.3; color: var(--ink-dim); } #cxPop .cxlsg .cxlt { margin-top: 0; flex: none; }
#cxPop .cxlq { margin-top: 4px; flex-wrap: nowrap; } #cxPop .cxlq .cxin { flex: 1; min-width: 0; }
#cxPop .cxlf { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 3px; font-size: 10px; color: var(--ink-dim); }
#cxPop .cxlo { display: inline-flex; align-items: center; gap: 4px; flex: none; } #cxPop .cxlo i { font-style: normal; min-width: 44px; text-align: center; } #cxPop .cxlo .cxbtn { padding: 0 7px; font-size: 12px; line-height: 16px; }
#cxPop .cxc { display: flex; justify-content: center; gap: 8px; margin: 6px 0; } #cxPop .cxc .cxbtn { min-width: 38px; font-size: 14px; }
#cxPop .cxbar { display: flex; align-items: center; gap: 6px; margin: 3px 0; font-size: 11px; } #cxPop .cxbar > span:first-child { width: 62px; color: var(--ink-dim); }
#cxPop .cxbar i { display: block; flex: 1; height: 6px; border-radius: 3px; background: rgba(var(--acc-rgb), .12); overflow: hidden; } #cxPop .cxbar i u { display: block; height: 100%; background: linear-gradient(90deg, var(--acc), var(--acc-2)); text-decoration: none; }
@media (prefers-reduced-motion: reduce) { .cxChip, #cxPop.open { animation: none !important; transition: none; } .cxChip .b.mq > span { animation: none; } }
`;

// ---------- v215: Penyimpanan dan jaringan (kartu 'sys') ----------
// Angka dari main.js (ctx-sys): sisa / total tiap drive dan waktu sambung ke server Iris lokal + 1.1.1.1:443. Dibaca tiap 30 dtk selama kartu tampil, dan sekali tiap kartu dibuka. Tidak ada data yang dikirim.
let sysInfo = null, sysAt = 0, sysBusy = false, sysTry = 0, sysSt = null, sysStN = 0;
function fmtB(n) { if (!(n >= 0)) return '?'; const g = n / 1073741824; return g >= 1000 ? (g / 1024).toFixed(1) + 'T' : g >= 100 ? Math.round(g) + 'G' : g.toFixed(g >= 10 ? 0 : 1) + 'G'; }
// v242: CPU / RAM / uptime dari sysStats (angka agregat yang sama dengan /sistem); hanya dibaca bila salah satunya dipakai
async function refreshSys() {
  if (sysBusy) return; sysBusy = true; sysTry = Date.now();
  try {
    if (!window.companion || typeof window.companion.ctxSys !== 'function') return;
    const Y = S.sys, wantSt = Y.cpu || Y.ram || Y.up || Y.right === 'cpu' || Y.right === 'ram';
    const [r, st] = await Promise.all([window.companion.ctxSys({ drives: S.drives, target: Y.target }), wantSt && typeof window.companion.sysStats === 'function' ? window.companion.sysStats().catch(() => null) : null]);
    if (r && r.ok) { sysInfo = r; sysAt = Date.now(); }
    if (st && st.ok) { sysSt = st; sysStN++; }
  } catch { /* abaikan */ }
  finally { sysBusy = false; }
  try { tick(true); if (popW === 'sys' && pop.classList.contains('open') && !popBusy) renderPop(false); } catch { /* abaikan */ }
}
const lowDisk = (d) => d.total > 0 && (d.free / d.total < 0.1 || d.free < S.sys.warn * 1073741824);
const diskTxt = (d) => (S.sys.pct && d.total > 0 ? Math.round(100 * (1 - d.free / d.total)) + '%' : fmtB(d.free));
const dhm = (s) => { s = Math.max(0, Math.floor(s)); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + ' hari ' + h + ' jam' : h ? h + ' jam ' + m + ' mnt' : m + ' mnt'; };
const batShow = () => !!(bat && S.battery !== false && !(bat.charging && bat.level >= 1));
// v242: sisi kanan chip Sistem (S.sys.right): auto = baterai bila perlu, selain itu ping
function sysRight(net) {
  const r = S.sys.right, netS = net.internet != null ? net.internet + 'ms' : 'offline', batS = batShow() ? (bat.charging ? '⚡' : '🔋') + Math.round(bat.level * 100) + '%' : '';
  if (r === 'none') return '';
  if (r === 'net') return netS;
  if (r === 'bat') return batS || netS;
  if (r === 'cpu') return sysSt ? '🖥 ' + (sysStN > 1 ? Math.round(sysSt.cpu) + '%' : '…') : netS;
  if (r === 'ram') return sysSt ? '🧠 ' + Math.round(sysSt.ram) + '%' : netS;
  return batS || netS;
}
// ---------- chip ----------
// v254: chip Timer (hanya tampil selama timer berjalan). Hitung mundur ditulis langsung ke DOM (timerLive) tiap 0,5 dtk, bukan lewat penggambaran ulang rel.
const fmtT = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s % 60).padStart(2, '0'); };
const timerFrac = (T) => { const tot = (Number(T.min) || 0) * 60000; return tot > 0 ? 1 - Math.max(0, T.left) / tot : 0; };
const timerNow = () => { try { return (A.timer && A.timer()) || null; } catch { return null; } };
function meterLive() {   // v256: bilah kemajuan chip Lagu / Aplikasi dan kartu Lagu ditulis langsung ke DOM (tanpa menggambar ulang rel)
  const set = (w, f) => { const m = document.querySelector('#cxRail .cxChip[data-w="' + w + '"] .cxm'); if (m && f != null) m.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; };
  if (S.media && S.w.music) {
    const f = musicFrac(); set('music', f);
    if (f != null) { const t = fmtP(rawPos()); document.querySelectorAll('.cxPos').forEach((e) => { if (e.textContent !== t) e.textContent = t; }); document.querySelectorAll('.cxPosBar').forEach((u) => { u.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; }); }
  }
  const ni = S.w.app ? nudgeInfo() : null; if (ni) set('app', ni.frac);
}
function timerLive() {
  const T = timerNow(); if (!T) return;
  const t = fmtT(T.left);
  document.querySelectorAll('.cxTm').forEach((e) => { if (e.textContent !== t) e.textContent = t; });
  const m = document.querySelector('#cxRail .cxChip[data-w="timer"] .cxm'); if (m) m.style.width = Math.round(Math.max(0, Math.min(1, timerFrac(T))) * 100) + '%';   // v255
}
function timerInRail() {
  try { return !!(S.rail && S.w.timer && timerNow() && rail && rail.offsetWidth > 0 && !rail.classList.contains('cxoff') && getComputedStyle(rail).display !== 'none'); } catch { return false; }
}
const chip = (w, a1, a2, b, tip, cls, meter) => '<div class="cxChip' + (cls ? ' ' + cls : '') + (pingW === w && Date.now() < pingUntil ? ' ping' : '') + '" data-w="' + w + '" title="' + esc(tip || '') + '"><div class="a"><span>' + a1 + '</span><span class="r">' + a2 + '</span></div><div class="b">' + b + '</div>' +
  (meter != null ? '<i class="cxm" style="width:' + Math.round(Math.max(0, Math.min(1, meter)) * 100) + '%"></i>' : '') + '</div>';   // v255: meter = bilah kemajuan tipis di dasar chip
function railHtml() {
  if (!S.rail) return '';
  const now = Date.now(), d = new Date(now), out = [];
  if (S.w.clock) {
    const c = S.clk, w = c.wx ? wxNow() : null, [ic, ds] = w ? WX(w.code, w.day) : ['', ''];
    const dt = c.date ? HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] : '', bt = dt + (w ? (dt ? ' · ' : '') + ds : '');
    out.push(chip('clock', c.h12 ? hh12(now) : hhmm(now), w ? ic + ' ' + deg(w.t) + (wxStale() ? ' ⚠' : '') : '', esc(bt || (S.place ? 'cuaca belum tersedia' : 'klik untuk atur kota')), S.place ? 'Cuaca ' + S.place + (w && wxStale() ? ' (data ' + dur(wxAge()) + ' lalu, gagal diperbarui)' : '') : 'Klik untuk atur kota'));
  }
  const T = S.w.timer ? timerNow() : null;
  if (T) out.push(chip('timer', (T.pomo === 'work' ? '🍅 Fokus' : T.pomo === 'break' ? '☕ Istirahat' : '⏱ Timer'), '<span class=\"cxTm\">' + fmtT(T.left) + '</span>', esc(T.label), 'Timer berjalan; klik untuk tambah 5 menit atau batalkan', '', timerFrac(T)));
  if (S.w.next) {
    const Y = S.nxt;
    let e = nextEvent(now);
    if (e && Y.today && !(e.at <= now || startOfDay(e.at) === startOfDay(now))) e = null;
    if (e) {
      const live = e.at <= now, same = startOfDay(e.at) === startOfDay(now);
      const todayN = Y.right === 'jumlah' ? allEvents().filter((x) => !x.allDay && evEnd(x) > now && startOfDay(x.at) === startOfDay(now)).length : 0;
      const right = Y.right === 'none' ? '' : live ? 'berlangsung' : Y.right === 'jumlah' ? todayN + ' hari ini' : (Y.right === 'hitung' || (Y.right === 'auto' && Y.count)) ? dur(e.at - now) : '';
      out.push(chip('next', '⏰ ' + (same || live ? '' : (dayLabel(e.at, now) === 'Besok' ? 'Besok' : HARI[new Date(e.at).getDay()]) + ' ') + evT(e.at), right, esc(e.title), 'Agenda berikutnya'));
    } else {
      const ad = Y.allday ? allEvents().find((x) => x.allDay && evEnd(x) > now && x.at < startOfDay(now) + 86400000) : null;
      if (ad) out.push(chip('next', '⏰ Seharian', '', esc(ad.title), 'Agenda seharian'));
      else if (!Y.hideEmpty) out.push(chip('next', '⏰ Agenda', '', 'kosong · klik untuk tambah', 'Belum ada agenda'));
    }
  }
  if (S.w.todo) {
    const Y = S.tdo, open = sortTodos().filter((t) => !t.done), nT = S.todos.length, done = nT - open.length, od = open.some((t) => t.due && t.due < now);
    if (!(Y.hideEmpty && !open.length)) {
      const left = Y.fmt === 'persen' ? (nT ? Math.round(100 * done / nT) : 0) + '%' : Y.fmt === 'hari' ? open.filter((t) => t.due && dueBucket(t, now) <= 1).length + ' hari ini' : Y.fmt === 'prio' ? '❗' + open.filter((t) => t.p).length : (Y.openN ? open.length + ' belum' : done + '/' + nT);
      const soonT = Y.soon ? open.filter((t) => t.due && t.due >= now && t.due < now + Y.soon * 60000).sort((x, y) => x.due - y.due)[0] : null;
      const right = od && Y.overdue ? '<span style="color:var(--danger)">lewat</span>' : soonT ? '⏳ ' + dur(soonT.due - now) : (Y.prio && Y.fmt !== 'prio' && open.some((t) => t.p) ? '❗' : '');
      const dueS = (t) => open.filter((x) => x.due).sort((x, y) => x.due - y.due)[0];
      const top = Y.top === 'prio' ? (open.find((t) => t.p) || open[0]) : Y.top === 'tenggat' ? (dueS() || open[0]) : Y.top === 'baru' ? open.slice().sort((x, y) => y.at - x.at)[0] : open[0];
      out.push(chip('todo', '☑ ' + left, right, top ? esc(top.t) + (Y.due && top.due ? ' · ' + esc(dueLabel(top.due)) : '') : (nT ? 'semua selesai 🎉' : 'kosong · klik untuk tambah'), 'Tugas'));
    }
  }
  if (S.media && S.w.music && !(S.mus.hideEmpty && !media) && !(S.mus.hidePaused && media && !mediaPlaying())) {
    const pl = mediaPlaying(), cLy = pl ? lyChipLine() : '', mt = cLy ? '♪ ' + cLy : media ? (media.t || '?') + (S.mus.artist && media.a ? ' — ' + media.a : '') : '';
    out.push(chip('music', '♪', media ? (pl ? '▶' : '⏸') : '—', media ? '<span>' + esc(mt) + '</span>' : (mediaSeen ? 'tidak ada lagu' : 'membaca…'), cLy ? 'Lirik: ' + cLy : 'Sedang diputar', pl ? 'live' : '', musicFrac()).replace('class="b"', 'class="b' + (media && S.mus.scroll && !cLy ? ' mq' : '') + '"'));
  }
  if (S.w.sys) {
    const I = sysInfo, ds = I && I.disks ? I.disks : [];
    if (!I) out.push(chip('sys', '💾 Sistem', '', 'membaca…', 'Penyimpanan dan jaringan'));
    else if (!S.sys.disk) out.push(chip('sys', '💾 Sistem', sysRight(I.net || {}), 'klik untuk detail', 'Sistem'));
    else if (!ds.length) out.push(chip('sys', '💾 Sistem', I.net && I.net.internet != null ? I.net.internet + 'ms' : 'offline', I.statfs === false ? 'drive tidak terbaca' : 'drive tidak terbaca · klik', 'Penyimpanan dan jaringan'));
    else {
      const lo = ds.slice().sort((x, y) => x.free / x.total - y.free / y.total)[0], bad = lowDisk(lo), net = I.net || {};
      out.push(chip('sys', (bad ? '<span style="color:var(--danger)">' : '<span>') + '💾 ' + esc(lo.d) + ' ' + diskTxt(lo) + '</span>', sysRight(net),
        esc(ds.map((x) => x.d + fmtB(x.free)).join(' ')) + ' · ' + (net.internet != null ? 'net ok' : 'net putus'), 'Penyimpanan dan jaringan'));
    }
  }
  // chip Status Iris (irisChip) dinonaktifkan permanen atas permintaan pengguna; fungsi irisChip/vIris dibiarkan agar kode lain tidak rusak
  if (S.appTrack && S.w.app) {
    const c = run.cat ? CAT_LABEL[run.cat] : (curApp ? (catOf(curApp) || {}).label : '');
    const tot = Object.values(S.appTime.day === dayKey() ? S.appTime.cats : {}).reduce((x, y) => x + y, 0);
    const ni = nudgeInfo();   // v256: bilah kemajuan menuju nudge istirahat berikutnya (kuning saat hampir)
    out.push(chip('app', esc(c || 'Aplikasi'), run.cat ? dur(run.secs * 1000) : '', 'hari ini ' + dur(tot * 1000) + (ni ? ' · rehat ' + ni.left + ' mnt lagi' : ''), ni ? 'Jenis aplikasi yang sedang dipakai; bilah = menuju pengingat istirahat berikutnya' : 'Jenis aplikasi yang sedang dipakai (hanya nama program)', ni && ni.frac >= 0.85 ? 'warn' : '', ni ? ni.frac : null));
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
  const h = railHtml(), sig = h.replace(/(<span class="cxTm">)[^<]*/g, '$1').replace(/(<i class="cxm" style="width:)[^"]*/g, '$1');   // v254: angka hitung mundur tidak memicu penggambaran ulang
  if (force || sig !== lastSig) {
    lastSig = sig; rail.innerHTML = h;
    rail.querySelectorAll('.b.mq').forEach((b) => { const s = b.firstElementChild; if (s) { const over = s.scrollWidth - b.clientWidth; if (over > 4) b.style.setProperty('--mq', -(over + 22) + 'px'); else { b.classList.remove('mq'); s.style.animation = 'none'; } } });
    railBg();
  }
  if ((popW === 'music' && pop.classList.contains('open')) || lyChipWant()) lyEnsure();
  lyTrEnsure();
  lyChipSync();
  if (popW && pop.classList.contains('open') && !pop.contains(document.activeElement) && !popBusy) renderPop(false);
}

// ---------- tata letak ----------
// v258: jendela overlay sengaja boleh menggantung di luar layar (RIGHT_PAD 200 px di kanan, ruang kosong di kiri; main.js). window.innerWidth tetap lebar penuh,
// jadi kartu yang ditaruh di "kanan badan" jatuh ke bagian yang tak terlihat dan terpotong tepi layar. Tepi yang terlihat diambil dari main.js (win-vis,
// sumber yang sama dengan palet Ctrl+K), bukan dari screenX yang tidak andal di jendela transparan + layar berskala. Gagal / janggal -> pakai lebar jendela.
let visBox = null, visBusy = false;
function visRefresh() {
  if (visBusy || !window.companion || typeof window.companion.winVis !== 'function') return;
  visBusy = true;
  try {
    window.companion.winVis().then((v) => {
      visBusy = false;
      if (v && typeof v.left === 'number' && typeof v.right === 'number' && (!visBox || visBox.left !== v.left || visBox.right !== v.right)) { visBox = { left: v.left, right: v.right }; railSig = ''; }
    }).catch(() => { visBusy = false; });
  } catch { visBusy = false; }
}
function viewEdge() {
  const W = window.innerWidth;
  if (!visBox) return { L: 0, R: W };
  const L = Math.max(0, visBox.left), R = Math.min(W, visBox.right);
  return R - L >= 320 ? { L, R } : { L: 0, R: W };
}
// Posisi awal rel kartu (sebelum menghindari menu, popover, dan bubble). W = tepi kanan yang TERLIHAT.
function railBaseLeft(side, webx, r, W) { return side === 'left' ? Math.max(10 + webx, r.left - 98) : Math.min(r.right + 4, W - 124); }
function railPlace() {
  if (!rail) return;
  try {
    const ch = A.gid('char'); if (!ch) return;
    const r = ch.getBoundingClientRect(), W = viewEdge().R;   // v258: tepi kanan yang terlihat, bukan lebar jendela penuh
    rail.classList.remove('cxoff', 'cxtight'); rail.style.maxHeight = ''; rail.style.overflow = '';   // v183: reset batas tinggi
    // v176: kartu tetap tampil saat panel /chrome terbuka (dulu disembunyikan); digeser ke kanan panel lewat --webx di bawah
    // v175: sisi kiri = di kiri karakter, DIHITUNG dari kotak karakter (bukan tetap 10px dari tepi jendela). Jendela sengaja dibiarkan lebar setelah panel /chrome ditutup (main.js webIdleWide),
    // jadi dulu kartu tertinggal jauh di kiri sampai jendela menyempit. Jendela sempit: r.left = 108, hasilnya tetap 10 seperti sebelumnya.
    const webx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--webx')) || 0;   // lebar panel /chrome di kiri (0 bila tertutup / di kanan)
    let left = railBaseLeft(side, webx, r, W), top = Math.max(14, r.top + 100);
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
  return [window.innerWidth, window.innerHeight, visBox ? visBox.left + ':' + visBox.right : '-', side, popW, document.documentElement.style.getPropertyValue('--webx'), box(A.gid('char')),
    rail.className, rail.style.left, rail.style.top, rail.offsetWidth, rail.scrollHeight,
    open('menu', 'open'), menu && menu.classList.contains('mind') && menu.classList.contains('open') ? Array.from(menu.querySelectorAll('.mi, .tlgrp'), box).join(';') : '-',
    POP_IDS.map((id) => open(id, 'open')).join(';'), pal && pal.classList.contains('open') ? box(A.gid('palBox')) : '-',
    open('sysHud', 'open'), open('bubble', 'show'), chatBoxes().map((b) => [b.left, b.top, b.right, b.bottom].map(Math.round).join(',')).join(';'),
    popW && pop.classList.contains('open') ? box(pop) : '-'].join('|');
}
function railTick() {
  if (!rail || document.hidden) return;
  visRefresh();   // v258: tepi layar yang terlihat (asinkron; bila berubah, railSig dikosongkan sehingga tata letak dihitung ulang di ketukan berikutnya)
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
    // v252: 12 jam ke depan (tiap 2 jam), hujan berikutnya, matahari terbit / terbenam, UV
    const hrs = wxHours(w), d0 = w.days[0] || {};
    if (hrs.length) {
      const nr = wxNextRain(w);
      h += '<div class="cxg">12 jam ke depan</div><div class="cxd cxhr">' + hrs.filter((x, i) => i % 2 === 0).slice(0, 6).map((x) => '<div style="--r:' + Math.max(0, Math.min(100, Number(x.rain) || 0)) + '"><small>' + esc(x.t.slice(11, 13)) + ':00</small><i>' + WX(x.code, x.day)[0] + '</i>' + deg(x.temp) + '<small>' + (x.rain == null ? '-' : x.rain) + '%</small></div>').join('') + '</div>' +
        '<div class="cxs" style="opacity:1">' + (nr ? '🌧️ Hujan kemungkinan sekitar ' + esc(nr.t.slice(11, 16)) + ' (' + nr.rain + '%)' : '☀️ Tidak ada hujan berarti dalam ' + hrs.length + ' jam ke depan') + '</div>';
    }
    const locDay = Number.isFinite(wxLocNow(w)) ? new Date(wxLocNow(w)).toISOString().slice(0, 10) : '';
    if (d0.d === locDay && (d0.sr || d0.ss || d0.uv != null)) h += '<div class="cxr"><span>🌅 ' + (d0.sr || '--') + ' · 🌇 ' + (d0.ss || '--') + '</span><span>UV ' + (d0.uv == null ? '--' : Math.round(d0.uv) + ' ' + uvLab(d0.uv)) + '</span></div>';
  }
  if (w && S.wx && S.wx.at) {
    const bad = wxStale(), age = wxAge();
    h += '<div class="cxs"' + (bad ? ' style="color:var(--danger);opacity:1"' : '') + '>Diperbarui ' + hhmm(S.wx.at) + ' (' + (age < 60000 ? 'baru saja' : dur(age) + ' lalu') + ')' +
      (wxErr ? ' · gagal memperbarui: ' + esc(wxErr) : bad ? ' · data sudah lama' : '') + '</div>';
  }
  h += '<div class="cxf"><button class="cxbtn" data-act="wxr">Perbarui cuaca</button></div>';
  h += '<div class="cxf"><input id="cxCity" class="cxin" placeholder="Kota atau koordinat (-7.95, 110.35)" maxlength="80" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="city">Cari</button></div>' +
    '<div class="cxs">Open-Meteo · hanya nama kota / koordinat yang dikirim (koordinat juga ke OpenStreetMap untuk mencari nama tempat) · diperbarui tiap 30 menit. Koordinat: <b>lat, lon</b> (mis. -7.95, 110.35) atau derajat-menit-detik (mis. 7°57′S 110°21′E).</div>' + cfgPanel('clock') + hideBtn('clock', 'jam &amp; cuaca');
  return h;
}
function vNext() {
  const now = Date.now(), lim = evView === 'h' ? startOfDay(now) + 86400000 : now + (evView === '30' ? 31 : 8) * 86400000;
  const L = allEvents().filter((e) => evEnd(e) > now && e.at < lim).slice(0, S.nxt.max), nx = nextEvent(now);
  let h = head('Agenda', L.length + ' mendatang', 'next'), last = '';
  if (nx && S.nxt.nxBox) h += '<div class="cxnext"><span>' + (nx.at <= now ? 'Berlangsung' : 'Berikutnya · ' + relIn(nx.at - now)) + '</span><b>' + esc(nx.title) + '</b></div>';
  if (S.nxt.seg) h += cfgSeg('evv', evView, [['h', 'Hari ini'], ['7', '7 hari'], ['30', '30 hari']]);
  if (!L.length) h += '<div class="cxe">Tidak ada agenda ' + (evView === 'h' ? 'hari ini.' : evView === '30' ? '30 hari ke depan.' : '7 hari ke depan.') + '</div>';
  for (const e of L) {
    const g = dayLabel(e.at, now);
    if (g !== last) { h += '<div class="cxg">' + esc(g) + '</div>'; last = g; }
    h += '<div class="cxi" data-id="' + esc(e.id) + '"><span class="tm">' + (e.allDay ? 'penuh' : evT(e.at)) + '</span><span class="tx">' + esc(e.title) + (!S.nxt.src ? '' : e.ics ? '<em>kalender .ics</em>' : e.rep ? '<em>' + (e.rep === 'w' ? 'tiap minggu' : 'tiap hari') + '</em>' : '') + '</span>' + (e.ics ? '' : '<button class="cxx" data-act="evrm" title="' + (e.rep ? 'Hapus seluruh seri' : 'Hapus') + '">✕</button>') + '</div>';
  }
  const t = new Date(Math.ceil((now + 1) / 3600000) * 3600000);
  const Q = [['m30', '+30m'], ['h1', '+1 jam'], ['sore', 'Sore'], ['besok', 'Besok']], R = [['', 'Sekali'], ['d', 'Harian'], ['w', 'Mingguan']];
  if (S.nxt.form) h += '<div class="cxmh">Tambah agenda</div>' +
    '<div class="cxseg">' + Q.map(([k, l]) => '<button class="cxbtn" data-act="eq" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<div class="cxf cxdt"><input id="cxEd" class="cxin" type="date" value="' + esc(evDraft.date || dayKey(new Date())) + '" title="Tanggal"><input id="cxEt" class="cxin" type="time" value="' + esc(evDraft.time || pad(t.getHours()) + ':00') + '" title="Jam"></div>' +
    '<div class="cxrep">' + cfgSeg('erep', evDraft.rep, R) + '</div>' +
    '<div class="cxf"><input id="cxEn" class="cxin" placeholder="Judul agenda" maxlength="80" autocomplete="off" spellcheck="false" value="' + esc(evDraft.n) + '"><button class="cxbtn" data-act="evadd">Tambah</button></div>';
  h += '<div class="cxf"><button class="cxbtn" data-act="ics">' + (S.icsName ? 'Ganti .ics' : 'Impor .ics') + '</button>' + (S.icsName ? '<button class="cxbtn" data-act="icsr" title="Baca ulang berkas .ics sekarang">Muat ulang</button><button class="cxbtn" data-act="icsx">Lepas</button>' : '') + '<button class="cxbtn" data-act="ecopy" title="Salin daftar agenda yang tampil">Salin</button></div>' +
    '<div class="cxs">' + (S.icsName ? 'Kalender: ' + esc(S.icsName) + ' (' + S.ics.length + ' kejadian 30 hari, dibaca ulang tiap jam' + (icsAt ? ', terakhir ' + hhmm(icsAt) : '') + '). ' : 'Impor .ics dari Google Calendar / Outlook. ') + 'Dibaca lokal, tanpa jaringan.</div>' + cfgPanel('next') + hideBtn('next', 'agenda');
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
  let V = L.filter((t) => (pass(t, tFilt.f) && !(S.tdo.hideDone && t.done)) || (tEdit && tEdit.id === t.id));
  const hiddenDone = S.tdo.hideDone ? L.filter((t) => t.done && pass(t, tFilt.f)).length : 0;
  let moreN = 0;
  if (S.tdo.limit && V.length > S.tdo.limit) { const keep = V.slice(0, S.tdo.limit); if (tEdit) { const ed = V.find((t) => t.id === tEdit.id); if (ed && !keep.includes(ed)) keep.push(ed); } moreN = V.length - keep.length; V = keep; }
  let h = head('Tugas', done + '/' + total + ' selesai', 'todo');
  if (total && S.tdo.bar) h += '<div class="cxpg" title="' + (done === total ? 'Semua selesai' : done + ' dari ' + total) + '"><u style="width:' + Math.round(done / total * 100) + '%"></u></div>';
  if (total >= 3 || tFilt.f !== 'all' || tFilt.tag) {
    const F = [['all', 'Semua'], ['today', 'Hari ini'], ['prio', '❗'], ['late', 'Terlambat']];
    h += '<div class="cxf cxq">' + F.map(([k, l]) => '<button class="cxbtn' + (tFilt.f === k ? ' on' : '') + '" data-act="tf" data-v="' + k + '">' + l + ' ' + L.filter((t) => pass(t, k)).length + '</button>').join('') + (tFilt.tag ? '<button class="cxbtn on" data-act="ttag" data-v="" title="Lepas filter label">#' + esc(tFilt.tag) + ' ✕</button>' : '') + '</div>';
  }
  if (!total) h += '<div class="cxe">Belum ada tugas.</div>';
  else if (!V.length) h += '<div class="cxe">Tidak ada tugas di filter ini.</div>';
  const grp = S.tdo.group && S.todoSort !== 'manual' && V.length >= 4, GL = ['Terlambat', 'Hari ini', 'Besok', 'Nanti', 'Tanpa tenggat', 'Selesai'];
  let lastG = -1;
  for (const t of V) {
    if (grp) { const g = t.done ? 5 : dueBucket(t, now); if (g !== lastG) { h += '<div class="cxg">' + GL[g] + '</div>'; lastG = g; } }
    if (tEdit && tEdit.id === t.id) {
      h += '<div class="cxi" data-id="' + esc(t.id) + '"><input id="cxTed" class="cxin" value="' + esc(tEdit.text) + '" maxlength="150" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="tsave" title="Simpan (Enter)">✔</button><button class="cxx" data-act="tcancel" title="Batal (Esc)">✕</button></div>' + ctlHtml(tEdit.draft, true) + subHtml(t);
      continue;
    }
    const tags = !S.tdo.labels ? '' : (t.g || []).map((w) => '<span class="cxtg' + (tFilt.tag === w ? ' on' : '') + '" data-act="ttag" data-v="' + esc(w) + '" title="Saring label">#' + esc(w) + '</span>').join('');
    const sc = subCount(t), sb = sc[1] ? '<span class="cxsb' + (tOpen.has(t.id) ? ' on' : '') + '" data-act="tsx" title="Tampilkan / sembunyikan subtugas">☑ ' + sc[0] + '/' + sc[1] + '</span>' : '';
    h += '<div class="cxi' + (t.done ? ' dn' : '') + '" data-id="' + esc(t.id) + '" draggable="true"><button class="cxk" data-act="tg" title="Selesai / belum">' + (t.done ? '✔' : '') + '</button><span class="tx" data-act="ted" title="Klik untuk edit, seret untuk pindah">' + (t.p ? '❗ ' : '') + esc(t.t) + tags + sb + (t.n && S.tdo.notes ? '<em>📝 ' + esc(t.n) + '</em>' : '') + (t.due ? '<em class="' + (!t.done && t.due < now ? 'od' : '') + '">⏰ ' + esc(dueLabel(t.due)) + (t.rep ? ' · 🔁 ' + repLabel(t) : '') + '</em>' : '') + '</span><button class="cxx" data-act="tpr" title="Prioritas">' + (t.p ? '❗' : '☆') + '</button>' + (S.tdo.snz && !t.done && t.due && t.due < now + 5 * 60000 ? '<button class="cxbtn cxz" data-act="tsnz" title="Tunda 10 menit">+10m</button>' : '') + '<button class="cxx" data-act="rm" title="Hapus">✕</button></div>' + (tOpen.has(t.id) ? subHtml(t) : '');
  }
  if (moreN || hiddenDone) h += '<div class="cxs">' + (moreN ? '+' + moreN + ' tugas lagi disembunyikan (atur batas baris di ⚙). ' : '') + (hiddenDone ? hiddenDone + ' selesai disembunyikan.' : '') + '</div>';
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
  if (w === 'sys') return h + sysCfg();
  if (w === 'todo') return h + todoCfg();
  if (w === 'next') return h + nextCfg();
  if (w === 'music') {
    const M = S.mus, same = (p) => Object.keys(p).every((k) => !!M[k] === p[k]);
    h += '<div class=\"cxmh\">Preset</div>' + cfgSeg('mpre', Object.keys(MUS_PRE).find((n) => same(MUS_PRE[n])), Object.keys(MUS_PRE).map((n) => [n, n.charAt(0).toUpperCase() + n.slice(1)])) +
      '<div class=\"cxmh\">Kecepatan gulir</div>' + cfgSeg('mspd', M.spd, [['lambat', 'Lambat'], ['normal', 'Normal'], ['cepat', 'Cepat']]) +
      '<div class=\"cxmh\">Chip lagu</div>' + cfgBtns('mus', [['scroll', 'Judul bergulir'], ['artist', 'Artis'], ['hideEmpty', 'Auto-sembunyi', 'Sembunyi bila kosong'], ['hidePaused', 'Sembunyi jeda', 'Sembunyi bila dijeda']]) +
      '<div class=\"cxmh\">Lainnya</div>' + cfgBtns('mus', [['player', 'Nama pemutar', 'Tampilkan nama pemutar di kartu'], ['remark', 'Komentar lagu', 'Iris berkomentar saat ada lagu baru'], ['hist', 'Riwayat lagu', 'Simpan 10 lagu terakhir di komputer ini; dihapus saat dimatikan'], ['micPause', 'Jeda saat mic', 'Kirim tombol putar/jeda bila lagu sedang diputar, lanjut setelah rekaman'], ['lyrics', 'Lirik', 'Tampilkan lirik di kartu Lagu. Judul dan artis dikirim ke lrclib.net hanya saat kartu dibuka (atau selama lagu diputar bila Lirik di chip nyala)'], ['lyChip', 'Lirik di chip', 'Chip lagu menampilkan baris yang sedang dinyanyikan (menyalakan Lirik juga). Judul dan artis dikirim ke lrclib.net selama lagu diputar, meski kartu tertutup']]);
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
  if (media && mediaPos && mediaPos.d > 0 && rawPos() >= 0) {   // v256: posisi lagu; diperbarui langsung oleh meterLive
    const p = rawPos();
    h += '<div class="cxbar"><span class="cxPos">' + fmtP(p) + '</span><i><u class="cxPosBar" style="width:' + Math.round(100 * p / mediaPos.d) + '%"></u></i><span>' + fmtP(mediaPos.d) + '</span></div>';
  }
  h += lyHtml();
  h += '<div class="cxc"><button class="cxbtn" data-act="mk" data-k="prev" title="Sebelumnya">⏮</button><button class="cxbtn" data-act="mk" data-k="playpause" title="Putar / jeda">' + (pl ? '⏸' : '▶') + '</button><button class="cxbtn" data-act="mk" data-k="next" title="Berikutnya">⏭</button>' + (media ? '<button class="cxbtn" data-act="mcopy" title="Salin judul dan artis">📋</button>' : '') + '</div>' +
    '<div class="cxs">Judul dan artis dibaca dari kontrol media Windows (Spotify, YouTube di browser, dll.). Tombol memakai tombol media sistem.' + (S.mus.lyrics ? ' Lirik dicari di lrclib.net (judul + artis dikirim) ' + (S.mus.lyChip ? 'selama lagu diputar (Lirik di chip nyala).' : 'saat kartu ini dibuka.') + (S.mus.lyTr !== 'mati' ? ' Teks lirik ikut dikirim ke 9Router lokal untuk ' + (S.mus.lyTr === 'romaji' ? 'romaji.' : 'terjemahan.') : '') : '') + '</div>';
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
const nxtSeg = (k, cur, defs) => '<div class="cxseg">' + defs.map(([v, l]) => '<button class="cxbtn' + (String(cur) === String(v) ? ' on' : '') + '" data-act="nset" data-k="' + k + '" data-v="' + v + '">' + l + '</button>').join('') + '</div>';
function nextCfg() {   // v244
  const Y = S.nxt;
  return '<div class="cxmh">Isi chip</div>' + cfgBtns('nxt', [['hideEmpty', 'Auto-sembunyi', 'Sembunyi bila kosong'], ['count', 'Hitung mundur', 'Hitung mundur di chip (sisi kanan Auto)'], ['today', 'Hanya hari ini', 'Chip hanya menampilkan acara hari ini'], ['allday', 'Acara seharian', 'Bila tak ada acara berjam, tampilkan acara seharian hari ini'], ['h12', 'Jam 12 jam']]) +
    '<div class="cxmh">Sisi kanan chip</div>' + nxtSeg('right', Y.right, [['auto', 'Auto'], ['hitung', 'Hitung mundur'], ['jumlah', 'Jumlah hari ini'], ['none', 'Kosong']]) +
    '<div class="cxmh">Kartu</div>' + cfgBtns('nxt', [['nxBox', 'Kotak Berikutnya'], ['seg', 'Tombol rentang', 'Tombol Hari ini / 7 hari / 30 hari'], ['form', 'Formulir tambah'], ['src', 'Label sumber', 'Label kalender .ics dan acara berulang']]) +
    '<div class="cxmh">Rentang awal kartu</div>' + nxtSeg('view', Y.view, [['h', 'Hari ini'], ['7', '7 hari'], ['30', '30 hari']]) +
    '<div class="cxmh">Maks baris di kartu</div>' + nxtSeg('max', Y.max, [[10, '10'], [24, '24'], [50, '50']]) +
    '<div class="cxmh">Sumber dan pengingat</div>' + cfgBtns('nxt', [['ics', 'Kalender .ics', 'Ikutkan acara dari file .ics (chip, kartu, pengingat)'], ['remind', 'Pengingat acara', 'Iris mengingatkan sebelum dan saat acara mulai']]) +
    '<div class="cxmh">Pengingat sebelum acara (menit)</div>' + nxtSeg('lead', Y.lead, [[5, '5'], [10, '10'], [15, '15'], [30, '30']]) +
    '<div class="cxs">Hanya mengubah tampilan dan pengingat; acara tetap tersimpan. Semua juga bisa lewat /widget atur agenda.</div>';
}
const tdoSeg = (k, cur, defs) => '<div class="cxseg">' + defs.map(([v, l]) => '<button class="cxbtn' + (String(cur) === String(v) ? ' on' : '') + '" data-act="tset" data-k="' + k + '" data-v="' + v + '">' + l + '</button>').join('') + '</div>';
function todoCfg() {   // v243
  const Y = S.tdo;
  return '<div class="cxmh">Isi chip</div>' + cfgBtns('tdo', [['hideEmpty', 'Auto-sembunyi', 'Sembunyi bila tak ada tugas'], ['openN', 'Hitung sisa', 'Hitung yang belum selesai (angka Auto)'], ['overdue', 'Tanda terlambat', 'Tanda lewat tenggat'], ['prio', 'Tanda ❗', 'Tanda bila ada tugas prioritas yang belum selesai'], ['due', 'Jam tenggat', 'Tampilkan tenggat tugas yang tampil di chip']]) +
    '<div class="cxmh">Angka di chip</div>' + tdoSeg('fmt', Y.fmt, [['auto', 'Auto'], ['persen', 'Persen'], ['hari', 'Hari ini'], ['prio', '❗ Prioritas']]) +
    '<div class="cxmh">Tugas yang ditampilkan di chip</div>' + tdoSeg('top', Y.top, [['urut', 'Urutan'], ['prio', 'Prioritas'], ['tenggat', 'Tenggat'], ['baru', 'Terbaru']]) +
    '<div class="cxmh">Tanda ⏳ bila tenggat dalam</div>' + tdoSeg('soon', Y.soon, [[0, 'Mati'], [30, '30 mnt'], [60, '1 jam'], [180, '3 jam']]) +
    '<div class="cxmh">Kartu</div>' + cfgBtns('tdo', [['bar', 'Bilah progres'], ['group', 'Kelompok tenggat', 'Terlambat / Hari ini / Besok / Nanti (bila 4+ tugas)'], ['hideDone', 'Sembunyi selesai', 'Sembunyikan tugas selesai dari daftar'], ['notes', 'Catatan'], ['labels', 'Label #'], ['snz', 'Tombol +10m', 'Tombol tunda 10 menit saat tenggat dekat']]) +
    '<div class="cxmh">Maks baris di kartu</div>' + tdoSeg('limit', Y.limit, [[0, 'Semua'], [5, '5'], [10, '10'], [20, '20']]) +
    '<div class="cxmh">Pengingat</div>' + cfgBtns('tdo', [['remind', 'Pengingat tenggat', 'Iris mengingatkan 5 menit sebelum dan saat jatuh tempo']]) +
    '<div class="cxs">Hanya mengubah tampilan; yang disembunyikan tetap bisa dibuka lewat /cuaca, /agenda, /todo. Semua juga bisa lewat /widget atur tugas.</div>';
}
const sysSeg = (k, cur, defs) => '<div class="cxseg">' + defs.map(([v, l]) => '<button class="cxbtn' + (String(cur) === String(v) ? ' on' : '') + '" data-act="sset" data-k="' + k + '" data-v="' + v + '">' + l + '</button>').join('') + '</div>';
function sysCfg() {   // v242
  const Y = S.sys;
  return '<div class="cxmh">Bagian di kartu</div>' + cfgBtns('sys', [['disk', 'Penyimpanan'], ['net', 'Jaringan'], ['svc', 'Layanan Iris', 'VOICEVOX, 9Router, Hermes'], ['bat', 'Baterai'], ['cpu', 'CPU', 'Beban CPU rata-rata antar pembacaan'], ['ram', 'RAM'], ['up', 'Uptime', 'Lama komputer menyala']]) +
    '<div class="cxmh">Sisi kanan chip</div>' + sysSeg('right', Y.right, [['auto', 'Auto'], ['net', 'Ping'], ['bat', 'Baterai'], ['cpu', 'CPU'], ['ram', 'RAM'], ['none', 'Kosong']]) +
    '<div class="cxmh">Tampilan disk</div>' + cfgBtns('sys', [['pct', 'Persen terpakai', 'Tampilkan persen terpakai, bukan sisa GB']]) +
    '<div class="cxmh">Disk merah bila sisa di bawah (GB)</div>' + sysSeg('warn', Y.warn, [[5, '5'], [10, '10'], [20, '20'], [50, '50']]) +
    '<div class="cxmh">Server ping</div>' + sysSeg('target', Y.target, [['cf', '1.1.1.1'], ['google', '8.8.8.8'], ['quad9', '9.9.9.9']]) +
    '<div class="cxmh">Perbarui otomatis (detik)</div>' + sysSeg('every', Y.every, [[15, '15'], [30, '30'], [60, '60'], [120, '120']]) +
    '<div class="cxs">Drive: /konteks disk C D Z (maks 6). Semua pengaturan ini juga bisa lewat /konteks sistem. Disk juga merah bila sisa di bawah 10%.</div>';
}
function vSys() {
  const I = sysInfo, ds = I && I.disks ? I.disks : [], net = (I && I.net) || {}, cs = (A.conn && A.conn()) || null, Y = S.sys;
  let h = head('Sistem', sysAt ? 'diperbarui ' + hhmm(sysAt) : 'membaca…', 'sys');
  if (Y.disk) {
    h += '<div class="cxg">Penyimpanan</div>';
    if (!I) h += '<div class="cxe">Membaca drive…</div>';
    else if (!ds.length) h += '<div class="cxe">' + (I.statfs === false ? 'Versi Electron ini belum bisa membaca ruang drive.' : 'Drive tidak terbaca. Atur dengan /konteks disk C Z.') + '</div>';
    else h += ds.map((x) => { const used = x.total > 0 ? Math.round(100 * (1 - x.free / x.total)) : 0, bad = lowDisk(x); return '<div class="cxbar" title="Total ' + fmtB(x.total) + ' · sisa ' + fmtB(x.free) + ' · terpakai ' + used + '%"><span>' + esc(x.d) + '</span><i><u style="width:' + Math.max(3, used) + '%' + (bad ? ';background:var(--danger)' : '') + '"></u></i><span' + (bad ? ' style="color:var(--danger)"' : '') + '>' + (Y.pct ? 'terpakai ' + used + '%' : 'sisa ' + fmtB(x.free)) + '</span></div>'; }).join('');
  }
  const ms = (v) => (v == null ? '<span style="color:var(--danger)">tidak menjawab</span>' : v + ' ms');
  if (Y.net && I) h += '<div class="cxg">Jaringan</div><div class="cxr"><span>Server Iris (lokal)</span><span>' + ms(net.server) + '</span></div><div class="cxr"><span>Internet (' + SYS_TGT[Y.target] + ')</span><span>' + ms(net.internet) + '</span></div>';
  else if (Y.net) h += '<div class="cxg">Jaringan</div>';
  if (Y.svc) {   // v253: baris Server Iris + waktu respons; sebelumnya seluruh blok hilang bila server tak terhubung
    if (!Y.net) h += '<div class="cxg">Layanan</div>';
    h += svcRows(cs);
  }
  if (Y.cpu || Y.ram || Y.up) {
    h += '<div class="cxg">Komputer</div>';
    if (!sysSt) h += '<div class="cxe">Membaca…</div>';
    else {
      const bar = (n, v, lab) => '<div class="cxbar"><span>' + n + '</span><i><u style="width:' + Math.max(3, Math.round(v)) + '%' + (v >= 90 ? ';background:var(--danger)' : '') + '"></u></i><span' + (v >= 90 ? ' style="color:var(--danger)"' : '') + '>' + lab + '</span></div>';
      if (Y.cpu) h += sysStN > 1 ? bar('CPU', sysSt.cpu, Math.round(sysSt.cpu) + '%') : '<div class="cxr"><span>CPU</span><span>mengukur…</span></div>';
      if (Y.ram) h += bar('RAM', sysSt.ram, sysSt.usedGB.toFixed(1) + '/' + sysSt.totalGB.toFixed(1) + 'G');
      if (Y.up) h += '<div class="cxr"><span>Menyala</span><span>' + dhm(sysSt.uptime) + '</span></div>';
    }
  }
  if (bat && Y.bat) {
    h += '<div class="cxg">Baterai</div><div class="cxr"><span>' + (bat.charging ? 'Mengisi' : 'Memakai baterai') + '</span><span>' + Math.round(bat.level * 100) + '%</span></div>';
    const t = bat.charging ? bat.chargingTime : bat.dischargingTime;
    if (typeof t === 'number' && isFinite(t) && t > 0) h += '<div class="cxr"><span>' + (bat.charging ? 'Penuh dalam' : 'Perkiraan sisa') + '</span><span>' + dhm(t) + '</span></div>';
  }
  h += '<div class="cxf"><button class="cxbtn" data-act="sysr">Perbarui</button></div>' +
    '<div class="cxs">Hanya angka: ruang drive, waktu sambung ke server Iris lokal dan ' + SYS_TGT[Y.target] + ', serta beban CPU / RAM bila dinyalakan. Tidak ada isi drive yang dibaca dan tidak ada data yang dikirim. Pilih drive: /konteks disk C Z (auto = C + drive aplikasi). Bagian lain: ikon ⚙ atau /konteks sistem.</div>' + cfgPanel('sys') + hideBtn('sys', 'chip ini');
  return h;
}
// v255: baris layanan dipakai bersama kartu Sistem dan kartu Iris
function svcRows(cs) {
  const L = { ok: '✅ aktif', warn: '⚠ bermasalah', down: '❌ mati' };
  let h = '<div class="cxr"><span>Server Iris</span><span>' + (cs ? '✅ terhubung' : '❌ tidak terhubung') + '</span></div>';
  if (cs) {
    const msOf = (k) => (cs.ms && Number.isFinite(cs.ms[k]) ? cs.ms[k] : null);
    h += [['voicevox', 'VOICEVOX'], ['ninerouter', '9Router'], ['hermes', 'Hermes']].map(([k, n]) => {
      const m = msOf(k);
      const lab = cs[k] === 'ok' && m != null && m >= 1500 ? '🐢 lambat' : (L[cs[k]] || '—');   // >= 1,5 dtk dianggap lambat
      return '<div class="cxr"><span>' + n + '</span><span>' + lab + (m != null ? ' · ' + m + ' ms' : '') + '</span></div>';
    }).join('');
  }
  return h;
}
const IRIS_SVC = [['voicevox', 'VOICEVOX'], ['ninerouter', '9Router'], ['hermes', 'Hermes']];
const irisDot = (st) => '<i class="cxdot ' + st + '"></i>';
// eslint-disable-next-line no-unused-vars -- sengaja dibiarkan (chip dinonaktifkan permanen, lihat catatan di atas)
function irisChip() {
  const cs = (A.conn && A.conn()) || null, slowOf = (k) => cs && cs[k] === 'ok' && cs.ms && Number.isFinite(cs.ms[k]) && cs.ms[k] >= 1500;
  const st = IRIS_SVC.map(([k]) => (cs ? cs[k] : 'off'));
  let b = 'Semua layanan aktif', cls = '';
  if (!cs) { b = 'Server tidak terhubung'; cls = 'bad'; }
  else {
    const down = IRIS_SVC.filter(([k]) => cs[k] === 'down').map((x) => x[1]), warn = IRIS_SVC.filter(([k]) => cs[k] === 'warn').map((x) => x[1]), slow = IRIS_SVC.filter(([k]) => slowOf(k)).map((x) => x[1]);
    if (down.length) { b = down.join(', ') + ' mati'; cls = 'bad'; }
    else if (warn.length) { b = warn.join(', ') + ' bermasalah'; cls = 'warn'; }
    else if (slow.length) { b = slow.join(', ') + ' lambat'; cls = 'warn'; }
  }
  return chip('iris', '🛰 Iris', st.map(irisDot).join(''), esc(b), 'Status layanan Iris; klik untuk detail', cls);
}
function vIris() {
  const cs = (A.conn && A.conn()) || null;
  return head('Status Iris', cs ? 'layanan lokal' : 'tidak terhubung') + svcRows(cs) +
    '<div class="cxf"><button class="cxbtn" data-act="tosys">Detail sistem</button></div>' + hideBtn('iris', 'chip Iris');
}
function vTimer() {
  const T = timerNow();
  let h = head('Timer', T ? esc(T.label) : 'tidak ada timer berjalan');
  if (T) {
    h += '<div class="cxbig"><span class="ic">' + (T.pomo === 'work' ? '🍅' : T.pomo === 'break' ? '☕' : '⏱') + '</span><b class="cxTm">' + fmtT(T.left) + '</b></div>' +
      '<div class="cxf"><button class="cxbtn" data-act="tmadd" data-v="5">+5 menit</button><button class="cxbtn" data-act="tmx">Batalkan</button></div>';
  } else {
    h += '<div class="cxf">' + [5, 10, 25].map((m) => '<button class="cxbtn" data-act="tmgo" data-v="' + m + '">' + m + ' mnt</button>').join('') + '<button class="cxbtn" data-act="tmgo" data-v="25" data-l="Fokus" data-p="work">🍅 Fokus 25</button></div>';
  }
  return h + hideBtn('timer', 'chip timer');
}
const VIEWS = { iris: vIris, timer: vTimer, clock: vClock, next: vNext, todo: vTodo, music: vMusic, sys: vSys, app: vApp };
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
  const c = rail.querySelector('[data-w="' + popW + '"]'), rr = rail.getBoundingClientRect(), H = window.innerHeight, VE = viewEdge(), W = VE.R;   // v258: W = tepi kanan yang terlihat
  // v191: kartu detail (cuaca dll.) dulu mulai dari tepi rel dan lebarnya 262 px, jadi menimpa badan karakter. Sekarang diletakkan di sisi yang bebas dari badan:
  // kiri badan kalau muat, kalau tidak kanan badan; masih tidak muat -> dipersempit ke sisi yang lebih lapang (isi membungkus).
  pop.style.width = '';
  const pw = pop.offsetWidth || 262;
  let left = Math.max(6 + VE.L, Math.min(rr.left, W - pw - 8)), width = 0;
  try {
    const ch = A.gid('char');
    if (ch) {
      const r = ch.getBoundingClientRect(), G = 8;
      const webx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--webx')) || 0;
      const minL = 6 + webx + VE.L, maxR = W - 6, bL = r.left + BODY_M, bR = r.right - BODY_M;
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
  // kartu detail tidak boleh menutupi deretan chip: coba kiri rel, lalu kanan badan (dipersempit bila perlu, minimal 150 px)
  try {
    const ch = A.gid('char'), w0 = width || pw;
    if (ch && rr.width > 4 && left < rr.right && left + w0 > rr.left) {
      const r = ch.getBoundingClientRect(), G = 8, webx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--webx')) || 0;
      const minL = 6 + webx + VE.L, maxR = W - 6, rightX = Math.max(r.right - BODY_M, rr.right) + G;
      const roomL = rr.left - G - minL, dekat = rr.right + G;
      if (roomL >= w0) left = rr.left - G - w0;
      else if (maxR - rightX >= w0) left = rightX;
      else {
        // jendela sempit: lebih baik menutupi sebagian karakter daripada menutupi chip
        const roomR = maxR - dekat, w = Math.floor(Math.min(w0, Math.max(roomL, roomR)));
        if (w >= 150) { left = roomR >= roomL ? dekat : rr.left - G - w; if (w < pw) width = w; }
      }
    }
  } catch { /* pakai posisi di atas */ }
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
  popW = w; cardRoom(true); pop.classList.add('open'); renderPop(true); if (w === 'sys') refreshSys(); if (w === 'music') { musKey('warm'); lyEnsure(); if (!lyTimer) lyTimer = setInterval(lyTick, 250); } else if (lyTimer) { clearInterval(lyTimer); lyTimer = null; }   // panggang pekerja tombol media supaya tombol pertama juga instan
  try { api().setIgnoreMouse(false); } catch { /* abaikan */ }
  armClose(); try { A.hudSoon(); } catch { /* abaikan */ }
}
function cardRoom(on) { try { window.companion.cardRoom(on); } catch { /* preload lama */ } }
function closePop() { cardRoom(false); tEdit = null; pop.classList.remove('open'); popW = null; clearTimeout(popTimer); if (lyTimer) { clearInterval(lyTimer); lyTimer = null; } }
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
    if (act === 'tg') { const t = S.todos.find((x) => x.id === id); if (t) { if (t.rep && !t.done) { const d = advanceTodo(t); note('Berikutnya ' + dueLabel(d) + ': ' + t.t, 'happy'); } else { t.done = !t.done; t.doneAt = t.done ? Date.now() : 0; } touch(); save(); } }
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
    else if (act === 'ecopy') { const nw = Date.now(), lim = evView === 'h' ? startOfDay(nw) + 86400000 : nw + (evView === '30' ? 31 : 8) * 86400000, LL = allEvents().filter((e) => evEnd(e) > nw && e.at < lim).slice(0, S.nxt.max); const ok = await copyText(LL.map((e) => dayLabel(e.at, nw) + ' ' + (e.allDay ? '(seharian)' : evT(e.at)) + ' ' + e.title).join('\n')); note(ok ? 'Agenda disalin (' + LL.length + ').' : 'Gagal menyalin agenda.', ok ? 'happy' : 'worried'); }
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
    else if (act === 'icsr') { const r = await refreshIcs(); note(r && r.ok ? 'Kalender dimuat ulang (' + S.ics.length + ' kejadian).' : 'Gagal membaca ulang berkas .ics' + (r && r.error ? ': ' + r.error : '') + '.', r && r.ok ? 'happy' : 'worried'); }   // v255
    else if (act === 'city') { const v = cl((pop.querySelector('#cxCity') || {}).value, 80); if (v) { const r = await refreshWx(true, v); if (!r.ok) note('Cuaca: ' + (r.error || 'gagal'), 'worried'); else { const ci = pop.querySelector('#cxCity'); if (ci) ci.value = ''; } } }
    else if (act === 'tosys') { openPop('sys'); return; }   // v255
    else if (act === 'tmadd') { if (A.timerAdd) A.timerAdd(Number(el.dataset.v) || 5); }   // v254
    else if (act === 'tmx') { if (A.timerCancel) A.timerCancel(); closePop(); }
    else if (act === 'tmgo') { if (A.timerStart) A.timerStart(Number(el.dataset.v) || 25, el.dataset.l || '', el.dataset.p || null); }
    else if (act === 'wxr') { const r = await refreshWx(true); if (!r.ok) note('Cuaca: ' + (r.error || 'gagal'), 'worried'); }   // v251
    else if (act === 'sysr') { await refreshSys(); }
    else if (act === 'nset') { const k = el.dataset.k, L = NXT_ENUM[k], v = (k === 'lead' || k === 'max') ? Number(el.dataset.v) : el.dataset.v; if (L && L.includes(v)) { S.nxt[k] = v; if (k === 'view') evView = v; touch(); save(); } }   // v244
    else if (act === 'tset') { const k = el.dataset.k, L = TDO_ENUM[k], v = (k === 'soon' || k === 'limit') ? Number(el.dataset.v) : el.dataset.v; if (L && L.includes(v)) { S.tdo[k] = v; touch(); save(); } }   // v243
    else if (act === 'sset') { const k = el.dataset.k, L = SYS_ENUM[k], v = (k === 'warn' || k === 'every') ? Number(el.dataset.v) : el.dataset.v; if (L && L.includes(v)) { S.sys[k] = v; touch(); save(); await refreshSys(); } }   // v242
    else if (act === 'mk') { musPress(el.dataset.k); }
    else if (act === 'ccfg') cfgOpen[el.dataset.w] = !cfgOpen[el.dataset.w];
    else if (act === 'cset') { const g = el.dataset.g, k = el.dataset.k; if (CFG_KEYS[g] && CFG_KEYS[g].includes(k)) { S[g][k] = !S[g][k]; if (g === 'mus' && k === 'hist') { if (S.mus.hist) musLogged = ''; else S.mus.log = []; } if (g === 'mus' && k === 'lyChip' && S.mus.lyChip) S.mus.lyrics = true; lyChipSeen = ''; touch(); save(); if (g === 'sys') refreshSys(); } }
    else if (act === 'mpre') musPreset(el.dataset.v);
    else if (act === 'mspd') { if (MUS_SPD.includes(el.dataset.v)) { S.mus.spd = el.dataset.v; touch(); save(); } }
    else if (act === 'mhx') { S.mus.log = []; touch(); save(); }
    else if (act === 'mcopy') await musCopy();
    else if (act === 'lyre') { lyForce = true; lyReset(''); lyEnsure(); }
    else if (act === 'lyform') { const pk = curPick(); lyForm.open = true; lyForm.q = pk && pk.s ? pk.s : ly.st === 'none' && ly.comp ? (ly.comp.a ? ly.comp.a + ' - ' : '') : cl(media && media.t ? (media.t.includes(' - ') || !media.a ? media.t : media.a + ' - ' + media.t) : '', 120); }
    else if (act === 'lyno') lyForm.open = false;
    else if (act === 'lygo') { const f = pop.querySelector('#cxLyQ'), v = cl(f ? f.value : lyForm.q, 120); if (!v) { if (f) f.focus(); return; } lyForm.open = false; lySetPick({ s: v, k: 0 }); lyRefetch(); }
    else if (act === 'lyalt') { if (ly.alt && ly.alt.n > 1) { const pk = curPick(); lySetPick({ s: pk ? pk.s : '', k: (ly.alt.i + 1) % ly.alt.n }); lyRefetch(); } }
    else if (act === 'lyclr') { lySetPick(null); lyRefetch(); }
    else if (act === 'lysug') { const g = lySuggest(); if (g) lySetOff(g.ms); }
    else if (act === 'lysx') lySugSkip.add(songKey());
    else if (act === 'lytr') { const order = ['mati', 'romaji', 'indo']; lySetTr(order[(order.indexOf(S.mus.lyTr) + 1) % 3]); }
    else if (act === 'lyoff') { const v = Number(el.dataset.v); if (v === 500 || v === -500) lySetOff(curOff() + v); }
    else if (act === 'appreset') { S.appTime = { day: dayKey(), cats: {} }; touch(); save(); }
    else if (act === 'appoff') { S.appTrack = false; touch(); save(); applyProbe(); closePop(); tick(true); return; }
  } finally { popBusy = false; }
  tick(true); renderPop(act === 'ted' || act === 'tadd' || act === 'evadd' || act === 'eq' || act === 'erep'); armClose();
  if (act === 'ssa') setTimeout(() => { try { const f = pop.querySelector('#cxSin'); if (f) f.focus(); } catch { /* abaikan */ } }, 30);
  if (act === 'lyform') setTimeout(() => { try { const f = pop.querySelector('#cxLyQ'); if (f) { f.focus(); f.select(); } } catch { /* abaikan */ } }, 30);
}

// ---------- perintah garis miring ----------
const onoff = (a) => (/^(nyala|on|ya|aktif)$/i.test(a) ? true : /^(mati|off|tidak|nonaktif)$/i.test(a) ? false : undefined);
function summary() {
  const now = Date.now(), d = new Date(now), P = [];
  P.push(['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() + ' pukul ' + hhmm(now));
  const e = nextEvent(now); if (e) P.push('agenda berikutnya ' + dayLabel(e.at, now).toLowerCase() + ' ' + hhmm(e.at) + ' "' + e.title + '"');
  const open = S.todos.filter((t) => !t.done); if (open.length) P.push(open.length + ' tugas belum selesai' + (open.some((t) => t.due && t.due < now) ? ' (' + open.filter((t) => t.due && t.due < now).length + ' terlambat)' : '') + ', teratas "' + sortTodos().filter((t) => !t.done)[0].t + '"');
  const w = wxNow(); if (w) { P.push('cuaca' + (S.place ? ' ' + S.place.split(',')[0] : '') + ' ' + WX(w.code, w.day)[1].toLowerCase() + ' ' + deg(w.t)); const nr = wxNextRain(w, 12); if (nr) P.push('hujan sekitar jam ' + nr.t.slice(11, 13) + '.00 (' + nr.rain + '%)'); }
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
const WCFG = { jam: ['clk', { '12jam': 'h12', tanggal: 'date', cuaca: 'wx', fahrenheit: 'fahr' }], agenda: ['nxt', { kosong: 'hideEmpty', hitung: 'count', seharian: 'allday', ics: 'ics', hariini: 'today', '12jam': 'h12', ingat: 'remind', kotak: 'nxBox', tombol: 'seg', form: 'form', sumber: 'src' }], tugas: ['tdo', { kosong: 'hideEmpty', belum: 'openN', lewat: 'overdue', prioritas: 'prio', tenggat: 'due', bar: 'bar', kelompok: 'group', selesai: 'hideDone', catatan: 'notes', label: 'labels', tunda: 'snz', ingat: 'remind' }] };
const NXT_KEY = { kanan: 'right', sebelum: 'lead', tampil: 'view', baris: 'max' };   // v244: pilihan bertingkat /widget atur agenda
const TDO_KEY = { angka: 'fmt', chip: 'top', segera: 'soon', baris: 'limit' };   // v243: pilihan bertingkat /widget atur tugas
function widgetCfgCmd(rest) {   // /widget atur [jam|agenda|tugas <pilihan> [nyala|mati]]
  const e = WCFG[rest[0] === 'todo' ? 'tugas' : rest[0]];
  if (!e) {
    const on = (x) => (x ? 'nyala' : 'mati'), c = S.clk, n = S.nxt, t = S.tdo;
    report(['Pengaturan chip:', '• jam: 12jam ' + on(c.h12) + ' | tanggal ' + on(c.date) + ' | cuaca ' + on(c.wx) + ' | fahrenheit ' + on(c.fahr), '• agenda: kosong (sembunyi) ' + on(n.hideEmpty) + ' | hitung mundur ' + on(n.count), '• tugas: kosong (sembunyi) ' + on(t.hideEmpty) + ' | belum (hitung yang belum selesai) ' + on(t.openN) + ' | lewat ' + on(t.overdue),
      '• agenda lanjut: seharian ' + on(n.allday) + ' | ics ' + on(n.ics) + ' | hariini ' + on(n.today) + ' | 12jam ' + on(n.h12) + ' | ingat ' + on(n.remind) + ' | kotak ' + on(n.nxBox) + ' | tombol ' + on(n.seg) + ' | form ' + on(n.form) + ' | sumber ' + on(n.src) + ' | kanan ' + n.right + ' | sebelum ' + n.lead + ' | tampil ' + n.view + ' | baris ' + n.max,
      '• tugas lanjut: prioritas ' + on(t.prio) + ' | tenggat ' + on(t.due) + ' | bar ' + on(t.bar) + ' | kelompok ' + on(t.group) + ' | selesai (sembunyi) ' + on(t.hideDone) + ' | catatan ' + on(t.notes) + ' | label ' + on(t.labels) + ' | tunda ' + on(t.snz) + ' | ingat ' + on(t.remind) + ' | angka ' + t.fmt + ' | chip ' + t.top + ' | segera ' + t.soon + ' | baris ' + t.limit,
      'Ubah: /widget atur <jam|agenda|tugas> <pilihan> [nyala|mati]   (lagu: /lagu atur)   Agenda: kanan <' + NXT_ENUM.right.join('|') + '>  sebelum <' + NXT_ENUM.lead.join('|') + '>  tampil <' + NXT_ENUM.view.join('|') + '>  baris <' + NXT_ENUM.max.join('|') + '>   Tugas: angka <' + TDO_ENUM.fmt.join('|') + '>  chip <' + TDO_ENUM.top.join('|') + '>  segera <' + TDO_ENUM.soon.join('|') + '>  baris <' + TDO_ENUM.limit.join('|') + '>']);
    return true;
  }
  if (e[0] === 'nxt' && NXT_KEY[rest[1]]) {   // v244
    const E = NXT_KEY[rest[1]], v = (E === 'lead' || E === 'max') ? Number(rest[2]) : rest[2];
    if (!NXT_ENUM[E].includes(v)) { report(['Pilihan ' + rest[1] + ': ' + NXT_ENUM[E].join(' | ') + '   (/widget atur agenda ' + rest[1] + ' <pilihan>)']); return true; }
    S.nxt[E] = v; if (E === 'view') evView = v; touch(); save(); tick(true); railPlace(); note('Pengaturan agenda "' + rest[1] + '": ' + v + '.', 'neutral'); return true;
  }
  if (e[0] === 'tdo' && TDO_KEY[rest[1]]) {   // v243
    const E = TDO_KEY[rest[1]], v = (E === 'soon' || E === 'limit') ? Number(rest[2]) : rest[2];
    if (!TDO_ENUM[E].includes(v)) { report(['Pilihan ' + rest[1] + ': ' + TDO_ENUM[E].join(' | ') + '   (/widget atur tugas ' + rest[1] + ' <pilihan>)']); return true; }
    S.tdo[E] = v; touch(); save(); tick(true); railPlace(); note('Pengaturan tugas "' + rest[1] + '": ' + v + '.', 'neutral'); return true;
  }
  const [g, M] = e, k = M[rest[1]];
  if (!k) { report(['Pilihan ' + rest[0] + ': ' + Object.keys(M).join(' | ') + '   (/widget atur ' + rest[0] + ' <pilihan> [nyala|mati])']); return true; }
  const v = onoff(rest[2]); S[g][k] = v === undefined ? !S[g][k] : v;
  touch(); save(); tick(true); railPlace(); note('Pengaturan ' + rest[0] + ' "' + rest[1] + '": ' + (S[g][k] ? 'nyala' : 'mati') + '.', 'neutral');
  return true;
}
// ---------- v245: bahasa alami -> perintah "/" ----------
// nl(teks) menerjemahkan kalimat biasa ("tampilkan cpu di kartu sistem", "tambah agenda besok jam 9 rapat DPL") menjadi perintah yang SAMA dengan yang diketik
// pengguna ("/konteks sistem cpu nyala", "/agenda besok 09:00 rapat DPL"). Tidak ada aksi baru dan tidak ada LLM: hasilnya lewat slashCmd, jadi tiap nilai tetap divalidasi
// oleh cmd(). Mengembalikan {slash} | {slashes:[...]} | {msg} (hanya pesan, mis. pilihan angka yang tidak ada) | null (bukan perintah: biarkan jadi obrolan).
// Sengaja ketat: harus diawali kata kerja (atau chip / kartu / widget), pendek, bukan kalimat tanya, dan harus menyebut tugas / agenda / sistem sekaligus pilihan yang dikenal.
// Penghapusan agenda atau tugas TIDAK lewat jalur ini.
const NL_LEAD = /^((hei|hai|halo|oke|ok|iris|tolong|coba|dong|ayo|bisa|bisakah|boleh|ya|iya|yaudah|nah|terus|lalu|yuk|mohon)[\s,.!]+)+/i;
const NL_TRAIL = /(?:\s+(?:dong|donk|ya|yah|deh|nih|please|dulu|sekarang))*[\s,.!?]*$/i;
const NL_VERB = /^(ubah|ganti|atur|aturkan|setel|set|pasang|tampilkan|munculkan|perlihatkan|tunjukkan|sembunyikan|hilangkan|singkirkan|matikan|nyalakan|hidupkan|aktifkan|nonaktifkan|pakai|gunakan|batasi|jangan|ingatkan|perbarui|ikutkan|chip|kartu|widget|tambah|tambahkan|tambahin|buat|buatkan|bikin|bikinkan|catat|catatkan|masukkan|jadwalkan|tulis|tuliskan|tandai|centang|selesaikan|bersihkan|buang|tunda|lihat|buka|bukakan|bukain|sebutkan|bacakan|apa|agenda|tugas|agendaku|tugasku|todoku|jadwalku|todo|sistem|ping|ambang|angka|pengingat)\b/i;
const NL_ON = /\b(nyalakan|hidupkan|aktifkan|tampilkan|munculkan|perlihatkan|tunjukkan|pakai|gunakan|tambahkan|ikutkan)\b/;
const NL_OFF = /\b(matikan|sembunyikan|hilangkan|nonaktifkan|singkirkan|jangan|tidak usah|nggak usah|gak usah)\b/;
const NL_NUM = { lima: 5, sepuluh: 10, 'lima belas': 15, 'dua puluh': 20, 'tiga puluh': 30, 'lima puluh': 50, satu: 1, tiga: 3, enam: 6 };
const nlN = (x) => { const k = String(x || '').trim().toLowerCase(); return /^\d+$/.test(k) ? parseInt(k, 10) : (NL_NUM[k] !== undefined ? NL_NUM[k] : NaN); };
const nlNums = (s) => (String(s).match(/\d+/g) || []).join(' ');
function nlAgenda(rest) {   // "besok jam 9 malam rapat DPL" -> "/agenda besok 21:00 rapat DPL"
  let s = ' ' + String(rest || '').trim() + ' ', date = '', hh = -1, mm = 0, m;
  m = s.match(/\s(?:jam|pukul|pkl)\.?\s+(\d{1,2})(?:[.:](\d{2}))?\s*(pagi|siang|sore|malam|subuh)?(?=\s)/i) || s.match(/\s(\d{1,2})[:.](\d{2})()(?=\s)/);
  if (m) {
    hh = parseInt(m[1], 10); mm = m[2] ? parseInt(m[2], 10) : 0; const part = (m[3] || '').toLowerCase();
    if ((part === 'sore' || part === 'malam') && hh < 12) hh += 12; else if (part === 'malam' && hh === 12) hh = 0; else if (part === 'siang' && hh >= 1 && hh <= 6) hh += 12;
    s = s.replace(m[0], ' ');
  }
  const d1 = s.match(/\s(hari ini|besok|lusa)(?=\s)/i), d2 = s.match(/\s(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2})(?=\s)/);
  if (d1) { const w = d1[1].toLowerCase(); if (w === 'besok') date = 'besok'; else if (w === 'lusa') { const t = new Date(Date.now() + 2 * 86400000); date = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); } s = s.replace(d1[0], ' '); }
  else if (d2) { date = d2[1]; s = s.replace(d2[0], ' '); }
  const title = s.replace(/\s+/g, ' ').trim().replace(/^(?:untuk|tentang|acara|:|-|,)\s*/i, '').trim();
  if (hh < 0 || hh > 23 || mm > 59) return { msg: 'Jam berapa agendanya? Contoh: tambah agenda besok jam 9 rapat DPL' };
  if (!title) return { msg: 'Judul agendanya apa? Contoh: tambah agenda besok jam 9 rapat DPL' };
  return { slash: '/agenda ' + (date ? date + ' ' : '') + pad(hh) + ':' + pad(mm) + ' ' + title.slice(0, 80) };
}
const NL_SYS_B = [['disk', /\b(penyimpanan|disk|drive)\b/], ['jaringan', /\b(jaringan|ping|internet)\b/], ['layanan', /\b(layanan|voicevox|9router|hermes)\b/], ['baterai', /\bbaterai\b/], ['cpu', /\bcpu\b/], ['ram', /\b(ram|memori)\b/], ['uptime', /\buptime\b|\blama (?:komputer |pc )?menyala\b/], ['persen', /\b(persen|persentase)\b/]];
const NL_TDO_B = [['belum', /\b(hitung sisa|sisa tugas|jumlah (?:yang )?belum)\b/], ['lewat', /\b(terlambat|lewat tenggat|kelewat)\b/], ['prioritas', /\bprioritas\b/], ['tenggat', /\b(jam tenggat|tenggat|deadline)\b/], ['bar', /\b(bilah|progres|progress|bar)\b/], ['kelompok', /\b(kelompok|kelompokkan|pengelompokan|grup)\b/], ['catatan', /\bcatatan\b/], ['label', /\b(label|tag|hashtag)\b/], ['tunda', /\btombol\s+(?:tunda|\+?10\s*m)\b/], ['ingat', /\b(pengingat|ingatkan)\b/]];
const NL_NXT_B = [['hitung', /\b(hitung mundur|countdown)\b/], ['seharian', /\b(seharian|sepanjang hari|all day)\b/], ['ics', /\b(ics|kalender)\b/], ['kotak', /\bkotak\b/], ['tombol', /\btombol\s+(?:rentang|hari ini|7 hari|30 hari)\b/], ['form', /\b(formulir|form)\b/], ['sumber', /\blabel sumber\b/], ['ingat', /\b(pengingat|ingatkan)\b/]];
function nlSettings(lo) {
  const wT = /\b(tugas|todo|to-do)\b/.test(lo), wA = /\b(agenda|jadwal)\b/.test(lo), wS = /\bsistem\b/.test(lo) || (/\b(disk|drive|penyimpanan)\b/.test(lo) && /\b(ambang|merah|chip|kartu|widget)\b/.test(lo));
  if ((wT ? 1 : 0) + (wA ? 1 : 0) + (wS ? 1 : 0) !== 1) return null;
  const off = NL_OFF.test(lo), on = !off && NL_ON.test(lo), val = off ? 'mati' : 'nyala';
  const pre = wT ? '/widget atur tugas ' : wA ? '/widget atur agenda ' : '/konteks sistem ';
  const bad = (name, L) => ({ msg: 'Pilihan ' + name + ': ' + L.join(' | ') });
  const en = []; let m;   // pilihan bertingkat dulu; bila ada yang cocok, saklar biasa tidak ikut
  const pick = (name, v, L) => en.push(L.includes(v) ? pre + name + ' ' + v : bad(name, L));
  if (wS) {
    if (/\bkanan\b/.test(lo) && (m = lo.match(/\b(auto|otomatis|ping|jaringan|baterai|cpu|ram|kosongkan|kosong)\b/))) pick('kanan', { auto: 'auto', otomatis: 'auto', ping: 'net', jaringan: 'net', baterai: 'bat', cpu: 'cpu', ram: 'ram', kosong: 'none', kosongkan: 'none' }[m[1]], SYS_ENUM.right);
    else if (/\b(ambang|batas|merah|peringatan)\b/.test(lo) && (m = lo.match(/\b(\d+)\s*(?:gb|g)\b/))) pick('ambang', parseInt(m[1], 10), SYS_ENUM.warn);
    else if (/\bping\b/.test(lo) && (m = lo.match(/\b(google|8\.8\.8\.8|cloudflare|1\.1\.1\.1|quad9|9\.9\.9\.9)\b/))) pick('ping', /google|8\.8/.test(m[1]) ? 'google' : /quad9|9\.9/.test(m[1]) ? 'quad9' : 'cf', SYS_ENUM.target);
    else if (/\b(tiap|setiap|per|interval)\b/.test(lo) && (m = lo.match(/\b(\d+)\s*(detik|dtk|menit|mnt)\b/))) pick('tiap', parseInt(m[1], 10) * (/^(menit|mnt)$/.test(m[2]) ? 60 : 1), SYS_ENUM.every);
  } else if (wT) {
    if ((/\bangka\b/.test(lo) || (/\bchip\b/.test(lo) && /\b(jadi|menjadi|sebagai|ganti|ubah|format)\b/.test(lo))) && (m = lo.match(/\b(persen|persentase|hari ini|prioritas|otomatis|auto|biasa)\b/))) pick('angka', { persen: 'persen', persentase: 'persen', 'hari ini': 'hari', prioritas: 'prio', otomatis: 'auto', auto: 'auto', biasa: 'auto' }[m[1]], TDO_ENUM.fmt);
    else if (/\b(teratas|utama|yang tampil|ditampilkan|yang muncul)\b/.test(lo) && (m = lo.match(/\b(urutan|prioritas|tenggat|terbaru|baru)\b/))) pick('chip', { urutan: 'urut', prioritas: 'prio', tenggat: 'tenggat', terbaru: 'baru', baru: 'baru' }[m[1]], TDO_ENUM.top);
    else if (/\b(segera|⏳)/.test(lo)) { const v = off ? 0 : /\b(30 menit|setengah jam)\b/.test(lo) ? 30 : /\b(1 jam|satu jam|60 menit)\b/.test(lo) ? 60 : /\b(3 jam|tiga jam)\b/.test(lo) ? 180 : -1; if (v >= 0) pick('segera', v, TDO_ENUM.soon); }
    else if (/\b(batasi|maks|maksimal|paling banyak|cuma|hanya)\b/.test(lo) && (m = lo.match(/\b(\d+|lima|sepuluh|dua puluh)\s*(?:baris|tugas|item)\b/))) pick('baris', nlN(m[1]), TDO_ENUM.limit);
    else if (/\b(semua baris|tanpa batas)\b/.test(lo)) pick('baris', 0, TDO_ENUM.limit);
  } else {
    if (/\bkanan\b/.test(lo) && (m = lo.match(/\b(auto|otomatis|hitung mundur|hitung|jumlah|kosongkan|kosong)\b/))) pick('kanan', { auto: 'auto', otomatis: 'auto', 'hitung mundur': 'hitung', hitung: 'hitung', jumlah: 'jumlah', kosong: 'none', kosongkan: 'none' }[m[1]], NXT_ENUM.right);
    else if ((m = lo.match(/\b(\d+)\s*menit\s+(sebelum|sebelumnya|lebih awal|dulu)\b/))) pick('sebelum', parseInt(m[1], 10), NXT_ENUM.lead);
    else if (/\b(rentang|tampilan awal|awalnya|default|bawaan)\b/.test(lo) && (m = lo.match(/\b(hari ini|7 hari|seminggu|30 hari|sebulan)\b/))) pick('tampil', { 'hari ini': 'h', '7 hari': '7', seminggu: '7', '30 hari': '30', sebulan: '30' }[m[1]], NXT_ENUM.view);
    else if ((m = lo.match(/\b(\d+)\s*baris\b/))) pick('baris', parseInt(m[1], 10), NXT_ENUM.max);
  }
  if (en.length) { const bm = en.find((x) => typeof x !== 'string'); if (bm) return bm; return en.length === 1 ? { slash: en[0] } : { slashes: en }; }
  const out = [];
  if (/\bkosong\b|tidak ada (?:tugas|agenda)/.test(lo) && (wT || wA)) out.push(pre + 'kosong ' + (/\b(jangan|tetap|walau|meski|biarpun|tidak usah|nggak usah|gak usah)\b/.test(lo) ? 'mati' : 'nyala'));
  else if (on || off) {
    const L = wS ? NL_SYS_B : wT ? NL_TDO_B : NL_NXT_B;
    for (const [k, re] of L) if (re.test(lo)) out.push(pre + k + ' ' + val);
    if (wT && /\b(yang\s+)?(sudah |telah )?selesai\b/.test(lo) && !/belum selesai/.test(lo)) out.push(pre + 'selesai ' + (off ? 'nyala' : 'mati'));   // "sembunyikan tugas selesai" = SEMBUNYI nyala
  }
  if (!out.length && wA) {   // frasa yang sudah jelas artinya tanpa kata kerja ("chip agenda hanya hari ini")
    if (/\b(?:hanya|cuma|khusus)\s+hari ini\b|\bhari ini\s+(?:saja|aja)\b/.test(lo)) out.push(pre + 'hariini ' + val);
    else if (/\b12\s*jam\b|\bam\/?pm\b/.test(lo)) out.push(pre + '12jam ' + val);
    else if (/\b24\s*jam\b/.test(lo)) out.push(pre + '12jam ' + (off ? 'nyala' : 'mati'));
  }
  const uniq = Array.from(new Set(out));
  return uniq.length ? (uniq.length === 1 ? { slash: uniq[0] } : { slashes: uniq }) : null;
}
// v248 (v249: ditambah favorit, salin, baris lirik, info, segarkan, saran, status, bantuan; catatan: NL_TRAIL membuang "sekarang" dan "ya" di akhir kalimat sebelum aturan ini dicek): perintah ngobrol seputar lirik dan lagu. Dipanggil dari nl() SEBELUM gerbang kata kerja karena kalimatnya tidak selalu diawali kata kerja ("lirik telat", "lagu apa ini").
// Sengaja ketat (diawali/diakhiri tepat). Mengembalikan {slash} | {slashes} | null.
function nlLirik(lo) {
  let m;
  const AMT = (x) => { const a = /(\d+(?:[.,]\d+)?)\s*(?:detik|dtk)/.exec(x); let n = a ? parseFloat(a[1].replace(',', '.')) : 0.5; if (!(n > 0)) n = 0.5; return String(Math.min(n, 30)).replace('.', ','); };
  if ((m = lo.match(/^(tampilkan|munculkan|nyalakan|hidupkan|aktifkan|sembunyikan|hilangkan|matikan|nonaktifkan)\s+lirik(?:\s?nya)?\s+(?:di|pada)\s+(?:chip|rel)(?:\s+(?:lagu|musik))?$/))) {
    return /^(tampilkan|munculkan|nyalakan|hidupkan|aktifkan)$/.test(m[1]) ? { slashes: ['/lagu atur lirik nyala', '/lagu atur lirikchip nyala'] } : { slash: '/lagu atur lirikchip mati' };
  }
  if (/^(?:(?:ganti|cari|coba)\s+lirik(?:\s?nya)?\s+(?:versi\s+)?lain|lirik(?:\s?nya)?\s+(?:salah|bukan(?:\s+(?:itu|yang\s+ini))?|beda|(?:nggak|gak|tidak|ga)\s+cocok)(?:\s+(?:deh|nih|sih|ya))?)$/.test(lo)) return { slash: '/lagu lirik lain' };
  if (/^(?:reset|atur ulang|kembalikan|normalkan)\s+(?:geseran\s+|geser\s+)?lirik(?:\s?nya)?(?:\s+(?:lagu\s+)?ini)?$/.test(lo)) return { slash: '/lagu lirik geser 0' };
  if ((m = lo.match(/^(geser|majukan|mundurkan|percepat|perlambat|lambatkan)\s+lirik(?:\s?nya)?((?:\s+(?:jadi|agak|sedikit|lebih|cepat|maju|awal|lambat|mundur|akhir|sekitar|setengah|\d+(?:[.,]\d+)?|detik|dtk|lagi))*)$/))) {
    const v = m[1], r = m[2];
    const dir = /^(majukan|percepat)$/.test(v) ? 1 : /^(mundurkan|perlambat|lambatkan)$/.test(v) ? -1 : /\b(lambat|mundur|akhir)\b/.test(r) ? -1 : /\b(cepat|maju|awal)\b/.test(r) ? 1 : 0;
    if (dir) return { slash: '/lagu lirik geser ' + (dir > 0 ? '+' : '-') + AMT(r) };
    return null;
  }
  if ((m = lo.match(/^lirik(?:\s?nya)?\s+(?:(?:terlalu|agak|kok|masih|sedikit)\s+)*(telat|ketinggalan|lambat|lama|kecepetan|kecepatan|duluan|cepat)(?:\s+(?:banget|deh|ya|dong|nih|sih))?$/))) {
    return { slash: '/lagu lirik geser ' + (/^(telat|ketinggalan|lambat|lama)$/.test(m[1]) ? '+' : '-') + '0,5' };
  }
  if (/^(?:(?:ini|itu)\s+)?(?:lagu|musik)\s+(?:apa|siapa)(?:\s+(?:ini|itu|ya|sih))?$/.test(lo) || /^(?:lagu|musik)\s+(?:yang\s+)?(?:lagi|sedang)\s+(?:diputar|main|diputer)\s+(?:apa|siapa)(?:\s+(?:ya|sih))?$/.test(lo) || /^(?:judul|nama)\s+lagu(?:\s?nya)?\s+(?:ini\s+)?(?:apa|siapa)$/.test(lo)) return { slash: '/lagu info' };
  if (/^(?:(?:tampilkan|ubah|ganti|pakai|jadikan|buat)\s+)?lirik(?:\s?nya)?\s+(?:jadi\s+|ke\s+|pakai\s+|dalam\s+)?romaji$/.test(lo) || /^romaji\s+lirik(?:\s?nya)?$/.test(lo) || /^lirik\s+(?:jepang|jp)(?:\s?nya)?\s+(?:(?:nggak|gak|tidak|ga|belum)\s+)?(?:bisa\s+)?(?:kebaca|dibaca|terbaca|ngerti|dimengerti)$/.test(lo)) return { slash: '/lagu lirik romaji' };
  if (/^(?:(?:tampilkan|ubah|ganti|pakai)\s+)?(?:terjemah(?:kan|an)?|artikan)\s+lirik(?:\s?nya)?(?:\s+(?:ke|jadi|dalam)\s+(?:bahasa\s+)?indonesia)?$/.test(lo) || /^(?:tampilkan\s+)?lirik(?:\s?nya)?\s+(?:dalam\s+|pakai\s+|ke\s+)?(?:bahasa\s+)?indonesia$/.test(lo)) return { slash: '/lagu lirik indo' };
  if (/^(?:(?:tampilkan|kembalikan|pakai)\s+)?lirik(?:\s?nya)?\s+(?:yang\s+|ke\s+)?asli$/.test(lo) || /^kembalikan\s+lirik(?:\s?nya)?\s+(?:ke\s+)?asli$/.test(lo) || /^(?:matikan|hilangkan|nonaktifkan)\s+(?:terjemahan|terjemah|romaji)\s+lirik(?:\s?nya)?$/.test(lo)) return { slash: '/lagu lirik asli' };
  if (/^(?:simpan|favoritkan|tambahkan|masukkan|tambah)\s+(?:lagu\s+(?:ini|itu)|(?:ini|itu))\s*(?:ke\s+)?(?:favorit|favorite|fav)?$/.test(lo) && /(lagu|favorit|fav)/.test(lo)) return { slash: '/lagu simpan' };
  if (/^(?:tampilkan|lihat|buka|munculkan)\s+(?:daftar\s+)?(?:lagu\s+)?favorit(?:\s?(?:ku|saya|aku))?$/.test(lo) || /^lagu\s+favorit(?:\s?(?:ku|saya|aku))?$/.test(lo)) return { slash: '/lagu favorit' };
  if (/^salin\s+(?:judul\s+)?lagu(?:\s?nya)?(?:\s+(?:ini|itu))?$/.test(lo) || /^salin\s+judul(?:\s?nya)?$/.test(lo)) return { slash: '/lagu salin' };
  if (/^salin\s+lirik(?:\s?nya)?(?:\s+(?:lagu\s+)?(?:ini|itu))?$/.test(lo)) return { slash: '/lagu lirik salin' };
  if (/^(?:baris\s+lirik|lirik\s+baris)(?:\s+(?:yang\s+)?(?:barusan|saat ini|ini))?(?:\s+(?:apa|sih))?$/.test(lo) || /^lirik\s+(?:yang\s+)?(?:lagi|sedang)\s+(?:dinyanyikan|dinyanyiin)(?:\s+apa)?$/.test(lo)) return { slash: '/lagu lirik baris' };
  if (/^(?:lirik\s+(?:dari\s+)?mana|sumber\s+lirik(?:nya)?|lirik\s+(?:ini\s+)?(?:dari\s+)?(?:mana|siapa))$/.test(lo)) return { slash: '/lagu lirik info' };
  if (/^(?:(?:cari|ambil)\s+(?:ulang\s+)?lirik(?:\s?nya)?\s+(?:lagi|ulang)|segarkan\s+lirik(?:\s?nya)?|muat\s+ulang\s+lirik(?:\s?nya)?)$/.test(lo)) return { slash: '/lagu lirik segarkan' };
  if (/^(?:pakai|terapkan|ikuti)\s+saran\s+(?:geseran|geser)(?:\s+lirik)?$/.test(lo)) return { slash: '/lagu lirik saran' };
  if (/^(?:status|ringkasan|cek)\s+(?:kartu\s+)?(?:lagu|musik|lirik)(?:\s?nya)?$/.test(lo)) return { slash: '/lagu status' };
  if (/^(?:bantuan|perintah|daftar\s+perintah)\s+(?:lagu|musik|lirik)$/.test(lo)) return { slash: '/lagu bantuan' };
  if (/^putar\s+ulang(?:\s+lagu(?:\s?nya)?(?:\s+ini)?)?(?:\s+dari\s+(?:awal|nol))?$/.test(lo) || /^(?:mulai\s+ulang|ulang|ulangi)\s+lagu(?:\s?nya)?(?:\s+ini)?(?:\s+dari\s+(?:awal|nol))?$/.test(lo) || /^(?:putar|mulai)\s+lagu(?:\s?nya)?(?:\s+ini)?\s+dari\s+(?:awal|nol)$/.test(lo)) return { slash: '/lagu ulang' };
  return null;
}
// v250: tenggat bahasa sehari-hari untuk tugas: "buat web deadline besuk jam 9" -> "/todo buat web !besok 09:00".
// Dikenali: hari ini, besok / besuk / esok, lusa, senin..sabtu (juga "hari minggu"), minggu depan, 25/12, "25 desember", "tanggal 25";
// jam 9, jam 9.30, jam 9 malam, jam setengah 6 sore, 14:30; tiap hari / tiap minggu; urgent / penting = prioritas.
const NL_WD = { senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6, minggu: 0, ahad: 0 };
const NL_MON = { januari: 0, jan: 0, februari: 1, feb: 1, maret: 2, mar: 2, april: 3, apr: 3, mei: 4, juni: 5, jun: 5, juli: 6, jul: 6, agustus: 7, agu: 7, agt: 7, september: 8, sep: 8, sept: 8, oktober: 9, okt: 9, november: 10, nov: 10, desember: 11, des: 11 };
function nlDue(str) {   // -> {s: teks tanpa frasa waktu, off: hari dari sekarang | null, hh, mm} ; hh < 0 = tanpa jam
  let s = ' ' + String(str || '').replace(/\s+/g, ' ').trim() + ' ', off = null, hh = -1, mm = 0, m;
  const MK = '\u0001';
  m = s.match(/\s(?:jam|pukul|pkl)\.?\s+(setengah\s+)?(\d{1,2})(?:[.:](\d{2}))?(?:\s*(pagi|siang|sore|malam|subuh))?(?=[\s,.]|$)/i);
  let part = '';
  if (m) { hh = parseInt(m[2], 10); mm = m[3] ? parseInt(m[3], 10) : 0; part = (m[4] || '').toLowerCase(); if (m[1]) { hh -= 1; mm = 30; } }
  else if ((m = s.match(/\s(\d{1,2})[:.](\d{2})(?:\s*(pagi|siang|sore|malam))?(?=[\s,.]|$)/i))) { hh = parseInt(m[1], 10); mm = parseInt(m[2], 10); part = (m[3] || '').toLowerCase(); }
  if (m) {
    if ((part === 'sore' || part === 'malam') && hh >= 1 && hh < 12) hh += 12; else if (part === 'malam' && hh === 12) hh = 0; else if (part === 'siang' && hh >= 1 && hh <= 6) hh += 12;
    if (hh > 23 || mm > 59) { hh = -1; mm = 0; } else s = s.replace(m[0], ' ' + MK + ' ');
  }
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const dayOff = (y, mo, d) => { let dt = new Date(y, mo, d); if (dt.getDate() !== d) return null; if (dt < t0) { dt = new Date(y + 1, mo, d); } return Math.round((dt - t0) / 86400000); };
  const dm = [
    [/\s(hari ini|hr ini|malam ini|sore ini|pagi ini|siang ini)(?=[\s,.]|$)/i, (x) => { if (/malam/i.test(x[1]) && hh < 0) { hh = 20; } if (/sore/i.test(x[1]) && hh < 0) { hh = 16; } return 0; }],
    [/\s(besok|besuk|esok|bsk)(?: (?:pagi|siang|sore|malam))?(?=[\s,.]|$)/i, (x) => { if (hh < 0) { const q = /(pagi|siang|sore|malam)/i.exec(x[0]); if (q) hh = { pagi: 8, siang: 12, sore: 16, malam: 20 }[q[1].toLowerCase()]; } return 1; }],
    [/\s(lusa)(?=[\s,.]|$)/i, () => 2],
    [/\s(?:(?:pada\s+)?(?:minggu|pekan) depan)(?=[\s,.]|$)/i, () => 7],
    [/\s(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?=[\s,.]|$)/, (x) => dayOff(t0.getFullYear(), parseInt(x[2], 10) - 1, parseInt(x[1], 10))],
    [/\s(?:tanggal|tgl)\.?\s+(\d{1,2})(?:\s+(?:bulan\s+)?([a-z]{3,9}))?(?=[\s,.]|$)/i, (x) => { const d = parseInt(x[1], 10), mo = x[2] ? NL_MON[x[2].toLowerCase()] : undefined; if (x[2] && mo === undefined) return null; if (mo !== undefined) return dayOff(t0.getFullYear(), mo, d); let dt = new Date(t0.getFullYear(), t0.getMonth(), d); if (dt.getDate() !== d) return null; if (dt < t0) dt = new Date(t0.getFullYear(), t0.getMonth() + 1, d); return dt.getDate() === d ? Math.round((dt - t0) / 86400000) : null; }],
    [/\s(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|sep|sept|okt|nov|des)(?=[\s,.]|$)/i, (x) => dayOff(t0.getFullYear(), NL_MON[x[2].toLowerCase()], parseInt(x[1], 10))],
    [/\s(?:hari\s+)?(senin|selasa|rabu|kamis|jum'?at|sabtu|ahad|minggu)(?:\s+depan)?(?=[\s,.]|$)/i, (x) => { const w = NL_WD[x[1].toLowerCase().replace("jumat", "jumat")]; if (w === undefined) return null; if (w === 0 && !/hari\s+minggu/i.test(x[0])) return null; let d = (w - t0.getDay() + 7) % 7; if (d === 0) d = 7; return d; }],
  ];
  for (const [re, fn] of dm) {
    const x = s.match(re); if (!x) continue;
    const r = fn(x); if (r === null || r === undefined) continue;
    off = r; s = s.replace(x[0], ' ' + MK + ' '); break;
  }
  if (off === null && hh < 0) return { s: s.replace(/\s+/g, ' ').trim(), off: null, hh: -1, mm: 0 };
  s = s.replace(new RegExp('(?:\\s+(?:deadline|dedlen|dead line|tenggat(?: waktu)?|batas(?: waktu)?|paling lambat|selambat-lambatnya|sebelum|sampai|hingga|due|pada|di|pukul|jam|hari|tanggal|tgl|untuk|nya))*\\s*' + MK + '(?:\\s*(?:,|dan|-)?\\s*' + MK + ')*(?:\\s+nya)?', 'gi'), ' ');
  s = s.replace(/\s+(?:deadline|dedlen|dead line|tenggat(?: waktu)?|batas(?: waktu)?|paling lambat|sebelum|sampai|hingga|due|pada|di|dan|untuk)\s*$/i, ' ').replace(/\s+/g, ' ').trim();
  return { s, off, hh, mm };
}
function nlTugas(rest) {   // isi tugas dari kalimat -> {slash} | {msg}
  let s = String(rest || '').trim(), rep = '', p = 0, m;
  if ((m = s.match(/\s*\b(?:tiap|setiap)\s+(hari|minggu|pekan)\b/i))) { rep = /^h/i.test(m[1]) ? 'hari' : 'minggu'; s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim(); }
  if ((m = s.match(/(?:^|\s)(urgent|prioritas(?: tinggi)?|penting(?: banget)?)(?=[\s,.]|$)/i))) { p = 1; s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
  const d = nlDue(s); s = d.s.replace(/^(?:untuk|tentang|:|-|,)\s*/i, '').replace(/[\s,;:\-]+$/, '').trim();
  if (!s) return { msg: 'Tugasnya apa? Contoh: tambah tugas buat web deadline besok jam 9' };
  if (d.off !== null && d.off > 366) return { msg: 'Tenggatnya terlalu jauh, maksimal setahun.' };
  let suf = '';
  if (d.off !== null || d.hh >= 0) {
    const off = d.off === null ? 0 : d.off, hh = d.hh >= 0 ? d.hh : (off === 0 ? 23 : 9), mm = d.hh >= 0 ? d.mm : (off === 0 ? 59 : 0);   // hari ini tanpa jam = akhir hari
    suf = ' !' + (off === 1 ? 'besok ' : off === 2 ? 'lusa ' : off > 2 ? '+' + off + ' ' : '') + pad(hh) + ':' + pad(mm);
  }
  return { slash: '/todo ' + (p ? '!!' : '') + s.slice(0, 120) + (rep ? ' tiap ' + (rep === 'hari' ? 'hari' : 'minggu') : '') + suf };
}
function nl(raw) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 180 || t[0] === '/' || /^https?:\/\//i.test(t)) return null;
  t = t.replace(NL_LEAD, '').replace(NL_TRAIL, '').trim();
  t = t.replace(/\b(besuk|besoq|esok|bsk)\b/gi, 'besok');   // v250: ragam ejaan "besok"
  if (t && t.length <= 80) { const r0 = nlLirik(t.toLowerCase().replace(/[,!?;…"“”()]/g, ' ').replace(/\s+/g, ' ').trim()); if (r0) return r0; }   // v248
  if (!t || t.split(' ').length > 16 || !NL_VERB.test(t)) return null;
  if (/^(apakah|siapa|kenapa|mengapa|gimana|bagaimana|kapan|dimana|di mana|berapa|mana|kok|masa|bukannya)\b/i.test(t)) return null;
  const lo = t.toLowerCase().replace(/[,!?;…"“”()]/g, ' ').replace(/\s+/g, ' ').trim();
  let m;
  const T = '(?:tugas|todo|to-do)', A = '(?:agenda|jadwal|acara)', ADD = '(?:tambah\\w*|buat\\w*|bikin\\w*|catat\\w*|masukkan|tulis\\w*)';
  // --- tugas ---
  if ((m = t.match(new RegExp('^' + ADD + '\\s+(?:satu\\s+)?(?:ke\\s+)?(?:daftar\\s+)?' + T + '(?:\\s+baru)?\\s*[:\\-,]?\\s+(.{2,})$', 'i'))) || (m = t.match(/^(?:tugas|todo)\s+baru\s*[:\-]\s*(.{2,})$/i))) return nlTugas(m[1]);
  if ((m = lo.match(/^(?:tandai|centang|selesaikan|beres(?:kan|in)?)\s+tugas\s+(?:nomor\s+|no\.?\s*|ke\s*)?(\d+(?:\s*(?:,|dan|&)?\s*\d+)*)(?:\s+(?:sudah\s+)?(?:selesai|beres|done))?$/)) || (m = lo.match(/^tugas\s+(?:nomor\s+|no\.?\s*)?(\d+(?:\s*(?:,|dan|&)?\s*\d+)*)\s+(?:sudah\s+)?(?:selesai|beres|done)$/))) return { slash: '/todo selesai ' + nlNums(m[1]) };
  if ((m = lo.match(/^(?:buka lagi|buka ulang|batalkan (?:centang|selesai))\s+tugas\s+(?:nomor\s+|no\.?\s*)?(\d+(?:\s*(?:,|dan|&)?\s*\d+)*)$/))) return { slash: '/todo buka ' + nlNums(m[1]) };
  if (/^(?:bersihkan|buang)\s+(?:semua\s+)?tugas\s+(?:yang\s+)?(?:sudah\s+)?selesai$/.test(lo)) return { slash: '/todo bersih' };
  if ((m = lo.match(/^tunda\s+tugas\s+(?:nomor\s+|no\.?\s*)?(\d+)(?:\s+(?:selama\s+)?(\d+)\s*(?:menit|mnt))?$/))) return { slash: '/todo tunda ' + m[1] + (m[2] ? ' ' + m[2] : '') };
  if (/^(?:lihat|tampilkan|munculkan|tunjukkan|sebutkan|bacakan)\s+(?:daftar\s+)?(?:tugas|todo|to-do)(?:ku|\s+saya|\s+aku)?$/.test(lo) || /^(?:apa\s+(?:saja|aja)\s+)?(?:tugasku|tugas saya|todoku)(?:\s+apa\s+(?:saja|aja))?$/.test(lo)) return { slash: '/todo daftar' };
  // --- agenda ---
  if ((m = t.match(new RegExp('^(?:' + ADD + '|jadwalkan)\\s+(?:satu\\s+)?(?:ke\\s+)?' + A + '(?:\\s+baru)?\\s*[:\\-,]?\\s+(.{3,})$', 'i'))) || (m = t.match(/^agenda\s+baru\s*[:\-]\s*(.{3,})$/i)) || (m = t.match(/^jadwalkan\s+(.{3,})$/i))) return nlAgenda(m[1]);
  if (/^(?:lihat|tampilkan|munculkan|tunjukkan|sebutkan|bacakan)\s+(?:daftar\s+)?(?:agenda|jadwal)(?:ku|\s+saya|\s+aku)?$/.test(lo) || /^(?:apa\s+(?:saja|aja)\s+)?(?:agendaku|jadwalku|agenda saya|jadwal saya)(?:\s+apa\s+(?:saja|aja))?$/.test(lo)) return { slash: '/agenda daftar' };
  if ((m = lo.match(/^(?:buka|bukakan|bukain|lihat)\s+(?:kartu|panel)\s+(tugas|todo|agenda|jadwal)$/))) return { slash: /agenda|jadwal/.test(m[1]) ? '/agenda' : '/todo' };
  // --- lagu dan lirik (v247) ---
  if ((m = lo.match(/^(tampilkan|munculkan|nyalakan|hidupkan|aktifkan|lihat|buka|bukakan|bukain|sembunyikan|hilangkan|matikan|nonaktifkan)\s+(?:kartu\s+|panel\s+)?lirik(?:\s+lagu)?(?:nya)?$/))) {
    const on = /^(tampilkan|munculkan|nyalakan|hidupkan|aktifkan|lihat|buka|bukakan|bukain)$/.test(m[1]);
    return on ? { slashes: ['/lagu atur lirik nyala', '/lagu'] } : { slash: '/lagu atur lirik mati' };   // menyalakan = sekaligus membuka kartu Lagu
  }
  if (/^(?:buka|bukakan|bukain|lihat|tampilkan|munculkan)\s+(?:kartu\s+|panel\s+)?(?:lagu|musik)(?:\s+(?:yang\s+)?(?:sedang\s+)?(?:diputar|main))?$/.test(lo)) return { slash: '/lagu' };
  // --- widget nyala / mati ---
  if ((m = lo.match(/^(tampilkan|munculkan|nyalakan|hidupkan|aktifkan|sembunyikan|hilangkan|matikan|nonaktifkan)\s+(?:semua\s+)?(?:(?:kartu|chip|panel)\s+)?(?:(widget)\s*)?(jam|cuaca|agenda|jadwal|tugas|todo|lagu|musik|sistem|disk|jaringan)?$/)) && (m[2] || m[3])) {
    const v = /^(tampilkan|munculkan|nyalakan|hidupkan|aktifkan)$/.test(m[1]) ? 'nyala' : 'mati';
    return { slash: m[3] ? '/widget ' + (m[3] === 'jadwal' ? 'agenda' : m[3]) + ' ' + v : '/widget ' + v };
  }
  // --- pengaturan kartu ---
  return nlSettings(lo);
}
// v242: /konteks sistem ... (bagian kartu Sistem, sisi kanan chip, ambang disk, jeda, server ping)
const SYS_NAMES = { disk: 'disk', penyimpanan: 'disk', jaringan: 'net', net: 'net', layanan: 'svc', baterai: 'bat', cpu: 'cpu', ram: 'ram', uptime: 'up', persen: 'pct' };
const SYS_KEY = { kanan: 'right', ambang: 'warn', tiap: 'every', ping: 'target' };
function sysCmd(rest) {
  const Y = S.sys, on = (x) => (x ? 'nyala' : 'mati'), k0 = rest[0];
  const done = (msg) => { touch(); save(); tick(true); railPlace(); refreshSys(); note(msg, 'neutral'); return true; };
  if (!k0) {
    report(['Kartu Sistem:', '• bagian: disk ' + on(Y.disk) + ' | jaringan ' + on(Y.net) + ' | layanan ' + on(Y.svc) + ' | baterai ' + on(Y.bat) + ' | cpu ' + on(Y.cpu) + ' | ram ' + on(Y.ram) + ' | uptime ' + on(Y.up) + ' | persen ' + on(Y.pct),
      '• chip kanan: ' + Y.right + ' | ambang disk: ' + Y.warn + ' GB | pembaruan tiap ' + Y.every + ' dtk | ping: ' + SYS_TGT[Y.target] + ' | drive: ' + (S.drives.length ? S.drives.map((x) => x + ':').join(' ') : 'auto'),
      'Ubah: /konteks sistem <disk|jaringan|layanan|baterai|cpu|ram|uptime|persen> [nyala|mati]   kanan <' + SYS_ENUM.right.join('|') + '>   ambang <' + SYS_ENUM.warn.join('|') + '>   tiap <' + SYS_ENUM.every.join('|') + '>   ping <' + SYS_ENUM.target.join('|') + '>']);
    return true;
  }
  if (SYS_NAMES[k0]) { const k = SYS_NAMES[k0], v = onoff(rest[1]); Y[k] = v === undefined ? !Y[k] : v; return done('Kartu sistem "' + k0 + '": ' + on(Y[k]) + '.'); }
  const E = SYS_KEY[k0];
  if (E) {
    const v = (E === 'warn' || E === 'every') ? Number(rest[1]) : rest[1];
    if (!SYS_ENUM[E].includes(v)) { report(['Pilihan ' + k0 + ': ' + SYS_ENUM[E].join(' | ') + '   (/konteks sistem ' + k0 + ' <pilihan>)']); return true; }
    Y[E] = v; return done('Kartu sistem ' + k0 + ': ' + (E === 'target' ? SYS_TGT[v] : v) + '.');
  }
  report(['Format: /konteks sistem [disk|jaringan|layanan|baterai|cpu|ram|uptime|persen] [nyala|mati]   /konteks sistem kanan|ambang|tiap|ping <pilihan>']);
  return true;
}
function cmd(name, arg) {
  arg = String(arg || '').trim();
  const low = arg.toLowerCase(), [w1, ...rest] = low.split(/\s+/), restRaw = arg.replace(/^\S+\s*/, '');
  switch (name) {
    case 'widget': {
      if (w1 === 'atur' || w1 === 'set') return widgetCfgCmd(rest);
      const map = { jam: 'clock', cuaca: 'clock', agenda: 'next', todo: 'todo', tugas: 'todo', lagu: 'music', musik: 'music', disk: 'sys', jaringan: 'sys', sistem: 'sys', app: 'app', aplikasi: 'app', timer: 'timer', pomodoro: 'timer', iris: 'iris', layanan: 'iris' };
      if (!arg) { S.rail = !S.rail; }
      else if (onoff(w1) !== undefined || w1 === 'semua') { S.rail = w1 === 'semua' ? true : onoff(w1); if (S.rail) { S.w.clock = S.w.timer = S.w.iris = S.w.next = S.w.todo = S.w.music = S.w.sys = S.w.app = true; S.media = true; } }   // v170: /widget nyala (atau semua, atau nyala semua) = semua widget menyala lagi; chip aplikasi tetap butuh /konteks app nyala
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
        for (const t of T) { if (val && t.rep && !t.done) advanceTodo(t); else { if (val && !t.done) t.doneAt = Date.now(); t.done = val; if (!val) t.doneAt = 0; } } touch(); save(); tick(true);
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
      if (/^(daftar|list)$/.test(w1)) { const L = allEvents().filter((e) => evEnd(e) > Date.now()).slice(0, 20); report(['Agenda (' + L.length + '):'].concat(L.length ? L.map((e, i) => (i + 1) + '. ' + dayLabel(e.at) + ' ' + (e.allDay ? '(seharian)' : evT(e.at)) + '  ' + e.title + (e.ics ? '  [.ics]' : '')) : ['(kosong)'])); return true; }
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
      const needSong = (msg) => { if (!S.media || !S.w.music) { note('Pembaca lagu mati. Nyalakan dengan /lagu nyala.', 'neutral'); return false; } if (!media || !media.t) { note(msg || 'Tidak ada lagu yang sedang terbaca.', 'neutral'); return false; } return true; };
      const lyNeed = () => {   // v249: pastikan lirik sudah ada sebelum dipakai perintah /lagu lirik baris|salin
        if (!S.mus.lyrics) { note('Lirik mati. Nyalakan dengan /lagu lirik nyala.', 'neutral'); return false; }
        if (ly.st === 'ok') return true;
        if (ly.st === 'load') note('Lirik masih dicari, coba lagi sebentar.', 'neutral');
        else if (ly.st === 'idle') { lyEnsure(); note('Mencari lirik (judul dan artis dikirim ke lrclib.net). Ulangi perintahnya sebentar lagi.', 'neutral'); }
        else note(ly.st === 'none' ? 'Lirik lagu ini tidak ketemu. Coba /lagu lirik cari Artis - Judul.' : 'Lirik gagal dimuat (' + (ly.err || 'jaringan') + '). Coba /lagu lirik segarkan.', 'confused');
        return false;
      }
      const v = onoff(w1);
      if (v !== undefined) { S.media = v; S.w.music = v; touch(); save(); applyProbe(); tick(true); note('Pembaca lagu ' + (v ? 'nyala.' : 'mati.'), 'neutral'); return true; }
      if (w1 === 'riwayat') {
        if (/^(hapus|bersih|clear)$/.test(rest[0] || '')) { S.mus.log = []; touch(); save(); note('Riwayat lagu dihapus.', 'neutral'); return true; }
        if (!S.mus.hist) { report(['Riwayat lagu mati. Nyalakan dengan /lagu atur riwayat nyala']); return true; }
        if (rest[0] === 'cari') {   // v249
          const q = restRaw.replace(/^riwayat\s+cari\s*/i, '').toLowerCase().trim();
          if (!q) { report(['Format: /lagu riwayat cari <kata>']); return true; }
          const hit = S.mus.log.map((x, i) => ({ x, i })).filter(({ x }) => (x.t + ' ' + x.a).toLowerCase().includes(q));
          report(hit.length ? ['Riwayat yang cocok dengan \"' + q + '\":'].concat(hit.map(({ x, i }) => (i + 1) + '. ' + hhmm(x.at) + '  ' + x.t + (x.a ? ' — ' + x.a : ''))) : ['Tidak ada lagu di riwayat yang cocok dengan \"' + q + '\".']); return true;
        }
        if (rest[0] === 'salin') {   // v249
          if (!S.mus.log.length) { note('Riwayat lagu masih kosong.', 'neutral'); return true; }
          copyText(S.mus.log.map((x, i) => (i + 1) + '. ' + x.t + (x.a ? ' — ' + x.a : '')).join('\n')).then((ok) => note(ok ? 'Riwayat lagu disalin.' : 'Gagal menyalin ke clipboard.', ok ? 'happy' : 'worried')); return true;
        }
        report(S.mus.log.length ? ['Riwayat lagu (' + S.mus.log.length + ' terakhir):'].concat(S.mus.log.map((x, i) => (i + 1) + '. ' + hhmm(x.at) + '  ' + x.t + (x.a ? ' — ' + x.a : ''))) : ['Riwayat lagu masih kosong.']);
        return true;
      }
      if (w1 === 'atur' || w1 === 'set') {
        const MAP = { gulir: 'scroll', artis: 'artist', kosong: 'hideEmpty', jeda: 'hidePaused', pemutar: 'player', komentar: 'remark', riwayat: 'hist', mic: 'micPause', lirik: 'lyrics', lirikchip: 'lyChip' }, k = MAP[rest[0]], M = S.mus;
        if (rest[0] === 'reset') {   // v249: kembalikan opsi tampilan ke bawaan (geseran, pilihan lirik, riwayat, favorit tidak disentuh)
          Object.assign(S.mus, { scroll: true, spd: 'normal', artist: true, hideEmpty: false, hidePaused: false, player: true, remark: false, hist: false, micPause: false, lyrics: true, lyChip: false, lyTr: 'mati' }); lyTrReset(); S.mus.log = []; musLogged = ''; lyChipSeen = ''; touch(); save(); tick(true); note('Pengaturan lagu dikembalikan ke bawaan (geseran, pilihan lirik, dan favorit tidak diubah).', 'neutral'); return true;
        }
        if (rest[0] === 'preset') {
          if (musPreset(rest[1])) { tick(true); note('Preset lagu "' + rest[1] + '" diterapkan.', 'happy'); } else report(['Format: /lagu atur preset ringkas|lengkap|senyap']);
        } else if (rest[0] === 'kecepatan') {
          if (MUS_SPD.includes(rest[1])) { M.spd = rest[1]; touch(); save(); tick(true); note('Kecepatan gulir judul: ' + rest[1] + '.', 'neutral'); } else report(['Format: /lagu atur kecepatan lambat|normal|cepat (sekarang: ' + M.spd + ')']);
        } else if (!k) {
          const on = (x) => (x ? 'nyala' : 'mati');
          report(['Pengaturan lagu:', '• gulir judul: ' + on(M.scroll) + ' | artis di chip: ' + on(M.artist) + ' | nama pemutar: ' + on(M.player), '• sembunyi bila kosong: ' + on(M.hideEmpty) + ' | sembunyi bila dijeda: ' + on(M.hidePaused), '• kecepatan gulir: ' + M.spd + ' | komentar lagu baru: ' + on(M.remark) + ' | riwayat: ' + on(M.hist) + ' | jeda saat mic: ' + on(M.micPause) + ' | lirik: ' + on(M.lyrics) + ' | lirik di chip: ' + on(M.lyChip) + (curOff() ? ' (geseran lagu ini ' + fmtOff(curOff()) + ')' : ''),
            'Ubah: /lagu atur <gulir|artis|pemutar|kosong|jeda|komentar|riwayat|mic|lirik|lirikchip> [nyala|mati]   /lagu atur kecepatan lambat|normal|cepat   /lagu atur preset ringkas|lengkap|senyap   /lagu atur reset   /lagu riwayat [hapus]   Semua perintah: /lagu bantuan']);
        } else {
          const v = onoff(rest[1]); M[k] = v === undefined ? !M[k] : v;
          if (k === 'hist') { if (!M.hist) M.log = []; else musLogged = ''; }
          if (k === 'lyrics' && !M.lyrics) lyReset('');
          if (k === 'lyChip' && M.lyChip) M.lyrics = true;   // v248: chip butuh Lirik nyala
          lyChipSeen = '';
          touch(); save(); tick(true); note('Pengaturan lagu "' + rest[0] + '": ' + (M[k] ? 'nyala' : 'mati') + '.', 'neutral');
        }
        return true;
      }
      if (w1 === 'info' || w1 === 'judul') {   // v248: lagu apa ini?
        if (!S.media || !S.w.music) { note('Pembaca lagu mati. Nyalakan dengan /lagu nyala.', 'neutral'); return true; }
        if (!media || !media.t) { note(mediaSeen ? 'Tidak ada lagu yang sedang terbaca.' : 'Masih membaca pemutar, coba lagi sebentar.', 'neutral'); return true; }
        report(['Lagu: ' + media.t + (media.a ? ' — ' + media.a : ''), (mediaPlaying() ? 'sedang diputar' : 'dijeda') + (media.p ? ' di ' + media.p : '') + (curOff() ? ' | geseran lirik ' + fmtOff(curOff()) : '')]);
        return true;
      }
      if (w1 === 'ulang') {   // v248: mulai lagu dari awal. Memakai tombol "sebelumnya": kebanyakan pemutar mengulang lagu bila sudah lewat beberapa detik.
        if (!S.media || !S.w.music) { note('Pembaca lagu mati. Nyalakan dengan /lagu nyala.', 'neutral'); return true; }
        if (!media || !media.t) { note('Tidak ada lagu yang sedang terbaca.', 'neutral'); return true; }
        const rp = rawPos();
        if (rp >= 0 && rp < 3000) { note('Lagunya masih di awal.', 'neutral'); return true; }
        musKey('prev'); note('Lagu diulang dari awal lewat tombol "sebelumnya" (hasilnya bergantung pemutar).', 'neutral'); return true;
      }
      if (w1 === 'lirik') {   // v248: geseran lirik per lagu
        if (rest[0] === 'reset') { S.mus.lyMap = {}; ly.idx = -9; lyChipSeen = ''; touch(); save(); tick(true); note('Semua geseran lirik per lagu dihapus.', 'neutral'); return true; }
        if (rest[0] === 'geser') {
          if (!media || !media.t) { note('Tidak ada lagu yang terbaca, jadi tidak ada lirik untuk digeser.', 'confused'); return true; }
          const a = String(rest[1] || ''), mm = /^([+-])?(\d+(?:[.,]\d+)?)$/.exec(a);
          if (!mm) { report(['Format: /lagu lirik geser +0,5 | -1 | 0', '+ = lirik tampil lebih cepat, - = lebih lambat (detik, maks ' + LY_MAX / 1000 + '). Tanpa tanda = nilai pasti, 0 = normal. Berlaku untuk lagu yang sedang diputar saja.', 'Hapus semua geseran: /lagu lirik reset']); return true; }
          const n = Math.round(parseFloat(mm[2].replace(',', '.')) * 10) * 100, want = mm[1] ? curOff() + (mm[1] === '-' ? -n : n) : n;
          if (Math.abs(want) > LY_MAX) { note('Geseran lirik maksimal ' + LY_MAX / 1000 + ' detik.', 'confused'); return true; }
          lySetOff(want); tick(true); note('Geseran lirik lagu ini: ' + (curOff() ? fmtOff(curOff()) : 'normal (0)') + '.', 'neutral'); return true;
        }
        if (rest[0] === 'lain') {   // v248d: versi lirik berikutnya dari LRCLIB
          if (!media || !media.t) { note('Tidak ada lagu yang terbaca.', 'confused'); return true; }
          if (!(ly.st === 'ok' && ly.alt && ly.alt.n > 1)) { note('Tidak ada versi lirik lain untuk lagu ini. Coba /lagu lirik cari Artis - Judul.', 'neutral'); return true; }
          const pk = curPick(); lySetPick({ s: pk ? pk.s : '', k: (ly.alt.i + 1) % ly.alt.n }); lyRefetch(); note('Mencoba lirik versi lain…', 'neutral'); return true;
        }
        if (rest[0] === 'cari') {
          const qy = cl(restRaw.replace(/^lirik\s+cari\s*/i, ''), 120);
          if (!media || !media.t) { note('Tidak ada lagu yang terbaca.', 'confused'); return true; }
          if (!qy) { report(['Format: /lagu lirik cari Artis - Judul', 'Contoh: /lagu lirik cari LONGMAN - spiral. Pilihan diingat untuk lagu ini; kembali otomatis dengan /lagu lirik otomatis']); return true; }
          lySetPick({ s: qy, k: 0 }); lyRefetch(); note('Mencari lirik: ' + qy, 'neutral'); return true;
        }
        if (rest[0] === 'otomatis') {
          if (rest[1] === 'semua') { S.mus.lyPick = {}; touch(); save(); lyRefetch(); note('Semua pilihan lirik per lagu dihapus.', 'neutral'); return true; }
          lySetPick(null); lyRefetch(); note('Lirik lagu ini kembali otomatis.', 'neutral'); return true;
        }
        if (/^(terjemah|terjemahan|romaji|indo|indonesia|asli)$/.test(rest[0] || '')) {   // v249: tampilan lirik asli / romaji / terjemah Indonesia
          const a = rest[0] === 'terjemah' || rest[0] === 'terjemahan' ? (rest[1] || '') : rest[0];
          const m = /^(romaji|latin)$/.test(a) ? 'romaji' : /^(indo|indonesia|id)$/.test(a) ? 'indo' : /^(asli|mati|off|jepang|jp)$/.test(a) ? 'mati' : '';
          if (!m) { report(['Tampilan lirik sekarang: ' + TR_LABEL[S.mus.lyTr] + (S.mus.lyTr !== 'mati' ? ' (' + (lyTrS.st === 'ok' ? 'siap' : lyTrS.st === 'load' ? 'sedang diproses' : lyTrS.st === 'na' ? 'lirik ini sudah huruf Latin' : lyTrS.st === 'err' ? 'gagal: ' + lyTrS.err : 'menunggu lirik') + ')' : ''),
            'Ubah: /lagu lirik romaji  |  /lagu lirik indo  |  /lagu lirik asli', 'Hanya untuk lirik berhuruf Jepang / Korea / Tionghoa. Teks lirik (bukan judul atau artis) dikirim ke 9Router lokal lalu ke penyedia model; butuh IRIS_LYRIC_MODEL di .env.']); return true; }
          lySetTr(m);
          note(m === 'mati' ? 'Lirik kembali ke teks asli.' : 'Lirik ditampilkan sebagai ' + (m === 'romaji' ? 'romaji' : 'terjemah Indonesia') + ' (teks lirik dikirim ke 9Router lokal untuk diproses). Arahkan kursor ke baris untuk melihat teks asli.', 'neutral'); return true;
        }
        if (rest[0] === 'nyala' || rest[0] === 'mati') {   // v249: pintasan /lagu atur lirik
          S.mus.lyrics = rest[0] === 'nyala'; if (!S.mus.lyrics) lyReset(''); lyChipSeen = ''; touch(); save(); tick(true); note('Lirik ' + (S.mus.lyrics ? 'nyala.' : 'mati.'), 'neutral'); return true;
        }
        if (rest[0] === 'normal') { if (!needSong('Tidak ada lagu yang terbaca.')) return true; lySetOff(0); tick(true); note('Geseran lirik lagu ini dikembalikan ke normal.', 'neutral'); return true; }
        if (rest[0] === 'cepat' || rest[0] === 'lambat') {   // v249: pintasan geser (cepat = +, lambat = -)
          if (!needSong('Tidak ada lagu yang terbaca, jadi tidak ada lirik untuk digeser.')) return true;
          const n = Math.round(parseFloat(String(rest[1] || '0,5').replace(',', '.')) * 10) * 100;
          if (!(n > 0)) { report(['Format: /lagu lirik cepat [detik]  atau  /lagu lirik lambat [detik]   (bawaan 0,5)']); return true; }
          const want = curOff() + (rest[0] === 'lambat' ? -n : n);
          if (Math.abs(want) > LY_MAX) { note('Geseran lirik maksimal ' + LY_MAX / 1000 + ' detik.', 'confused'); return true; }
          lySetOff(want); tick(true); note('Geseran lirik lagu ini: ' + (curOff() ? fmtOff(curOff()) : 'normal (0)') + '.', 'neutral'); return true;
        }
        if (rest[0] === 'saran') {   // v249: terapkan saran geseran yang tampil di kartu
          const sg = lySuggest(); if (!sg) { note('Tidak ada saran geseran untuk lagu ini.', 'neutral'); return true; }
          lySetOff(sg.ms); tick(true); note('Geseran saran diterapkan: ' + fmtOff(curOff()) + '.', 'neutral'); return true;
        }
        if (rest[0] === 'segarkan' || rest[0] === 'ulang') { if (!needSong()) return true; lyForce = true; lyRefetch(); note('Mencari lirik ulang…', 'neutral'); return true; }
        if (rest[0] === 'baris') {   // v249: baris yang sedang dinyanyikan dan berikutnya
          if (!needSong()) return true;
          if (!lyNeed()) return true;
          if (!lySync()) { note('Lirik lagu ini tanpa waktu, jadi baris sekarang tidak diketahui. Lihat di kartu /lagu.', 'neutral'); return true; }
          const i = lyIdx(curPos()), L = ly.lines;
          const at = (k) => (L[k] && L[k].s ? lyTrAt(k) || L[k].s : ''), cur = at(i);
          report(['♪ ' + (cur || '(belum mulai / jeda instrumen)') + (cur && lyTrAt(i) ? '   [asli: ' + L[i].s + ']' : ''), '   berikutnya: ' + (at(i + 1) || at(i + 2) || '-')]); return true;
        }
        if (rest[0] === 'salin') {   // v249: salin seluruh lirik (tanpa waktu) ke clipboard, tidak ditampilkan di chat
          if (!needSong()) return true;
          if (!lyNeed()) return true;
          if (!ly.lines.length) { note('Lagu ini instrumental atau tanpa teks lirik.', 'neutral'); return true; }
          copyText(songLabel() + '\n\n' + lyPlain()).then((ok) => note(ok ? 'Lirik disalin ke clipboard.' : 'Gagal menyalin ke clipboard.', ok ? 'happy' : 'worried')); return true;
        }
        if (rest[0] === 'info') {   // v249: lirik yang dipakai sekarang
          if (!needSong()) return true;
          const pk = curPick();
          report(['Lirik: ' + (ly.st === 'ok' ? 'LRCLIB' + (ly.meta && ly.meta.n ? ' · ' + (ly.meta.a ? ly.meta.a + ' — ' : '') + ly.meta.n : '') + (ly.synced ? ' (berwaktu)' : ' (tanpa waktu)') + (ly.instr ? ' (instrumental)' : '') + (ly.alt && ly.alt.n > 1 ? ' · versi ' + (ly.alt.i + 1) + '/' + ly.alt.n : '') : ly.st === 'none' ? 'tidak ketemu' : ly.st === 'err' ? 'galat ' + ly.err : 'belum dicari'),
            'Tampilan: ' + TR_LABEL[S.mus.lyTr] + ' | Geseran: ' + (curOff() ? fmtOff(curOff()) : 'normal') + ' | pilihan manual: ' + (pk ? (pk.s ? '\"' + pk.s + '\"' : '') + (pk.k ? ' versi ' + (pk.k + 1) : '') : 'otomatis')]); return true;
        }
        if (rest[0] === 'daftar') {   // v249: lagu yang punya geseran atau pilihan manual
          const ks = Array.from(new Set(Object.keys(S.mus.lyMap).concat(Object.keys(S.mus.lyPick))));
          report(ks.length ? ['Lagu dengan geseran / pilihan lirik (' + ks.length + '):'].concat(ks.map((k, i) => (i + 1) + '. ' + k.replace('\u0001', ' — ') + (S.mus.lyMap[k] ? '  [' + fmtOff(S.mus.lyMap[k]) + ']' : '') + (S.mus.lyPick[k] ? '  [manual]' : '')), ['Hapus semua: /lagu lirik reset (geseran) dan /lagu lirik otomatis semua (pilihan manual)']) : ['Belum ada geseran atau pilihan lirik yang tersimpan.']); return true;
        }
        report(['/lagu lirik romaji | indo | asli   tampilan lirik Jepang yang bisa dibaca', '/lagu lirik baris | salin | info | segarkan | daftar | saran   /lagu lirik nyala|mati   /lagu lirik cepat|lambat [detik]   /lagu lirik normal', '/lagu lirik geser +0,5 | -1 | 0   geser lirik lagu ini (per lagu)', '/lagu lirik reset   hapus semua geseran', '/lagu lirik lain   coba versi lirik berikutnya', '/lagu lirik cari Artis - Judul   cari manual', '/lagu lirik otomatis [semua]   lupakan pilihan manual']); return true;
      }
      if (w1 === 'bantuan' || w1 === 'help' || w1 === '?') {   // v249
        report(['Perintah /lagu:',
          '• kartu & pembaca: /lagu  |  /lagu nyala|mati  |  /lagu status  |  /lagu info  |  /lagu salin',
          '• tombol media: /lagu play|jeda  |  /lagu next|lewati  |  /lagu prev|sebelumnya  |  /lagu ulang  |  /lagu volume naik|turun [1-10]  |  /lagu bisu',
          '• riwayat: /lagu riwayat [hapus|cari <kata>|salin]',
          '• favorit: /lagu simpan  |  /lagu favorit [hapus <no|semua>|salin]',
          '• lirik: /lagu lirik [romaji|indo|asli|baris|salin|info|segarkan|daftar|saran|nyala|mati|normal|cepat [n]|lambat [n]|geser +n|-n|0|reset|lain|cari Artis - Judul|otomatis [semua]]',
          '• pengaturan: /lagu atur [<opsi> nyala|mati | kecepatan | preset | reset]']);
        return true;
      }
      if (w1 === 'status') {   // v249: ringkasan satu layar
        const on = (x) => (x ? 'nyala' : 'mati');
        report(['Status lagu:', '• pembaca: ' + on(S.media && S.w.music) + ' | lagu: ' + (songLabel() || (mediaSeen ? 'tidak ada' : 'belum terbaca')) + (media && media.t ? ' (' + (mediaPlaying() ? 'diputar' : 'dijeda') + (media.p ? ' di ' + media.p : '') + ')' : ''),
          '• lirik: ' + on(S.mus.lyrics) + ' | di chip: ' + on(S.mus.lyChip) + ' | sumber: ' + (ly.st === 'ok' ? 'LRCLIB' + (ly.synced ? ' (berwaktu)' : ' (tanpa waktu)') : ly.st === 'none' ? 'tidak ketemu' : ly.st === 'err' ? 'galat ' + ly.err : 'belum dicari'),
          '• geseran lagu ini: ' + (curOff() ? fmtOff(curOff()) : 'normal') + ' | geseran tersimpan: ' + Object.keys(S.mus.lyMap).length + ' lagu | pilihan lirik manual: ' + Object.keys(S.mus.lyPick).length + ' lagu',
          '• favorit: ' + S.mus.fav.length + ' | riwayat: ' + (S.mus.hist ? S.mus.log.length + ' lagu' : 'mati')]);
        return true;
      }
      if (w1 === 'salin' || w1 === 'copy') {   // v249: salin judul lagu
        if (!needSong()) return true;
        copyText(songLabel()).then((ok) => note(ok ? 'Judul lagu disalin.' : 'Gagal menyalin ke clipboard.', ok ? 'happy' : 'worried')); return true;
      }
      if (w1 === 'simpan' || w1 === 'favorit' || w1 === 'fav') {   // v249: lagu favorit (lokal, maks 30)
        const sub = rest[0] || '';
        if (w1 === 'simpan' || sub === 'tambah' || sub === 'simpan') {
          if (!needSong()) return true;
          if (favIdx() >= 0) { note('Lagu ini sudah ada di favorit.', 'neutral'); return true; }
          if (S.mus.fav.length >= 30) { note('Favorit penuh (maks 30). Hapus dulu dengan /lagu favorit hapus <no>.', 'confused'); return true; }
          S.mus.fav.unshift({ t: cl(media.t, 120), a: cl(media.a, 120), at: Date.now() }); touch(); save(); note('Disimpan ke favorit: ' + cl(songLabel(), 60), 'happy'); return true;
        }
        if (sub === 'hapus') {
          if (rest[1] === 'semua') { S.mus.fav = []; touch(); save(); note('Semua favorit dihapus.', 'neutral'); return true; }
          const nums = Array.from(new Set(rest.slice(1).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= S.mus.fav.length)));
          if (!nums.length) { report(['Format: /lagu favorit hapus <nomor ...> atau /lagu favorit hapus semua', S.mus.fav.length ? 'Lihat nomor: /lagu favorit' : 'Favorit masih kosong.']); return true; }
          S.mus.fav = S.mus.fav.filter((_, i) => !nums.includes(i + 1)); touch(); save(); note(nums.length + ' favorit dihapus.', 'neutral'); return true;
        }
        if (sub === 'salin') {
          if (!S.mus.fav.length) { note('Favorit masih kosong.', 'neutral'); return true; }
          copyText(S.mus.fav.map((x, i) => (i + 1) + '. ' + x.t + (x.a ? ' — ' + x.a : '')).join('\n')).then((ok) => note(ok ? 'Daftar favorit disalin.' : 'Gagal menyalin ke clipboard.', ok ? 'happy' : 'worried')); return true;
        }
        report(S.mus.fav.length ? ['Lagu favorit (' + S.mus.fav.length + '):'].concat(S.mus.fav.map((x, i) => (i + 1) + '. ' + x.t + (x.a ? ' — ' + x.a : '')), ['Tambah: /lagu simpan  |  Hapus: /lagu favorit hapus <no|semua>  |  Salin: /lagu favorit salin']) : ['Favorit masih kosong. Simpan lagu yang sedang diputar dengan /lagu simpan.']);
        return true;
      }
      if (w1 === 'volume' || w1 === 'vol' || w1 === 'bisu' || w1 === 'mute') {   // v249: volume sistem lewat tombol media (sama dengan ucapan "volume naik")
        if (w1 === 'bisu' || w1 === 'mute') { musKey('mute'); note('Suara komputer dibisukan / dinyalakan (tombol mute).', 'neutral'); return true; }
        const dir = /^(naik|up|\+|keras|besar)$/.test(rest[0] || '') ? 'volup' : /^(turun|down|-|pelan|kecil)$/.test(rest[0] || '') ? 'voldown' : '', n = Math.max(1, Math.min(10, parseInt(rest[1], 10) || 2));
        if (!dir) { report(['Format: /lagu volume naik|turun [1-10]   (tiap angka = satu langkah volume sistem, bawaan 2)', '/lagu bisu = mute atau nyalakan suara komputer']); return true; }
        try { api().localCmd({ type: 'media', key: dir, count: n }); } catch { /* abaikan */ }
        note('Volume ' + (dir === 'volup' ? 'dinaikkan' : 'diturunkan') + ' ' + n + ' langkah.', 'neutral'); return true;
      }
      const K = { play: 'playpause', jeda: 'playpause', pause: 'playpause', putar: 'playpause', main: 'playpause', resume: 'playpause', lanjutkan: 'playpause', toggle: 'playpause', next: 'next', lanjut: 'next', berikut: 'next', berikutnya: 'next', selanjutnya: 'next', skip: 'next', lewati: 'next', prev: 'prev', balik: 'prev', sebelumnya: 'prev', kembali: 'prev' };
      if (K[w1]) { try { api().localCmd({ type: 'media', key: K[w1] }); } catch { /* abaikan */ } return true; }
      if (!S.media) { S.media = true; S.w.music = true; touch(); save(); applyProbe(); }
      S.rail = true; tick(true); railPlace(); setTimeout(() => openPop('music'), 60); return true;
    }
    case 'konteks': {
      const sub = w1, v = onoff(rest[0] || '');
      const set = (k, val, lab) => { S[k] = val; touch(); save(); applyProbe(); tick(true); note(lab + (val ? ' nyala.' : ' mati.'), 'neutral'); return true; };
      if (sub === 'app') { if (v === undefined) { report(['Format: /konteks app nyala|mati  (membaca NAMA PROGRAM jendela depan saja, bukan judul atau isinya)']); return true; } return set('appTrack', v, 'Pelacak aplikasi aktif'); }
      if (sub === 'sistem') return sysCmd(rest);   // v242
      if (sub === 'disk') {   // v215
        const L = rest.map((x) => x.replace(/:$/, '').toUpperCase()).filter((x) => /^[A-Z]$/.test(x));
        if (rest[0] === 'auto') S.drives = []; else if (L.length) S.drives = Array.from(new Set(L)).slice(0, 6); else { report(['Format: /konteks disk C Z  (maks 6 huruf drive)  atau  /konteks disk auto']); return true; }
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
        'Atur: /konteks app|sapa|baterai|kirim nyala|mati   /konteks disk C Z   /konteks sistem   /widget   /todo   /agenda   /cuaca   /lagu']);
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
  window.addEventListener('resize', () => { visRefresh(); railPlace(); });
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
    if (e.target.id === 'cxLyQ') {   // v248d: cari lirik manual: Enter cari, Esc tutup form (tidak menutup kartu)
      if (e.key === 'Enter') popAct('lygo', pop.querySelector('[data-act="lygo"]') || pop);
      else if (e.key === 'Escape') { lyForm.open = false; renderPop(false); }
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
  pop.addEventListener('input', (e) => { if (e.target && e.target.id === 'cxLyQ') lyForm.q = e.target.value; });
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
  document.addEventListener('pointerdown', (e) => { if (pop.classList.contains('open') && !e.target.closest('#cxPop, #cxRail, #barWrap, #log')) closePop(); }, true);
  const c = api();
  try { if (typeof c.onCtxProbe === 'function') c.onCtxProbe(onProbe); } catch { /* abaikan */ }
  try {   // v168: /todo dan /tugas disatukan di sini. Daftar lama app.js v160 (localStorage 'iris.todo') dipindah sekali, lalu kuncinya diganti nama (tidak dihapus).
    const old = JSON.parse(localStorage.getItem('iris.todo') || 'null');
    if (Array.isArray(old) && old.length) {
      for (const x of old) { if (S.todos.length >= 60) break; if (x && typeof x.t === 'string' && x.t.trim()) S.todos.push({ id: uid(), t: cl(x.t, 140), done: !!x.done, doneAt: typeof x.doneAt === 'number' ? x.doneAt : 0, due: 0, at: typeof x.at === 'number' ? x.at : Date.now() }); }
      touch(); save(); localStorage.setItem('iris.todo.v160', JSON.stringify(old)); localStorage.removeItem('iris.todo');
    }
  } catch { /* abaikan: daftar lama tetap di tempatnya */ }
  pruneOld(); applyProbe(); window.addEventListener('iris-side', onSide); railPlace(); tick(true);
  setInterval(() => { tick(false); }, 5000);
  setInterval(() => { if (!S.rail || document.hidden) return; if (S.w.timer) timerLive(); meterLive(); }, 500);   // v254: hitung mundur chip / kartu Timer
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
  setInterval(() => { if (S.rail && S.w.sys && !document.hidden && Date.now() - sysTry >= S.sys.every * 1000 - 500) refreshSys(); }, 5000);   // v215; v242: jeda bisa diatur (15 sampai 120 dtk)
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
  window.irisCtx = { cmd, nl, prefix, summary, open: openPop, state: S, events: allEvents, toggleTodo: (id) => { const t = S.todos.find((x) => x.id === id); if (!t) return; if (t.rep && !t.done) advanceTodo(t); else { t.done = !t.done; t.doneAt = t.done ? Date.now() : 0; } touch(); save(); tick(true); }, micHook, timerInRail, connChanged: () => { try { tick(false); } catch { /* abaikan */ } }, timerChanged: () => { tick(true); railPlace(); timerLive(); }, musicNow: () => ((S.media && S.w.music && mediaPlaying() && media) ? { t: media.t, a: media.a } : null) };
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
