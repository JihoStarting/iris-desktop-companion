// Linter JavaScript (by: KangJiho). Jalankan: npx eslint   (perlu: npm i -D eslint @eslint/js globals)
// Sengaja sempit, seperti ruff.toml: hanya galat nyata (variabel tak terdefinisi, kode tak terjangkau, dll.), bukan gaya penulisan.
const js = require('@eslint/js');
const globals = require('globals');

const rules = {
  ...js.configs.recommended.rules,
  'no-unused-vars': 'off',        // banyak parameter dan impor yang sengaja tak terpakai
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-useless-escape': 'off',
  'no-control-regex': 'off',      // pola karakter kontrol disengaja (saringan masukan)
  'no-misleading-character-class': 'off',
  'no-cond-assign': ['error', 'except-parens'],
  'no-prototype-builtins': 'off',
  'no-inner-declarations': 'off',
  'no-case-declarations': 'off',
  'no-fallthrough': 'off',
};

module.exports = [
  { ignores: ['node_modules/**', 'storage/**', 'assets/**', 'IrisLauncher-src/**', 'rea-reports/**', 'iris_rs/**', 'docs/**', '_cadangan/**', 'vv-engine/**', 'vv-engine.bak-*/**', 'models/**', 'screens/**'] },
  {   // proses utama Electron dan skrip Node: CommonJS
    files: ['electron/**/*.js', 'tests/**/*.js', 'eslint.config.js', 'scripts/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node } },
    rules,
  },
  {   // fungsi di cctv-main.js yang disuntikkan ke halaman CCTV (executeJavaScript): berjalan di peramban, bukan di Node
    files: ['electron/cctv/cctv-main.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, ort: 'readonly', DETC: 'readonly', sess: 'writable' } },
  },
  {   // jendela overlay: modul ES di peramban
    files: ['renderer/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser } },
    rules,
  },
];
