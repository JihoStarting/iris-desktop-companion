const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8');
const code = src.slice(src.indexOf('function pickVoice'), src.indexOf('function setVoice'));
const pickVoice = vm.runInNewContext(`(${code.trim()})`, { Math });

const list = [{ id: 2, name: 'Shikoku Metan (ノーマル)' }, { id: 8, name: 'Kasukabe Tsumugi (ノーマル)' }];

test('pickVoice: nomor dan nama', () => {
  assert.strictEqual(pickVoice(list, '2').id, 8);
  assert.strictEqual(pickVoice(list, 'tsumugi kasukabe').id, 8);
  assert.strictEqual(pickVoice(list, 'tidak ada'), undefined);
  assert.strictEqual(pickVoice(list, '9'), undefined);
});

test('pickVoice: acak tidak mengulang suara sekarang', () => {
  assert.strictEqual(pickVoice(list, 'acak', 2, () => 0).id, 8);
  assert.strictEqual(pickVoice(list, 'acak', 8, () => 0.99).id, 2);
});
