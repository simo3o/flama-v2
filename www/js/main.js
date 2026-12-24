/* =========================================================
   RENDER ALL & INIT
   ========================================================= */
function renderAll() {
  updateProfileBadge();
  renderToday();
  renderCalendar();
  renderPRs();
  renderVolume();
  const wellnessLabel = document.getElementById('wellnessDateLabel'); if (wellnessLabel) wellnessLabel.textContent = `Benestar · ${formatDateCatalan(selectedDate)}`;
  const lastRule = appState.shiftHistory[appState.shiftHistory.length - 1];
  if (lastRule) document.getElementById('btnShiftChip').textContent = `⚙ Torn ${lastRule.pattern}`;
}

/* =========================================================
   TESTS ASSERTIUS
   ========================================================= */
window._test = {
  ctxToday: () => getProgramContext(toYMD(new Date())),
  blocksToday: (track) => buildWorkoutBlocks(toYMD(new Date()), track || 'funcional', getShiftInfo(toYMD(new Date())), getProgramContext(toYMD(new Date()))),
  volumeToday: (track) => estimateSessionVolume(buildWorkoutBlocks(toYMD(new Date()), track || 'funcional', getShiftInfo(toYMD(new Date())), getProgramContext(toYMD(new Date())))),
  acrToday: () => computeAcuteChronicRatio(toYMD(new Date())),
  assertions: {
    volumeNonZeroForTrainDay: () => {
      const ymd = toYMD(new Date());
      const sh = getShiftInfo(ymd);
      if (sh.type !== 'train') return { skipped: true, reason: `Avui és ${sh.type}` };
      const v = estimateSessionVolume(buildWorkoutBlocks(ymd, appState.globalTrack, sh, getProgramContext(ymd)));
      if (v <= 0) throw new Error(`Volum hauria de ser > 0, però és ${v}`);
      return { ok: true, value: v };
    },
    ctxHasValidFields: () => {
      const ctx = getProgramContext(toYMD(new Date()));
      const required = ['cycleNum', 'weekInCycle', 'macroPass', 'intensityPct', 'readiness', 'rpeFactor', 'ageFactor', 'volumeFactor'];
      const missing = required.filter(k => ctx[k] === undefined || ctx[k] === null);
      if (missing.length > 0) throw new Error(`Falten camps: ${missing.join(', ')}`);
      if (ctx.cycleNum < 1 || ctx.cycleNum > 5) throw new Error(`cycleNum fora de rang: ${ctx.cycleNum}`);
      return { ok: true };
    },
    shiftIsValid: () => {
      const sh = getShiftInfo(toYMD(new Date()));
      if (!['guard', 'post', 'train', 'off'].includes(sh.type)) throw new Error(`Shift type invàlid: ${sh.type}`);
      return { ok: true, type: sh.type };
    },
    acrIsNullOrNumber: () => {
      const acr = computeAcuteChronicRatio(toYMD(new Date()));
      if (acr !== null && (typeof acr !== 'number' || isNaN(acr))) throw new Error(`ACR invàlid: ${acr}`);
      return { ok: true, value: acr };
    },
    parseRepsWorks: () => {
      const cases = ['5x4', '4x4 · 1x3 · 1x2', '3x(1x2@75%,1x2@80%,1x2@85%)', '6x2 + salts/medball', '5x5'];
      for (const c of cases) { const v = parseRepsString(c); if (v <= 0) throw new Error(`parseRepsString('${c}') retornà ${v}`); }
      return { ok: true, count: cases.length };
    },
    olyRepsWork: () => {
      const cases = ['EMOM 10 min · 2 reps @ 70-75%', 'Every 75s x 10 min · 1 rep @ 65-88%', 'Every 90s x 12 min · 8x2 @ 75-80%'];
      for (const c of cases) { const v = estimateOlyReps(c); if (v <= 0) throw new Error(`estimateOlyReps('${c}') retornà ${v}`); }
      return { ok: true, count: cases.length };
    },
    cacheInvalidates: () => {
      const ymd = toYMD(new Date());
      const ctx1 = getProgramContext(ymd);
      const ctx2 = getProgramContext(ymd);
      if (ctx1 !== ctx2) throw new Error('Cache no retorna la mateixa instància');
      invalidateCaches();
      const ctx3 = getProgramContext(ymd);
      if (ctx3 === ctx1) throw new Error('invalidateCaches no ha netejat');
      return { ok: true };
    },
    adaptationEngineReturnsBoundedFactor: () => {
      const original = appState.wellness[toYMD(new Date())];
      try {
        appState.wellness[toYMD(new Date())] = { sleepHours: 3, sleepQuality: 1, soreness: 5, stress: 5, energy: 1 };
        const d = buildAdaptationDecision(toYMD(new Date()));
        if (d.factor < 0.75 || d.factor > 1.05) throw new Error(`Factor fora de rang: ${d.factor}`);
        if (d.level !== 'major') throw new Error(`S'esperava major, rebut ${d.level}`);
        return { ok: true, readiness: d.readiness, factor: d.factor };
      } finally { if(original) appState.wellness[toYMD(new Date())]=original; else delete appState.wellness[toYMD(new Date())]; }
    },
    customPatternWorks: () => {
      // Amb un patró 2-3: dos dies de guàrdia, un post-guàrdia i després descans.
      const original = appState.shiftHistory.slice();
      let sh0, sh1, sh2, sh3;
      try {
        appState.shiftHistory = [{ effectiveDate: '2026-01-01', pattern: '2-3' }];
        invalidateCaches();
        const testYmd = '2026-01-01';
        sh0 = getShiftInfo(testYmd);
        sh1 = getShiftInfo(addDaysYMD(testYmd, 1));
        sh2 = getShiftInfo(addDaysYMD(testYmd, 2));
        sh3 = getShiftInfo(addDaysYMD(testYmd, 3));
      } finally {
        appState.shiftHistory = original;
        invalidateCaches();
      }
      if (sh0.type !== 'guard') throw new Error(`Dia 0 hauria de ser guàrdia, és ${sh0.type}`);
      if (sh1.type !== 'guard') throw new Error(`Dia 1 hauria de ser guàrdia, és ${sh1.type}`);
      if (sh2.type !== 'post') throw new Error(`Dia 2 hauria de ser post-guàrdia, és ${sh2.type}`);
      if (sh3.type !== 'train') throw new Error(`Dia 3 hauria de ser descans/entrenament, és ${sh3.type}`);
      return { ok: true, pattern: '2-3', sequence: [sh0.type, sh1.type, sh2.type, sh3.type] };
    }
  },
  runAll: () => {
    console.log('=== FLAMA HÍBRID · TESTS ===');
    console.log('Data:', toYMD(new Date()));
    console.log('Storage key:', STORAGE_KEY);
    console.log('Patró actiu:', appState.shiftHistory[appState.shiftHistory.length - 1]?.pattern);
    console.log('Overrides actius:', Object.keys(appState.shiftOverrides).length);
    console.log('Total sessions:', Object.values(appState.logs).filter(l => l && l.completed).length);
    const tests = window._test.assertions;
    let passed = 0, failed = 0, skipped = 0;
    for (const [name, fn] of Object.entries(tests)) {
      try {
        const r = fn();
        if (r && r.skipped) { console.log(`⏭️  ${name}: ${r.reason}`); skipped++; }
        else { console.log(`✅ ${name}`, r && r.value !== undefined ? `(value: ${r.value})` : ''); passed++; }
      } catch (e) { console.error(`❌ ${name}: ${e.message}`); failed++; }
    }
    console.log(`\nResum: ${passed} passed, ${failed} failed, ${skipped} skipped`);
    return { passed, failed, skipped };
  }
};

/* =========================================================
   STORAGE EVENT
   ========================================================= */
window.addEventListener('storage', (ev) => {
  if (ev.key !== STORAGE_KEY) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      appState = sanitizeState(JSON.parse(raw));
      invalidateCaches();
      renderAll();
      showToast('Dades actualitzades des d\'una altra pestanya');
    }
  } catch (e) { console.warn('[Flama] Error recarregant estat:', e); }
});

/* =========================================================
   INIT
   ========================================================= */
function init() {
  document.getElementById('globalTrackCF').classList.toggle('active', appState.globalTrack === 'funcional');
  document.getElementById('globalTrackHY').classList.toggle('active', appState.globalTrack === 'hybrid');
  renderAll();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

/* =========================================================
   SERVICE WORKER (offline)
   ========================================================= */
if ('serviceWorker' in navigator && !isNativeApp()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('[Flama] Service Worker no registrat:', err);
    });
  });
}