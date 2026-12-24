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
    'engine/shifts', 'engine/program', 'engine/schemes', 'engine/metcons', 'engine/workout'];
  for (const f of files) vm.runInContext(fs.readFileSync(`${__dirname}/../www/js/${f}.js`, 'utf8'), ctx);
  return code => vm.runInContext(code, ctx);
}

function buildFuncionalBlocks(run, ymd, cycleNum, slotInSix, accessoryPool) {
  run('invalidateCaches()');
  const cycleProfile = run(`CYCLE_PROFILES[${cycleNum}]`);
  cycleProfile.accessoryPool = accessoryPool;
  const ctx = {
    cycleNum,
    weekInCycle: 1,
    weekIndex: 0,
    macroPass: 1,
    intensityPct: 72,
    slotInSix,
    cycleProfile,
    weekScheme: run('WEEK_SCHEME[0]'),
    volumeFactor: 1,
    isTestWeek: false
  };
  const shift = { type: 'train', blockInPair: 0, guardBlockIndex: 0 };
  return run(`buildWorkoutBlocks('${ymd}', 'funcional', ${JSON.stringify(shift)}, ${JSON.stringify(ctx)})`);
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

test('Funcional genera una sola línia DB Bench Press amb unitats', () => {
  const run = load();
  const blocks = buildFuncionalBlocks(run, '2027-04-01', 1, 2, ['DB Bench Press']);
  const block = blocks.find(b => b.tag === 'Strength Set · Cadena Posterior');
  const lines = block.desc.split('\n');
  assert.strictEqual(lines.filter(line => line.includes('DB Bench Press')).length, 1);
  assert.match(block.desc, /DB Bench Press: 3x10-12 reps \([^)]*kg\)/);
  assert.ok(lines.every(line => !/: \d+$/.test(line)), block.desc);
});

test('Funcional no duplica Barbell Row ni accessoris combinats', () => {
  const run = load();
  const blocks = buildFuncionalBlocks(run, '2027-04-02', 3, 1, ['Pallof Press']);
  const main = blocks.find(b => b.tag.includes('Força Tracció'));
  const accessories = blocks.find(b => b.tag === 'Accessoris de Tracció');
  assert.strictEqual(main.title, 'Barbell Row');
  assert.strictEqual((main.desc.match(/Barbell Row/g) || []).length, 1);
  assert.strictEqual((accessories.desc.match(/Pallof Press/g) || []).length, 1);
  assert.match(accessories.desc, /Pallof Press: 3x10-12 reps/);
});
