/* =========================================================
   SHIFT ENGINE
   ========================================================= */
function getBaseShiftInfo(ymd) {
  const rules = appState.shiftHistory;
  let activeRule = rules[0] || { effectiveDate: '2026-01-01', pattern: '1-3' };
  for (const r of rules) { if (r.effectiveDate <= ymd) activeRule = r; else break; }
  const parts = String(activeRule.pattern || '1-3').split('-').map(Number);
  const onDays = Math.max(1, parts[0] || 1);
  const offDays = Math.max(1, parts[1] || 3);
  const cycleLen = onDays + offDays;
  const diff = diffDaysYMD(activeRule.effectiveDate, ymd);
  const mod = ((diff % cycleLen) + cycleLen) % cycleLen;
  const guardBlockIndex = Math.max(0, Math.floor(diff / cycleLen));
  const pairIndex = Math.floor(guardBlockIndex / 2);
  const blockInPair = guardBlockIndex % 2;
  return { onDays, offDays, cycleLen, mod, guardBlockIndex, pairIndex, blockInPair, pattern: activeRule.pattern };
}
function buildShiftInfoFromOverride(ymd, type) {
  const b = getBaseShiftInfo(ymd);
  const common = { guardBlockIndex: b.guardBlockIndex, pairIndex: b.pairIndex, blockInPair: b.blockInPair, pattern: b.pattern, overridden: true };
  if (type === 'guard') return { ...common, type: 'guard', dayIndex: 0, label: '🚒 Guàrdia 24h (manual)' };
  if (type === 'post') return { ...common, type: 'post', dayIndex: 1, label: '🌅 Post-Guàrdia (manual)' };
  if (type === 'off') return { ...common, type: 'off', dayIndex: 0, label: '😴 Descans manual' };
  return { ...common, type: 'train', dayIndex: 2, label: '💪 Entrenament (manual)' };
}
function getShiftInfo(ymd) {
  if (_shiftCache.has(ymd)) return _shiftCache.get(ymd);
  const override = appState.shiftOverrides[ymd];
  if (override) {
    const result = buildShiftInfoFromOverride(ymd, override);
    _shiftCache.set(ymd, result);
    return result;
  }
  const b = getBaseShiftInfo(ymd);
  let result;
  if (b.mod < b.onDays) {
    result = { type: 'guard', dayIndex: 0, guardBlockIndex: b.guardBlockIndex, pairIndex: b.pairIndex, blockInPair: b.blockInPair, pattern: b.pattern, label: `🚒 Guàrdia 24h · Bloc ${b.blockInPair === 0 ? 'A' : 'B'} (#${b.guardBlockIndex + 1})` };
  } else if (b.mod === b.onDays) {
    result = { type: 'post', dayIndex: 1, guardBlockIndex: b.guardBlockIndex, pairIndex: b.pairIndex, blockInPair: b.blockInPair, pattern: b.pattern, label: `🌅 Post-Guàrdia (Z2) · Bloc ${b.blockInPair === 0 ? 'A' : 'B'}` };
  } else {
    const descDay = b.mod - b.onDays;
    result = { type: 'train', dayIndex: descDay + 1, guardBlockIndex: b.guardBlockIndex, pairIndex: b.pairIndex, blockInPair: b.blockInPair, pattern: b.pattern, label: `💪 Descans ${descDay} · Bloc ${b.blockInPair === 0 ? 'A' : 'B'}` };
  }
  _shiftCache.set(ymd, result);
  return result;
}
function getActivePauseForDate(ymd) { for (const p of appState.pauses) if (ymd >= p.startDate && ymd < p.resumeDate) return p; return null; }
function isSoftReturnDay(ymd) { for (const p of appState.pauses) { if (p.strategy === 'calendar') { const d = diffDaysYMD(p.resumeDate, ymd); if (d >= 0 && d <= 2) return true; } } return false; }
function getAgeFactor() { const age = new Date().getFullYear() - (appState.profile.birthYear || 1982); if (age < 30) return 1.0; if (age < 40) return 0.95; if (age < 50) return 0.90; return 0.85; }
function getRpeFactor(ymd) {
  const rpes = [];
  for (let i = 1; i <= 10; i++) { const v = appState.rpe[addDaysYMD(ymd, -i)]; if (Number.isFinite(v)) rpes.push(v); }
  if (rpes.length < 3) return 1.0;
  const avg = rpes.reduce((a,b) => a+b, 0) / rpes.length;
  if (avg > 8.5) return 0.95;
  if (avg > 8.0) return 0.97;
  if (avg < 6.0) return 1.05;
  return 1.0;
}
function getReadinessFactor(ymd) {
  let factor = 1.0, hardCount = 0;
  for (let i = 1; i <= 8; i++) if (appState.fatigue[addDaysYMD(ymd, -i)] === 'hard') hardCount++;
  factor -= hardCount * 0.05;
  let missed = 0, total = 0;
  const today = toYMD(new Date());
  const firstLogged = Object.keys(appState.logs).filter(d => appState.logs[d]?.completed).sort()[0];
  for (let i = 1; i <= 7; i++) {
    const d = addDaysYMD(ymd, -i);
    if (!firstLogged || d < firstLogged || d >= today) continue;
    const sh = getShiftInfo(d);
    if (sh.type === 'guard' || sh.type === 'off' || getActivePauseForDate(d)) continue;
    total++;
    if (!(appState.logs[d] && appState.logs[d].completed)) missed++;
  }
  if (total > 0) factor -= (missed / total) * 0.10;
  return Math.max(0.75, factor);
}

