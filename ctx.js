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
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cl = (s, n) => String(s == null ? '' : s).replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const uid = () => Math.random().toString(36).slice(2, 9);
const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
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
  place: '', lat: null, lon: null, wx: null, todos: [], events: [], ics: [], icsName: '', appTime: { day: '', cats: {} }, sent: {},
});
function load() {
  const d = DEF();
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!o || typeof o !== 'object') return d;
    for (const k of ['rail', 'nudge', 'appTrack', 'media', 'battery', 'toLlm']) if (typeof o[k] === 'boolean') d[k] = o[k];
    if (o.w && typeof o.w === 'object') for (const k of Object.keys(d.w)) if (typeof o.w[k] === 'boolean') d.w[k] = o.w[k];
    d.place = cl(o.place, 80);
    d.drives = (Array.isArray(o.drives) ? o.drives : []).map((x) => String(x).toUpperCase()).filter((x) => /^[A-Z]$/.test(x)).slice(0, 4);   // v215
    if (typeof o.lat === 'number' && typeof o.lon === 'number' && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180) { d.lat = o.lat; d.lon = o.lon; }
    if (o.wx && typeof o.wx === 'object' && typeof o.wx.at === 'number' && o.wx.data && typeof o.wx.data === 'object' && Array.isArray(o.wx.data.days)) d.wx = o.wx;
    const arr = (x, n) => (Array.isArray(x) ? x : []).filter((e) => e && typeof e === 'object').slice(0, n);
    d.todos = arr(o.todos, 60).filter((x) => typeof x.t === 'string').map((x) => ({ id: cl(x.id, 16) || uid(), t: cl(x.t, 140), done: !!x.done, due: typeof x.due === 'number' ? x.due : 0, at: typeof x.at === 'number' ? x.at : Date.now() }));
    d.events = arr(o.events, 120).filter((x) => typeof x.at === 'number' && typeof x.title === 'string').map((x) => ({ id: cl(x.id, 16) || uid(), at: x.at, title: cl(x.title, 80) }));
    d.ics = arr(o.ics, 400).filter((x) => typeof x.at === 'number' && typeof x.title === 'string').map((x) => ({ at: x.at, end: typeof x.end === 'number' ? x.end : 0, title: cl(x.title, 80), allDay: !!x.allDay }));
    d.icsName = cl(o.icsName, 60);
    if (o.appTime && typeof o.appTime === 'object' && o.appTime.cats && typeof o.appTime.cats === 'object') {
      d.appTime.day = cl(o.appTime.day, 10);
      for (const [k, v] of Object.entries(o.appTime.cats)) if (typeof v === 'number' && v >= 0 && /^\w{1,12}$/.test(k)) d.appTime.cats[k] = v;
    }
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
const deg = (x) => (typeof x === 'number' && isFinite(x) ? Math.round(x) + '°' : '--');
const wxNow = () => (S.wx && S.wx.data && Date.now() - S.wx.at < 3 * 3600000 ? S.wx.data : null);

// ---------- agenda ----------
function allEvents() {
  const ics = S.ics.map((e) => ({ id: 'i' + e.at + hash(e.title), at: e.at, end: e.end, title: e.title, ics: true, allDay: e.allDay }));
  return S.events.map((e) => ({ id: e.id, at: e.at, end: 0, title: e.title, ics: false, allDay: false })).concat(ics).sort((a, b) => a.at - b.at);
}
const evEnd = (e) => (e.allDay ? startOfDay(e.at) + 86400000 : (e.end || e.at + 10 * 60000));
function nextEvent(now) {
  const L = allEvents().filter((e) => !e.allDay && evEnd(e) > now);
  return L[0] || null;
}
function pruneOld() {
  const cut = Date.now() - 2 * 86400000;
  const n = S.events.length;
  S.events = S.events.filter((e) => e.at > cut);
  for (const k of Object.keys(S.sent)) if (S.sent[k] < Date.now() - 3 * 86400000) delete S.sent[k];
  if (S.events.length !== n) touch();
}

// ---------- to-do ----------
const sortTodos = () => S.todos.slice().sort((a, b) => (a.done - b.done) || ((a.due || 9e15) - (b.due || 9e15)) || (a.at - b.at));
function parseDue(txt) {
  let t = String(txt).trim(), due = 0;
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
  return { t: cl(t, 140), due };
}
function addTodo(raw) {
  const { t, due } = parseDue(raw);
  if (!t) return false;
  if (S.todos.length >= 60) S.todos = S.todos.filter((x) => !x.done);
  if (S.todos.length >= 60) return false;
  S.todos.push({ id: uid(), t, done: false, due, at: Date.now() });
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
  // tenggat tugas
  for (const t of S.todos) {
    if (t.done || !t.due) continue;
    const k = 'td:' + t.id + ':' + t.due;
    if (now >= t.due && now < t.due + 30 * 60000 && !S.sent[k]) {
      if (speak('Tugas jatuh tempo: ' + t.t, 'worried', 'タスクの時間だよ。', '☑️', true)) mark(k); else ping('todo');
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
  if (open.length) parts.push(open.length + ' tugas belum selesai');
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
  if (m.error) probeErr = cl(m.error, 80);
  if (m.ended) { probeErr = 'pembaca berhenti'; }
  tick(true);
}
const mediaPlaying = () => !!(media && /playing/i.test(media.s));

// ---------- jaringan: cuaca + ics ----------
async function refreshWx(force, name) {
  if (wxBusy || typeof api().ctxWeather !== 'function') return { ok: false, error: 'versi lama (preload belum diperbarui)' };
  if (!name && (S.lat == null || S.lon == null)) return { ok: false, error: 'lokasi belum diatur' };
  wxBusy = true;
  try {
    const r = await api().ctxWeather(name ? { name: cl(name, 80), force: true } : { lat: S.lat, lon: S.lon, place: S.place, force: !!force });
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
#cxPop .cxs { margin-top: 8px; font-size: 10px; color: var(--ink-dim); opacity: .8; }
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
    const w = wxNow(), [ic, ds] = w ? WX(w.code, w.day) : ['', ''];
    out.push(chip('clock', hhmm(now), w ? ic + ' ' + deg(w.t) : '', esc(HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] + (w ? ' · ' + ds : '')), S.place ? 'Cuaca ' + S.place : 'Klik untuk atur kota'));
  }
  if (S.w.next) {
    const e = nextEvent(now);
    if (e) {
      const live = e.at <= now, same = startOfDay(e.at) === startOfDay(now);
      out.push(chip('next', '⏰ ' + (same || live ? '' : (dayLabel(e.at, now) === 'Besok' ? 'Besok' : HARI[new Date(e.at).getDay()]) + ' ') + hhmm(e.at), live ? 'berlangsung' : dur(e.at - now), esc(e.title), 'Agenda berikutnya'));
    } else out.push(chip('next', '⏰ Agenda', '', 'kosong · klik untuk tambah', 'Belum ada agenda'));
  }
  if (S.w.todo) {
    const open = sortTodos().filter((t) => !t.done), done = S.todos.length - open.length, od = open.some((t) => t.due && t.due < now);
    out.push(chip('todo', '☑ ' + done + '/' + S.todos.length, od ? '<span style="color:var(--danger)">lewat</span>' : '', open[0] ? esc(open[0].t) : (S.todos.length ? 'semua selesai 🎉' : 'kosong · klik untuk tambah'), 'Tugas'));
  }
  if (S.media && S.w.music) {
    const pl = mediaPlaying();
    out.push(chip('music', '♪', media ? (pl ? '▶' : '⏸') : '—', media ? '<span>' + esc((media.t || '?') + (media.a ? ' — ' + media.a : '')) + '</span>' : (mediaSeen ? 'tidak ada lagu' : 'membaca…'), 'Sedang diputar', pl ? 'live' : '').replace('class="b"', 'class="b' + (media ? ' mq' : '') + '"'));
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
          for (const id of ['barWrap', 'bar', 'log']) {
            const n = A.gid(id); if (!n) continue;
            const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
            const b = n.getBoundingClientRect(); if (b.height < 4 || b.width < 4) continue;
            zx = Math.max(zx, b.right + G);
          }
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
    for (const id of ['barWrap', 'bar', 'log']) {
      const n = A.gid(id); if (!n) continue;
      const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const b = n.getBoundingClientRect(); if (b.height < 4 || b.width < 4) continue;
      if (b.left < left + railW && b.right > left && b.bottom > top) lim = Math.min(lim, b.top - 8);
    }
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
async function sidePoll() { try { const s = await api().winSide(); const n = s && s.left ? 'right' : 'left'; if (n !== side) { side = n; railPlace(); } } catch { /* abaikan */ } }

// ---------- kartu detail ----------
const head = (title, sub) => '<div class="cxh"><b>' + title + '</b><span>' + sub + '</span><button class="cxx" data-act="close" title="Tutup">✕</button></div>';
const hideBtn = (w, lab) => '<div class="cxf"><button class="cxbtn" data-act="hide" data-w="' + w + '">Sembunyikan ' + lab + '</button></div>';
function vClock() {
  const w = S.wx && S.wx.data;
  let h = head('Cuaca', esc(S.place || 'kota belum diatur'));
  if (!w) h += '<div class="cxe">' + (S.place ? 'Belum ada data cuaca. Cek koneksi internet.' : 'Atur kota dulu supaya cuaca tampil.') + '</div>';
  else {
    const [ic, ds] = WX(w.code, w.day);
    h += '<div class="cxbig"><span class="ic">' + ic + '</span><b>' + deg(w.t) + '</b><span class="ds">' + esc(ds) + '</span></div>' +
      '<div class="cxr"><span>Terasa ' + deg(w.feel) + '</span><span>Lembap ' + (w.hum == null ? '--' : Math.round(w.hum)) + '%</span><span>Angin ' + (w.wind == null ? '--' : Math.round(w.wind)) + ' km/j</span></div><div class="cxd">' +
      w.days.slice(0, 5).map((x, i) => { const p = String(x.d || '').split('-').map(Number); const nm = i === 0 ? 'Ini' : (p.length === 3 ? HARI[new Date(p[0], p[1] - 1, p[2]).getDay()] : '?'); return '<div><small>' + nm + '</small><i>' + WX(x.code)[0] + '</i>' + deg(x.hi) + '<small>' + deg(x.lo) + ' · ' + (x.rain == null ? '-' : x.rain) + '%</small></div>'; }).join('') + '</div>';
  }
  h += '<div class="cxf"><input id="cxCity" class="cxin" placeholder="Nama kota, mis. Yogyakarta" maxlength="80" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="city">Cari</button></div>' +
    '<div class="cxs">Data: Open-Meteo. Yang dikirim hanya nama kota atau koordinatnya. Diperbarui tiap 30 menit.</div>' + hideBtn('clock', 'jam &amp; cuaca');
  return h;
}
function vNext() {
  const now = Date.now(), L = allEvents().filter((e) => evEnd(e) > now && e.at < now + 8 * 86400000).slice(0, 14);
  let h = head('Agenda', L.length + ' mendatang'), last = '';
  if (!L.length) h += '<div class="cxe">Belum ada agenda 7 hari ke depan.</div>';
  for (const e of L) {
    const g = dayLabel(e.at, now);
    if (g !== last) { h += '<div class="cxg">' + esc(g) + '</div>'; last = g; }
    h += '<div class="cxi" data-id="' + esc(e.id) + '"><span class="tm">' + (e.allDay ? 'penuh' : hhmm(e.at)) + '</span><span class="tx">' + esc(e.title) + (e.ics ? '<em>kalender .ics</em>' : '') + '</span>' + (e.ics ? '' : '<button class="cxx" data-act="evrm" title="Hapus">✕</button>') + '</div>';
  }
  const t = new Date(Math.ceil((now + 1) / 3600000) * 3600000);
  h += '<div class="cxf"><input id="cxEd" class="cxin" type="date" value="' + dayKey(new Date()) + '"><input id="cxEt" class="cxin" type="time" value="' + pad(t.getHours()) + ':00" style="max-width:86px"></div>' +
    '<div class="cxf"><input id="cxEn" class="cxin" placeholder="Judul agenda" maxlength="80" autocomplete="off" spellcheck="false"><button class="cxbtn" data-act="evadd">Tambah</button></div>' +
    '<div class="cxf"><button class="cxbtn" data-act="ics">' + (S.icsName ? 'Ganti .ics' : 'Impor kalender .ics') + '</button>' + (S.icsName ? '<button class="cxbtn" data-act="icsx">Lepas</button>' : '') + '</div>' +
    '<div class="cxs">' + (S.icsName ? 'Kalender: ' + esc(S.icsName) + ' (' + S.ics.length + ' kejadian 30 hari, dibaca ulang tiap jam; berulang harian / mingguan didukung). ' : 'Ekspor dari Google Calendar / Outlook sebagai .ics. ') + 'Dibaca lokal, tanpa jaringan.</div>' + hideBtn('next', 'agenda');
  return h;
}
function vTodo() {
  const L = sortTodos(), done = S.todos.length - L.filter((t) => !t.done).length, now = Date.now();
  let h = head('Tugas', done + '/' + S.todos.length + ' selesai');
  if (!L.length) h += '<div class="cxe">Belum ada tugas.</div>';
  for (const t of L) h += '<div class="cxi' + (t.done ? ' dn' : '') + '" data-id="' + esc(t.id) + '"><button class="cxk" data-act="tg" title="Selesai / belum">' + (t.done ? '✔' : '') + '</button><span class="tx">' + esc(t.t) + (t.due ? '<em class="' + (!t.done && t.due < now ? 'od' : '') + '">⏰ ' + esc(dueLabel(t.due)) + '</em>' : '') + '</span><button class="cxx" data-act="rm" title="Hapus">✕</button></div>';
  h += '<div class="cxf"><input id="cxTin" class="cxin" placeholder="Tambah tugas… (boleh akhiri !14:30 atau !besok)" maxlength="150" autocomplete="off" spellcheck="false"></div>';
  if (done) h += '<div class="cxf"><button class="cxbtn" data-act="clrdone">Hapus yang selesai</button></div>';
  return h + hideBtn('todo', 'tugas');
}
function vMusic() {
  const pl = mediaPlaying();
  let h = head('Lagu', media ? (pl ? 'sedang diputar' : 'dijeda') : 'kosong');
  h += media ? '<div class="cxm"><b>' + esc(media.t || 'Tanpa judul') + '</b><span>' + esc(media.a || '') + '</span></div>' : '<div class="cxe">' + (probeErr ? esc(probeErr) : (mediaSeen ? 'Tidak ada lagu yang sedang diputar.' : 'Membaca sesi media Windows…')) + '</div>';
  h += '<div class="cxc"><button class="cxbtn" data-act="mk" data-k="prev" title="Sebelumnya">⏮</button><button class="cxbtn" data-act="mk" data-k="playpause" title="Putar / jeda">' + (pl ? '⏸' : '▶') + '</button><button class="cxbtn" data-act="mk" data-k="next" title="Berikutnya">⏭</button></div>' +
    '<div class="cxs">Judul dan artis dibaca dari kontrol media Windows (Spotify, YouTube di browser, dll.). Tombol memakai tombol media sistem.</div>' + hideBtn('music', 'lagu');
  return h;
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
  if (focus) { const f = pop.querySelector('#cxTin, #cxEn, #cxCity'); if (f) setTimeout(() => { try { f.focus(); } catch { /* abaikan */ } }, 30); }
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
  for (const id of ['barWrap', 'bar', 'log']) {   // v191: jangan menimpa bar input / panel chat yang berpapasan secara horizontal
    const n = A.gid(id); if (!n) continue;
    const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const b = n.getBoundingClientRect(); if (b.height < 4 || b.width < 4) continue;
    if (b.left < left + usedW && b.right > left && b.bottom > top) lim = Math.min(lim, b.top - 8);
  }
  pop.style.left = Math.round(left) + 'px';
  pop.style.top = Math.max(8, Math.min(top, lim - ph)) + 'px';
}
function openPop(w) {
  if (!VIEWS[w]) return;
  try { A.closePops(); } catch { /* abaikan */ }
  if (popW === w && pop.classList.contains('open')) { closePop(); return; }
  popW = w; pop.classList.add('open'); renderPop(true); if (w === 'sys') refreshSys();
  try { api().setIgnoreMouse(false); } catch { /* abaikan */ }
  armClose(); try { A.hudSoon(); } catch { /* abaikan */ }
}
function closePop() { pop.classList.remove('open'); popW = null; clearTimeout(popTimer); }
function armClose() { clearTimeout(popTimer); popTimer = setTimeout(closePop, 90000); }
async function popAct(act, el) {
  const row = el.closest('[data-id]'), id = row ? row.dataset.id : '';
  popBusy = true;
  try {
    if (act === 'close') return closePop();
    if (act === 'hide') { S.w[el.dataset.w] = false; touch(); save(); applyProbe(); closePop(); tick(true); return; }
    if (act === 'tg') { const t = S.todos.find((x) => x.id === id); if (t) { t.done = !t.done; touch(); save(); } }
    else if (act === 'rm') { S.todos = S.todos.filter((x) => x.id !== id); touch(); save(); }
    else if (act === 'clrdone') { S.todos = S.todos.filter((x) => !x.done); touch(); save(); }
    else if (act === 'evrm') { S.events = S.events.filter((x) => x.id !== id); touch(); save(); }
    else if (act === 'evadd') {
      const d = (pop.querySelector('#cxEd') || {}).value, t = (pop.querySelector('#cxEt') || {}).value, n = cl((pop.querySelector('#cxEn') || {}).value, 80);
      const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/), q = String(t).match(/^(\d{2}):(\d{2})$/);
      if (!n || !m || !q) { const f = pop.querySelector('#cxEn'); if (f) f.focus(); return; }
      S.events.push({ id: uid(), at: new Date(+m[1], +m[2] - 1, +m[3], +q[1], +q[2]).getTime(), title: n }); touch(); save();
      const f = pop.querySelector('#cxEn'); if (f) f.value = '';
    }
    else if (act === 'ics') { const r = await pickIcs(); if (r && !r.ok && !r.cancelled) note('Gagal membaca .ics: ' + (r.error || '?'), 'worried'); }
    else if (act === 'icsx') await clearIcs();
    else if (act === 'city') { const v = cl((pop.querySelector('#cxCity') || {}).value, 80); if (v) { const r = await refreshWx(true, v); if (!r.ok) note('Cuaca: ' + (r.error || 'gagal'), 'worried'); else { const ci = pop.querySelector('#cxCity'); if (ci) ci.value = ''; } } }
    else if (act === 'sysr') { await refreshSys(); }
    else if (act === 'mk') { try { await api().localCmd({ type: 'media', key: el.dataset.k }); } catch { /* abaikan */ } }
    else if (act === 'appreset') { S.appTime = { day: dayKey(), cats: {} }; touch(); save(); }
    else if (act === 'appoff') { S.appTrack = false; touch(); save(); applyProbe(); closePop(); tick(true); return; }
  } finally { popBusy = false; }
  tick(true); renderPop(false); armClose();
}

// ---------- perintah garis miring ----------
const onoff = (a) => (/^(nyala|on|ya|aktif)$/i.test(a) ? true : /^(mati|off|tidak|nonaktif)$/i.test(a) ? false : undefined);
function summary() {
  const now = Date.now(), d = new Date(now), P = [];
  P.push(['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() + ' pukul ' + hhmm(now));
  const e = nextEvent(now); if (e) P.push('agenda berikutnya ' + dayLabel(e.at, now).toLowerCase() + ' ' + hhmm(e.at) + ' "' + e.title + '"');
  const open = S.todos.filter((t) => !t.done); if (open.length) P.push(open.length + ' tugas belum selesai, teratas "' + sortTodos().filter((t) => !t.done)[0].t + '"');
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
function cmd(name, arg) {
  arg = String(arg || '').trim();
  const low = arg.toLowerCase(), [w1, ...rest] = low.split(/\s+/), restRaw = arg.replace(/^\S+\s*/, '');
  switch (name) {
    case 'widget': {
      const map = { jam: 'clock', cuaca: 'clock', agenda: 'next', todo: 'todo', tugas: 'todo', lagu: 'music', musik: 'music', disk: 'sys', jaringan: 'sys', sistem: 'sys', app: 'app', aplikasi: 'app' };
      if (!arg) { S.rail = !S.rail; }
      else if (onoff(w1) !== undefined || w1 === 'semua') { S.rail = w1 === 'semua' ? true : onoff(w1); if (S.rail) { S.w.clock = S.w.next = S.w.todo = S.w.music = S.w.sys = S.w.app = true; S.media = true; } }   // v170: /widget nyala (atau semua, atau nyala semua) = semua widget menyala lagi; chip aplikasi tetap butuh /konteks app nyala
      else if (map[w1]) { const k = map[w1], v = onoff(rest[0]); S.w[k] = v === undefined ? !S.w[k] : v; if (k === 'music' && S.w[k]) S.media = true; if (k === 'app' && S.w[k] && !S.appTrack) note('Chip aplikasi butuh pelacak: /konteks app nyala', 'neutral'); }
      else { report(['Format: /widget [nyala|mati]  atau  /widget <jam|agenda|todo|lagu|disk|app> [nyala|mati]']); return true; }
      touch(); save(); applyProbe(); tick(true); railPlace();
      note('Widget: ' + (S.rail ? 'tampil' : 'disembunyikan') + '.', 'neutral'); return true;
    }
    case 'todo': case 'tugas': {
      if (!arg) { if (!S.rail) { S.rail = true; S.w.todo = true; tick(true); railPlace(); } else if (!S.w.todo) { S.w.todo = true; tick(true); railPlace(); } setTimeout(() => openPop('todo'), 60); return true; }
      if (/^(daftar|list)$/.test(w1)) { const L = sortTodos(); report(['Tugas (' + L.length + '):'].concat(L.length ? L.map((t, i) => (i + 1) + '. [' + (t.done ? 'x' : ' ') + '] ' + t.t + (t.due ? '  ⏰ ' + dueLabel(t.due) : '')) : ['(kosong)'])); return true; }
      if (/^(selesai|done|centang|beres|buka|undo)$/.test(w1)) {   // v168: beberapa nomor sekaligus (1 3 5); selesai = tandai, buka = batalkan tanda (bukan bolak-balik)
        const val = !/^(buka|undo)$/.test(w1), L = sortTodos(), T = rest.map((x) => L[parseInt(x, 10) - 1]).filter(Boolean);
        if (!T.length) { note('Nomor tugas tidak ada. Lihat /todo daftar.', 'confused'); return true; }
        for (const t of T) t.done = val; touch(); save(); tick(true);
        note((val ? 'Selesai: ' : 'Dibuka lagi: ') + T.map((t) => t.t).join(', ').slice(0, 120), 'happy'); return true;
      }
      if (/^(bersih|clear)$/.test(w1)) { const n = S.todos.filter((t) => t.done).length; S.todos = S.todos.filter((t) => !t.done); touch(); save(); tick(true); note(n ? n + ' tugas selesai dibuang.' : 'Tidak ada tugas yang sudah selesai.', 'neutral'); return true; }
      if (/^(hapus|batal|del)$/.test(w1)) {
        if (/^(selesai|done)$/.test(rest[0] || '')) { S.todos = S.todos.filter((t) => !t.done); }
        else if (/^semua$/.test(rest[0] || '')) S.todos = [];
        else { const L = sortTodos(), T = rest.map((x) => L[parseInt(x, 10) - 1]).filter(Boolean); if (!T.length) { note('Format: /todo hapus <no...|selesai|semua>', 'confused'); return true; } S.todos = S.todos.filter((x) => !T.includes(x)); }   // v168: beberapa nomor
        touch(); save(); tick(true); note('Tugas dihapus.', 'neutral'); return true;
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
    if (e.key === 'Escape') { closePop(); return; }
    if (e.key !== 'Enter') return;
    const t = e.target;
    if (t.id === 'cxTin') { if (addTodo(t.value)) { t.value = ''; tick(true); renderPop(true); } }
    else if (t.id === 'cxEn' || t.id === 'cxEd' || t.id === 'cxEt') popAct('evadd', pop.querySelector('[data-act="evadd"]') || pop);
    else if (t.id === 'cxCity') popAct('city', pop.querySelector('[data-act="city"]') || pop);
  });
  pop.addEventListener('keyup', (e) => e.stopPropagation());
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
  pruneOld(); applyProbe(); sidePoll(); railPlace(); tick(true);
  setInterval(() => { tick(false); }, 5000);
  setInterval(railPlace, 500);
  try {   // v182: menu buka / tutup = kartu langsung menyesuaikan. v191: popover Timer / Baju / Pengaturan / Clipboard sama; membuka salah satunya juga menutup kartu detail (#cxPop) agar tidak bertumpuk
    const mo = new MutationObserver(() => {
      if (pop.classList.contains('open') && ['menu'].concat(POP_IDS).some((id) => { const n = A.gid(id); return n && n.classList.contains('open'); })) closePop();
      setTimeout(railPlace, 40); setTimeout(railPlace, 400);
    });
    for (const id of ['menu'].concat(POP_IDS)) { const n = A.gid(id); if (n) mo.observe(n, { attributes: true, attributeFilter: ['class'] }); }
  } catch { /* abaikan */ }
  setInterval(sidePoll, 3000);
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
  window.irisCtx = { cmd, prefix, summary, open: openPop, state: S, musicNow: () => ((S.media && S.w.music && mediaPlaying() && media) ? { t: media.t, a: media.a } : null) };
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
      if (!window.companion || typeof window.companion.sysStats !== 'function') return;
      const r = await window.companion.sysStats();
      if (!r || !r.ok) return;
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
      if (!window.companion || typeof window.companion.sysStats !== 'function') return;
      const r = await window.companion.sysStats();
      if (!r || !r.ok || !Number.isFinite(r.ram)) return;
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
export const _t = { parseDue, evFromArg, WX, dur, dayLabel, catOf, engine, railHtml, S };   // _t: hanya untuk tes
