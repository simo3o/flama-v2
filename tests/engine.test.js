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

function buildFuncionalBlocks(run, ymd, cycleNum, slotInSix, accessoryPool, overrides = {}, track = 'funcional') {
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
    isTestWeek: false,
    sessionSeed: 0,
    ...overrides
  };
  const shift = { type: 'train', blockInPair: 0, guardBlockIndex: 0 };
  return run(`buildWorkoutBlocks('${ymd}', '${track}', ${JSON.stringify(shift)}, ${JSON.stringify(ctx)})`);
}

function buildHybridBlocks(run, ymd, cycleNum, slotInSix, accessoryPool, overrides = {}) {
  return buildFuncionalBlocks(run, ymd, cycleNum, slotInSix, accessoryPool, overrides, 'hybrid');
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

test('Funcional segueix els cinc dies principals i afegeix Z2', () => {
  const run = load();
  const day1 = buildFuncionalBlocks(run, '2027-04-01', 1, 1, ['Pallof Press']);
  assert.ok(day1.some(b => b.tag.includes('Weightlifting')));
  assert.ok(day1.some(b => b.tag === 'Weightlifting Drill'));
  assert.ok(day1.some(b => b.tag.startsWith('Metcon')));

  const day2Cycle1 = buildFuncionalBlocks(run, '2027-04-02', 1, 2, ['Pallof Press']);
  assert.ok(!day2Cycle1.some(b => b.tag.includes('Metcon')));
  const day2Cycle2 = buildFuncionalBlocks(run, '2027-04-03', 2, 2, ['Pallof Press']);
  assert.ok(day2Cycle2.some(b => b.tag === 'Metcon · Strength + Metcon'));

  const day3Cycle1 = buildFuncionalBlocks(run, '2027-04-04', 1, 3, ['Pallof Press']);
  assert.ok(day3Cycle1.some(b => b.tag.startsWith('Metcon')));
  const day3Cycle2 = buildFuncionalBlocks(run, '2027-04-05', 2, 3, ['Pallof Press']);
  assert.ok(day3Cycle2.some(b => b.tag === 'Dia 3 · Engine'));
  assert.ok(day3Cycle2.some(b => b.tag === 'Accessoris KB/DB'));

  const day4 = buildFuncionalBlocks(run, '2027-04-06', 1, 4, ['Pallof Press']);
  assert.ok(day4.some(b => b.tag.startsWith('Metcon')));
  const day5 = buildFuncionalBlocks(run, '2027-04-07', 1, 5, ['Pallof Press']);
  assert.ok(day5.some(b => b.tag.startsWith('Metcon')));
  assert.ok(day5.some(b => b.tag === 'Gimnàstics Progressius'));
  assert.ok(day5.some(b => b.title === 'Z2 · Recuperació activa'));
});

test('el generador varia entre sessions i manté el determinisme', () => {
  const run = load();
  const build = seed => buildFuncionalBlocks(run, '2027-04-01', 2, 1, ['Pallof Press'], { sessionSeed: seed });
  const first = build(11);
  assert.strictEqual(JSON.stringify(first), JSON.stringify(build(11)));
  const variants = [11, 12, 13, 14, 15].map(seed => JSON.stringify(build(seed)));
  assert.ok(new Set(variants).size > 1);
});

test('el generador respon al macrocicle, als percentatges i a la recuperació', () => {
  const run = load();
  const normal = buildFuncionalBlocks(run, '2027-04-01', 2, 2, ['Pallof Press'], { sessionSeed: 4 });
  const higherPct = buildFuncionalBlocks(run, '2027-04-01', 2, 2, ['Pallof Press'], { sessionSeed: 4, intensityPct: 90 });
  const normalMain = normal.find(b => b.tag.startsWith('Dia 2'));
  const higherMain = higherPct.find(b => b.tag.startsWith('Dia 2'));
  assert.notStrictEqual(normalMain.title, higherMain.title);

  const fatigued = buildFuncionalBlocks(run, '2027-04-01', 2, 2, ['Pallof Press'], { sessionSeed: 4, readiness: 0.75, rpeFactor: 0.95, recoveryFactor: 0.85 });
  assert.strictEqual(fatigued.find(b => b.tag.startsWith('Dia 2')).load, '4x3');

  const normalMetcon = buildFuncionalBlocks(run, '2027-04-01', 1, 3, ['Pallof Press'], { sessionSeed: 4 });
  const fatiguedMetcon = buildFuncionalBlocks(run, '2027-04-01', 1, 3, ['Pallof Press'], { sessionSeed: 4, readiness: 0.75, rpeFactor: 0.95, recoveryFactor: 0.85 });
  const normalBlock = normalMetcon.find(b => b.tag.startsWith('Metcon'));
  const fatiguedBlock = fatiguedMetcon.find(b => b.tag.startsWith('Metcon'));
  assert.ok(fatiguedBlock.tag.includes('adaptat'));
  assert.notStrictEqual(normalBlock.load, fatiguedBlock.load);
});

test('el track híbrid substitueix l’halterofília per KB/DB', () => {
  const run = load();
  const forbidden = /Snatch|Clean|C&J|Push Jerk|Weightlifting/i;
  for (const cycleNum of [1, 2, 3, 4, 5]) {
    for (const slot of [1, 2, 3, 4, 5]) {
      const blocks = buildHybridBlocks(run, '2027-04-01', cycleNum, slot, ['Pallof Press'], { sessionSeed: cycleNum * 10 + slot });
      assert.ok(!forbidden.test(JSON.stringify(blocks)), `Halterofília al cicle ${cycleNum}, slot ${slot}`);
    }
  }
  const day1 = buildHybridBlocks(run, '2027-04-01', 1, 1, ['Pallof Press']);
  assert.ok(day1.some(b => b.tag.includes('Potència Híbrida')));
  assert.ok(day1.some(b => b.tag === 'Hybrid Power Drill'));
  const day4 = buildHybridBlocks(run, '2027-04-01', 1, 4, ['Pallof Press']);
  assert.ok(day4.some(b => b.title === 'Deadlift + DB Thruster'));
  const testBlocks = buildHybridBlocks(run, '2027-04-01', 1, 1, ['Pallof Press'], { isTestWeek: true });
  assert.ok(!forbidden.test(JSON.stringify(testBlocks)));
});

test('els metcons híbrids no contenen exercicis olímpics', () => {
  const run = load();
  const forbidden = /Snatch|Clean|C&J|Push Jerk|Weightlifting/i;
  for (const type of ['sprint', 'short', 'medium', 'long', 'strength-endurance', 'benchmark']) {
    const template = run(`getHybridMetconForType('${type}', 1, { dbSingleKg: 10, dbPairKg: 12, dlMetconKg: 50 })`);
    assert.ok(!forbidden.test(template.body(10, 1)), type);
  }
});

test('els torns assignen els cinc dies principals de forma sequencial', () => {
  const run = load();
  run(`appState.profile.programStart = '2026-01-01'; appState.shiftHistory = [{ effectiveDate: '2026-01-01', pattern: '1-3' }]; invalidateCaches()`);
  const slots = run(`JSON.stringify(['2026-01-03', '2026-01-04', '2026-01-07', '2026-01-08', '2026-01-11', '2026-01-12'].map(d => getProgramContext(d).slotInSix))`);
  assert.strictEqual(slots, '[1,2,3,4,5,1]');
  assert.strictEqual(run(`getProgramContext('2026-01-02').slotInSix`), 0);
  assert.strictEqual(run(`getProgramContext('2026-01-08').weekIndex`), 1);
});

test('les cadències personalitzades no perden dies d’entrenament', () => {
  const run = load();
  run(`appState.profile.programStart = '2026-01-01'; appState.shiftHistory = [{ effectiveDate: '2026-01-01', pattern: '1-7' }]; invalidateCaches()`);
  const slots = run(`JSON.stringify(['2026-01-03', '2026-01-04', '2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08'].map(d => getProgramContext(d).slotInSix))`);
  assert.strictEqual(slots, '[1,2,3,4,5,1]');
});

test('la recuperació post-guàrdia manté Z2 monoestructural', () => {
  const run = load();
  run(`appState.profile.programStart = '2026-01-01'; appState.shiftHistory = [{ effectiveDate: '2026-01-01', pattern: '1-3' }]; invalidateCaches()`);
  const blocks = run(`buildWorkoutBlocks('2026-01-02', 'funcional', getShiftInfo('2026-01-02'), getProgramContext('2026-01-02'))`);
  const z2 = blocks.find(b => b.tag.includes('Aeròbica') || b.tag.includes('Aeròbic'));
  assert.ok(z2.title.startsWith('Z2 Monoestructural'));
  assert.ok(!z2.title.includes('Z4'));
});
