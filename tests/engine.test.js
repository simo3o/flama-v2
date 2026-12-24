const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const vm = require('vm');

function load() {
  const store = {};
  const ctx = vm.createContext({
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { getElementById: () => null, querySelectorAll: () => [] },
  });
  ctx.window = ctx;
  const files = ['engine/adaptation', 'config', 'core/dates', 'core/volume-helpers', 'core/state',
    'engine/shifts', 'engine/program', 'engine/schemes'];
  for (const f of files) vm.runInContext(fs.readFileSync(`${__dirname}/../www/js/${f}.js`, 'utf8'), ctx);
  return code => vm.runInContext(code, ctx);
}

test('un usuari nou no té cap penalització', () => {
  assert.strictEqual(load()('getReadinessFactor(toYMD(new Date()))'), 1);
});

test('els dies futurs no compten com a sessions fallades', () => {
  const run = load();
  run('appState.logs[toYMD(new Date())] = { completed: true }; invalidateCaches()');
  assert.strictEqual(run('getReadinessFactor(addDaysYMD(toYMD(new Date()), 10))'), 1);
});

test("l'ajust aprovat redueix la intensitat", () => {
  const run = load();
  const before = run('getProgramContext(toYMD(new Date())).intensityPct');
  run('appState.adaptation.dailyFactor[toYMD(new Date())] = 0.85; invalidateCaches()');
  const after = run('getProgramContext(toYMD(new Date())).intensityPct');
  assert.ok(Math.abs(after - before * 0.85) <= 1, `${before} -> ${after}`);
});

test('VFC i FC en repòs només ajusten juntes i amb línia base', () => {
  const run = load();
  run(`var daily = {}; for (let i = 1; i <= 20; i++) daily[addDaysYMD('2027-02-01', -i)] = { hrv: 60 + i % 3, rhr: 50 + i % 2 }`);
  const ev = today => run(`daily['2027-02-01'] = ${today}; FlameAdaptationEngine.evaluate({ date: '2027-02-01', daily }).factor`);
  assert.strictEqual(ev('{ hrv: 40, rhr: 50 }'), 1);
  assert.strictEqual(ev('{ hrv: 40, rhr: 60 }'), 0.95);
  assert.strictEqual(run(`FlameAdaptationEngine.evaluate({ date: '2027-02-01', daily: { '2027-02-01': { hrv: 40, rhr: 60 } } }).factor`), 1);
});

test('poc de son, sense res més, no redueix', () => {
  const run = load();
  assert.strictEqual(run(`FlameAdaptationEngine.evaluate({ date: '2027-02-01', wellness: { sleepHours: 4.5 } }).factor`), 1);
  assert.strictEqual(run(`FlameAdaptationEngine.evaluate({ date: '2027-02-01', wellness: { sleepHours: 4.5, energy: 1 } }).factor`), 0.85);
});

test('les dades antigues del track es migren', () => {
  const run = load();
  assert.strictEqual(run(`sanitizeState({ dayTracks: { '2027-01-01': 'cross' + 'fit' } }).dayTracks['2027-01-01']`), 'funcional');
});
