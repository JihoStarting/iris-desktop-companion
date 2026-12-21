// Tes penempatan kartu detail (renderer/ctx.js: viewEdge + placePop) saat jendela overlay menggantung di luar layar. Jalankan: node --test tests/
// Kode diambil langsung dari ctx.js dan dijalankan di vm dengan DOM tiruan. Kasus: karakter menempel di tepi kanan layar, RIGHT_PAD 200 px jatuh di luar layar.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'ctx.js'), 'utf8').replace(/\r\n/g, '\n');
function fnSrc(name) {
  const a = SRC.indexOf('\nfunction ' + name + '(');
  assert.ok(a >= 0, 'fungsi tidak ditemukan di ctx.js: ' + name);
  const b = SRC.indexOf('\n}\n', a);
  assert.ok(b > a);
  return SRC.slice(a + 1, b + 2);
}
function lineSrc(prefix) {
  const a = SRC.indexOf('\n' + prefix);
  assert.ok(a >= 0, 'baris tidak ditemukan di ctx.js: ' + prefix);
  return SRC.slice(a + 1, SRC.indexOf('\n', a + 1));
}

// Jendela 640 lebar (BASE_W 440 + RIGHT_PAD 200). Kotak karakter 320 px (kiri 108, kanan 428). Hanya 0..440 px jendela yang terlihat di layar.
function env({ W = 640, H = 760, vis = { left: 0, right: 440 }, side = 'left', pw = 262, ph = 230, railLeft = 10, charBox = { left: 108, right: 428, top: 200, bottom: 700 } } = {}) {
  const popStyle = {};
  const pop = { style: popStyle, offsetWidth: pw, offsetHeight: ph };
  const rect = (o) => ({ left: o.left, right: o.right, top: o.top, bottom: o.bottom, width: o.right - o.left, height: o.bottom - o.top });
  const rail = {
    querySelector: () => ({ getBoundingClientRect: () => rect({ left: railLeft, right: railLeft + 118, top: 300, bottom: 340 }) }),
    getBoundingClientRect: () => rect({ left: railLeft, right: railLeft + 118, top: 120, bottom: 700 }),
  };
  const A = { gid: (id) => (id === 'char' && charBox ? { getBoundingClientRect: () => rect(charBox) } : null) };
  const sandbox = {
    window: { innerWidth: W, innerHeight: H, companion: { winVis: async () => vis } },
    document: { documentElement: {} }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    rail, pop, A, popW: 'music', side, chatBoxes: () => [], Math, Number, parseFloat, Promise, railSig: 'x',
  };
  const code = [lineSrc('const BODY_M ='), 'let visBox = null, visBusy = false;', fnSrc('visRefresh'), fnSrc('viewEdge'), fnSrc('railBaseLeft'), fnSrc('placePop'),
    'this.visRefresh = visRefresh; this.viewEdge = viewEdge; this.placePop = placePop; this.railBaseLeft = railBaseLeft; this.setVis = (v) => { visBox = v; };'].join('\n');
  const ctx = vm.createContext(sandbox);
  vm.runInContext(code, ctx);
  return { ctx, pop, popStyle };
}
const px = (s) => parseFloat(s);

test('viewEdge: tanpa data dari main.js memakai lebar jendela penuh', () => {
  const { ctx } = env();
  assert.deepEqual({ ...ctx.viewEdge() }, { L: 0, R: 640 });
});
test('viewEdge: memakai bagian yang terlihat, dan mengabaikan nilai janggal', () => {
  const { ctx } = env();
  ctx.setVis({ left: 0, right: 440 }); assert.deepEqual({ ...ctx.viewEdge() }, { L: 0, R: 440 });
  ctx.setVis({ left: 108, right: 900 }); assert.deepEqual({ ...ctx.viewEdge() }, { L: 108, R: 640 });   // tidak melebihi lebar jendela
  ctx.setVis({ left: 0, right: 100 }); assert.deepEqual({ ...ctx.viewEdge() }, { L: 0, R: 640 });      // terlalu sempit: tidak masuk akal, pakai jendela penuh
});
test('visRefresh: mengisi tepi terlihat dari winVis dan memaksa tata letak dihitung ulang', async () => {
  const { ctx } = env({ vis: { left: 0, right: 440 } });
  ctx.visRefresh(); await new Promise((r) => setImmediate(r));
  assert.deepEqual({ ...ctx.viewEdge() }, { L: 0, R: 440 });
  assert.equal(ctx.railSig, '');
});

test('BUG semula: tanpa data layar, kartu ditaruh di kanan badan dan melewati tepi layar', () => {
  const { ctx, popStyle } = env();
  ctx.placePop();
  assert.ok(px(popStyle.left) + 262 > 440, 'kartu semula keluar dari bagian yang terlihat (left=' + popStyle.left + ')');
});
test('karakter menempel di tepi kanan layar: kartu tidak melewati tepi layar yang terlihat', () => {
  const { ctx, popStyle } = env();
  ctx.setVis({ left: 0, right: 440 });
  ctx.placePop();
  const left = px(popStyle.left), w = popStyle.width ? px(popStyle.width) : 262;
  assert.ok(left >= 6, 'kiri: ' + left);
  assert.ok(left + w <= 440 - 6, 'kanan kartu ' + (left + w) + ' melewati tepi layar (440)');
});
test('ada ruang di kiri badan: kartu pindah ke kiri dengan lebar penuh', () => {
  const { ctx, popStyle } = env({ W: 900, charBox: { left: 400, right: 720, top: 200, bottom: 700 }, railLeft: 300 });
  ctx.setVis({ left: 0, right: 740 });   // kanan badan hanya sisa sedikit di layar
  ctx.placePop();
  const left = px(popStyle.left);
  assert.ok(left + 262 <= 400 + 80 - 8 + 0.5, 'kartu menimpa badan: kanan=' + (left + 262));
  assert.equal(popStyle.width, '');
});
test('layar lapang (jendela penuh terlihat): perilaku lama tidak berubah', () => {
  const a = env({ W: 640 }); a.ctx.placePop();
  const b = env({ W: 640 }); b.ctx.setVis({ left: 0, right: 640 }); b.ctx.placePop();
  assert.equal(a.popStyle.left, b.popStyle.left);
  assert.equal(a.popStyle.width, b.popStyle.width);
});
test('jendela menggantung di kiri: kartu tidak ditaruh di bagian kiri yang tak terlihat', () => {
  // kiri badan (110) masih >= 6, tapi bagian jendela di kiri 108 px tidak terlihat: kartu harus dipersempit ke bagian yang terlihat
  const { ctx, popStyle } = env({ W: 800, charBox: { left: 300, right: 620, top: 200, bottom: 700 }, railLeft: 10 });
  ctx.setVis({ left: 108, right: 800 });
  ctx.placePop();
  assert.ok(px(popStyle.left) >= 108 + 6, 'kiri kartu ' + popStyle.left);
});
test('tanpa kotak karakter: kartu tetap di dalam bagian yang terlihat (kiri dan kanan)', () => {
  const a = env({ charBox: null, railLeft: 10 }); a.ctx.setVis({ left: 108, right: 640 }); a.ctx.placePop();
  assert.ok(px(a.popStyle.left) >= 108 + 6, 'kiri kartu ' + a.popStyle.left);
  const b = env({ charBox: null, railLeft: 500 }); b.ctx.setVis({ left: 0, right: 440 }); b.ctx.placePop();
  assert.ok(px(b.popStyle.left) + 262 <= 440 - 8 + 0.5, 'kanan kartu ' + (px(b.popStyle.left) + 262));
});
test('railBaseLeft: rel di sisi kanan karakter tidak melewati tepi layar yang terlihat', () => {
  const { ctx } = env();
  const r = { left: 108, right: 428 };
  assert.equal(ctx.railBaseLeft('right', 0, r, 640), 432);   // jendela penuh terlihat: tepat di kanan karakter
  assert.equal(ctx.railBaseLeft('right', 0, r, 440), 316);   // hanya 440 px terlihat: mundur supaya 118 px rel masih terlihat (440 - 124)
  assert.equal(ctx.railBaseLeft('left', 0, r, 440), 10);
  assert.equal(ctx.railBaseLeft('left', 300, r, 440), 310);   // panel /chrome di kiri menggeser rel
});
