/* =========================================================
   PROGRAM CONTEXT
   ========================================================= */
function getProgramStartDate(ymd) {
  const configured = appState.profile.programStart;
  const firstRule = appState.shiftHistory.slice().sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate))[0];
  const fallback = firstRule && isValidYMD(firstRule.effectiveDate) ? firstRule.effectiveDate : '2026-01-01';
  if (isValidYMD(configured) && (!isValidYMD(ymd) || ymd >= configured)) return configured;
  return fallback;
}
function getTrainingOrdinal(ymd) {
  const start = getProgramStartDate(ymd);
  if (!isValidYMD(ymd) || ymd <= start) return 0;
  const cacheKey = `${start}|${ymd}`;
  if (_trainingOrdinalCache.has(cacheKey)) return _trainingOrdinalCache.get(cacheKey);
  const days = diffDaysYMD(start, ymd);
  let ordinal = 0;
  for (let i = 0; i < days; i++) {
    if (getShiftInfo(addDaysYMD(start, i)).type === 'train') ordinal++;
  }
  _trainingOrdinalCache.set(cacheKey, ordinal);
  return ordinal;
}
function getRecoveryFactor(ctx) {
  const readiness = Number(ctx.readiness) || 1;
  const rpeFactor = Number(ctx.rpeFactor) || 1;
  const recoveryFactor = Number(ctx.recoveryFactor) || 1;
  return Math.max(0.75, Math.min(1.05, readiness * rpeFactor * recoveryFactor));
}
function getProgramContext(ymd) {
  if (_ctxCache.has(ymd)) return _ctxCache.get(ymd);
  const shift = getShiftInfo(ymd);
  const weekIndex = Math.max(0, Math.floor(diffDaysYMD(getProgramStartDate(ymd), ymd) / 7));
  let slotInSix = null;
  let slotInBlock = null;
  let sessionSeed = shift.guardBlockIndex;
  if (shift.type === 'post') {
    slotInSix = 0;
    slotInBlock = 0;
  } else if (shift.type === 'train') {
    sessionSeed = getTrainingOrdinal(ymd);
    slotInSix = (sessionSeed % 5) + 1;
    slotInBlock = slotInSix;
  }
  if (shift.type === 'train') {
    const pending = Object.entries(appState.adjustments)
      .filter(([d,a]) => a.strategy === 'cascade' && !a.resolved && a.pendingSlot !== null && d <= ymd)
      .sort(([d1],[d2]) => d1.localeCompare(d2))[0];
    if (pending) {
      slotInSix = pending[1].pendingSlot;
      sessionSeed = Number(pending[1].created) || sessionSeed;
    }
  }
  const macroPass = Math.floor(weekIndex / 60) + 1;
  const weekInMacro = weekIndex % 60;
  const cycleNum = Math.floor(weekInMacro / 12) + 1;
  const weekInCycle = (weekInMacro % 12) + 1;
  const cycleProfile = CYCLE_PROFILES[cycleNum] || CYCLE_PROFILES[1];
  const ws = WEEK_SCHEME[weekInCycle - 1] || WEEK_SCHEME[0];
  const readiness = getReadinessFactor(ymd);
  const rpeFactor = getRpeFactor(ymd);
  const ageFactor = getAgeFactor();
  const softReturn = isSoftReturnDay(ymd);
  const totalSessions = Object.values(appState.logs).filter(l => l && l.completed).length;
  const macroBonus = Math.min(MACRO_BONUS_CAP, Math.floor(totalSessions / 300) * 2);
  let intensityPct = ws.pct + macroBonus;
  if (softReturn) intensityPct = Math.round(intensityPct * 0.9);
  const recoveryFactor = Number(appState.adaptation?.dailyFactor?.[ymd]) || 1;
  intensityPct = Math.round(intensityPct * readiness * rpeFactor * recoveryFactor);
  const volumeFactor = ws.vol * ageFactor;
  const isTestWeek = [6, 12, 24, 36, 48, 60].includes(weekInMacro + 1);
  const phaseLabel = ws.phase === 'deload' ? `Setmana ${weekInCycle}/12 (Descàrrega)` : ws.phase === 'test' ? `Setmana ${weekInCycle}/12 (Test)` : `Setmana ${weekInCycle}/12`;
  const result = { cycleNum, weekInCycle, weekIndex, weekInMacro, macroPass, slotInSix, slotInBlock, guardBlockIndex: shift.guardBlockIndex, blockInPair: shift.blockInPair, cycleProfile, cycleName: cycleProfile.name, weekScheme: ws, phaseType: ws.phase, phaseLabel, intensityPct: Math.min(95, Math.max(50, intensityPct)), readiness, rpeFactor, ageFactor, volumeFactor, softReturn, isTestWeek, macroBonus, totalSessions, recoveryFactor, sessionSeed };
  _ctxCache.set(ymd, result);
  return result;
}
function consumePendingCascade(ymd) {
  const shift = getShiftInfo(ymd);
  if (shift.type !== 'train') return;
  const pending = Object.entries(appState.adjustments).filter(([d,a]) => a.strategy === 'cascade' && !a.resolved && a.pendingSlot !== null && d <= ymd).sort(([d1],[d2]) => d1.localeCompare(d2))[0];
  if (pending) { pending[1].resolved = true; saveState(); }
}
