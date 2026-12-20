// Uji ujung ke ujung /cadangan dan /pulihkan (renderer/app.js). Jalankan: node --test tests/
// Blok kodenya diambil langsung dari app.js dan dijalankan di vm dengan localStorage / window.companion tiruan.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8');
const a = SRC.indexOf("const BK_FORMAT"), b = SRC.indexOf('function notesCmd');
assert.ok(a > 0 && b > a, 'blok cadangan tidak ditemukan di app.js');
const BLOCK = SRC.slice(a, b);

class Store {
  constructor(init = {}, { quota = Infinity, failOn = null } = {}) { this.m = new Map(Object.entries(init)); this.quota = quota; this.failOn = failOn; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    if (this.failOn && this.failOn(k, v)) throw new Error('QuotaExceededError');
    const next = new Map(this.m); next.set(k, String(v));
    if ([...next.values()].reduce((n, s) => n + s.length, 0) > this.quota) throw new Error('QuotaExceededError');
    this.m = next;
  }
  removeItem(k) { this.m.delete(k); }
  obj() { return Object.fromEntries(this.m); }
}

function env({ store, saved = {}, pick = null, saveFails = false } = {}) {
  const log = [], choices = [], listeners = {}, reloads = [], files = [];
  const window = {
    companion: {
      async saveFile(name, ext, b64) { if (saveFails) return { ok: false, error: 'disk penuh' }; files.push({ name, ext, text: Buffer.from(b64, 'base64').toString('utf8') }); return { ok: true, path: 'C:/Downloads/' + name + ext }; },
      async pickBackup() { return typeof pick === 'function' ? pick() : pick; },
    },
    addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
  };
  const ctx = {
    localStorage: store, window, TextEncoder, btoa, Date, JSON, Object, Array, String, Math, Map, Set, isNaN, console,
    location: { reload() { reloads.push(1); } },
    setTimeout: (fn) => { fn(); return 0; },
    openChat() {}, addStamp(x) { return x; }, logDocCard(...args) { log.push(['card', ...args]); },
    itemTime: (t) => new Date(t).toISOString(),
    logAdd(cls, text) { log.push([cls, text]); return text; },
    offerChoices(items) { choices.push(items); },
  };
  vm.createContext(ctx);
  const api = vm.runInContext(BLOCK + '\n({ backupCollect, backupCmd, restoreCmd, BK_MAX_TOTAL })', ctx);
  const choose = (word) => choices.at(-1).find((c) => c.key.includes(word)).run();
  return { api, log, choices, choose, listeners, reloads, files, msgs: () => log.map((l) => String(l[1])).join('\n') };
}

const SAMPLE = {
  'iris.todo': JSON.stringify([{ t: 'kirim laporan 📨', done: false }]),
  'iris.catat': JSON.stringify([{ t: 'rapat jam 9 — 日本語' }]),
  'iris.setelan': '{"vol":0.7}',
  'iris.uji': '{"x":1}',          // dilewati
  'bukan.iris': 'jangan ikut',     // bukan milik Iris
};

test('cadangan: hanya kunci iris.* (kecuali iris.uji), JSON berformat, tersimpan lewat saveFile', async () => {
  const store = new Store(SAMPLE), e = env({ store });
  await e.api.backupCmd();
  assert.equal(e.files.length, 1);
  assert.match(e.files[0].name, /^Cadangan-Iris-\d{4}-\d\d-\d\d_\d{4}$/);
  assert.equal(e.files[0].ext, '.json');
  const o = JSON.parse(e.files[0].text);
  assert.equal(o.format, 'iris-backup'); assert.equal(o.version, 1);
  assert.deepEqual(Object.keys(o.data).sort(), ['iris.catat', 'iris.setelan', 'iris.todo']);
  assert.equal(o.data['iris.catat'], SAMPLE['iris.catat']);   // unicode utuh
  assert.ok(e.log.some((l) => l[0] === 'card'));
});

test('cadangan: tanpa data lokal memberi pesan, tidak membuat berkas', async () => {
  const e = env({ store: new Store({ 'bukan.iris': 'x' }) });
  await e.api.backupCmd();
  assert.equal(e.files.length, 0); assert.match(e.msgs(), /Belum ada data lokal/);
});

test('cadangan: gagal simpan dilaporkan', async () => {
  const e = env({ store: new Store(SAMPLE), saveFails: true });
  await e.api.backupCmd();
  assert.match(e.msgs(), /Cadangan gagal disimpan: disk penuh/);
});

test('ujung ke ujung: cadangkan, rusak datanya, pulihkan, lalu data kembali dan overlay dimuat ulang', async () => {
  const src = new Store(SAMPLE), e1 = env({ store: src });
  await e1.api.backupCmd();
  const text = e1.files[0].text;

  const dst = new Store({ 'iris.todo': '[]', 'iris.ekstra': 'tetap ada', 'bukan.iris': 'aman' });
  const e2 = env({ store: dst, pick: { ok: true, name: 'Cadangan.json', text } });
  await e2.api.restoreCmd();
  assert.match(e2.msgs(), /3 kunci data/); assert.match(e2.msgs(), /MENIMPA/);
  assert.equal(dst.getItem('iris.catat'), null, 'belum ada yang ditulis sebelum konfirmasi');
  e2.choose('ya');
  assert.equal(dst.getItem('iris.todo'), SAMPLE['iris.todo']);
  assert.equal(dst.getItem('iris.catat'), SAMPLE['iris.catat']);
  assert.equal(dst.getItem('iris.setelan'), SAMPLE['iris.setelan']);
  assert.equal(dst.getItem('iris.ekstra'), 'tetap ada', 'kunci di luar berkas dibiarkan');
  assert.equal(dst.getItem('bukan.iris'), 'aman');
  assert.equal(dst.getItem('iris.uji'), null);
  assert.equal(e2.reloads.length, 1);
  // ctx.js menulis keadaannya saat beforeunload; data pulihan harus menang
  dst.setItem('iris.todo', '[{"t":"ditimpa ctx"}]');
  e2.listeners.beforeunload.at(-1)();
  assert.equal(dst.getItem('iris.todo'), SAMPLE['iris.todo']);
});

test('pulihkan: batal tidak menulis apa pun', async () => {
  const text = JSON.stringify({ format: 'iris-backup', version: 1, data: { 'iris.todo': 'baru' } });
  const dst = new Store({ 'iris.todo': 'lama' }), e = env({ store: dst, pick: { ok: true, name: 'a.json', text } });
  await e.api.restoreCmd(); e.choose('batal');
  assert.equal(dst.getItem('iris.todo'), 'lama'); assert.equal(e.reloads.length, 0); assert.match(e.msgs(), /dibatalkan/);
});

test('pulihkan: dialog dibatalkan / gagal dibuka', async () => {
  let e = env({ store: new Store(), pick: { ok: false, cancelled: true } });
  await e.api.restoreCmd(); assert.match(e.msgs(), /dibatalkan/); assert.equal(e.choices.length, 0);
  e = env({ store: new Store(), pick: { ok: false, error: 'tidak terbaca' } });
  await e.api.restoreCmd(); assert.match(e.msgs(), /Gagal membuka cadangan: tidak terbaca/);
  e = env({ store: new Store(), pick: () => { throw new Error('IPC putus'); } });
  await e.api.restoreCmd(); assert.match(e.msgs(), /IPC putus/);
});

test('pulihkan: berkas rusak atau bukan cadangan Iris ditolak', async () => {
  const cases = [
    ['{bukan json', /bukan JSON/],
    [JSON.stringify({ format: 'lain', data: { 'iris.a': 'x' } }), /format tidak dikenal/],
    [JSON.stringify({ format: 'iris-backup', data: ['iris.a'] }), /format tidak dikenal/],
    [JSON.stringify({ format: 'iris-backup' }), /format tidak dikenal/],
    [JSON.stringify({ format: 'iris-backup', data: { 'x.a': 'x', 'iris.uji': 'x', 'iris.b': 5, 'iris.\u0001c': 'x', ['iris.' + 'k'.repeat(90)]: 'x' } }), /tidak berisi data/],
  ];
  for (const [text, re] of cases) {
    const store = new Store({ 'iris.a': 'asli' }), e = env({ store, pick: { ok: true, name: 'x.json', text } });
    await e.api.restoreCmd();
    assert.match(e.msgs(), re); assert.equal(e.choices.length, 0); assert.equal(store.getItem('iris.a'), 'asli');
  }
});

test('pulihkan: hanya kunci sah yang masuk daftar, kunci berbahaya disaring', async () => {
  const data = { 'iris.ok': 'a', 'x.y': 'b', 'iris.uji': 'c', 'iris.angka': 7, '__proto__x': 'd' };
  const text = JSON.stringify({ format: 'iris-backup', version: 1, data });
  const store = new Store(), e = env({ store, pick: { ok: true, name: 'x.json', text } });
  await e.api.restoreCmd(); assert.match(e.msgs(), /1 kunci data/); e.choose('ya');
  assert.deepEqual(store.obj(), { 'iris.ok': 'a' });
});

test('pulihkan: cadangan terlalu besar ditolak sebelum menulis', async () => {
  const big = 'a'.repeat(8e6);
  const text = JSON.stringify({ format: 'iris-backup', version: 1, data: { 'iris.a': big, 'iris.b': big } });
  const store = new Store({ 'iris.a': 'asli' }), e = env({ store, pick: { ok: true, name: 'x.json', text } });
  await e.api.restoreCmd(); assert.match(e.msgs(), /terlalu besar/); assert.equal(store.getItem('iris.a'), 'asli');
});

test('pulihkan: penyimpanan penuh di tengah jalan mengembalikan SEMUA data lama (atomik)', async () => {
  const data = { 'iris.a': 'A-baru', 'iris.b': 'B-baru', 'iris.c': 'C-baru' };
  const text = JSON.stringify({ format: 'iris-backup', version: 1, data });
  const store = new Store({ 'iris.a': 'A-lama', 'iris.z': 'Z' }, { failOn: (k) => k === 'iris.c' });   // a dan b sempat tertulis, c gagal
  const e = env({ store, pick: { ok: true, name: 'x.json', text } });
  await e.api.restoreCmd(); e.choose('ya');
  assert.deepEqual(store.obj(), { 'iris.a': 'A-lama', 'iris.z': 'Z' }, 'a dikembalikan, b (baru) dihapus, z utuh');
  assert.match(e.msgs(), /Data lama dikembalikan/); assert.equal(e.reloads.length, 0);
});

test('pulihkan: penyimpanan benar-benar penuh (kuota) juga dibatalkan bersih', async () => {
  const text = JSON.stringify({ format: 'iris-backup', version: 1, data: { 'iris.a': 'x'.repeat(50), 'iris.b': 'y'.repeat(50) } });
  const store = new Store({ 'iris.a': 'kecil' }, { quota: 80 }), e = env({ store, pick: { ok: true, name: 'x.json', text } });
  await e.api.restoreCmd(); e.choose('ya');
  assert.deepEqual(store.obj(), { 'iris.a': 'kecil' }); assert.equal(e.reloads.length, 0);
});
