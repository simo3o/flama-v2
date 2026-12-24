/* =========================================================
   VOLUME
   ========================================================= */
function estimateSessionVolume(blocks) { if (!Array.isArray(blocks)) return 0; return blocks.reduce((sum, b) => sum + (Number(b.volumeKg) || 0), 0); }
function getTrackVolumeFactor(track) { return track === 'hybrid' ? 0.85 : 1.0; }
function computeWeeklyVolume(ymd) {
  const start = addDaysYMD(ymd, -6);
  let totalKg = 0, sessions = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDaysYMD(start, i);
    const sh = getShiftInfo(d);
    if (sh.type === 'guard' || sh.type === 'off' || getActivePauseForDate(d)) continue;
    const log = appState.logs[d];
    if (log && log.completed) {
      sessions++;
      const track = log.track || appState.dayTracks[d] || appState.globalTrack;
      totalKg += (Number(log.volumeKg) || 0) * getTrackVolumeFactor(track);
    }
  }
  return { totalKg: Math.round(totalKg), sessions };
}
function computeAcuteChronicRatio(ymd) {
  const acute = computeWeeklyVolume(ymd).totalKg;
  let chronicSum = 0, chronicWeeks = 0;
  for (let w = 0; w < 4; w++) {
    const d = addDaysYMD(ymd, -w * 7);
    let pausedDays = 0;
    for (let i = 0; i < 7; i++) if (getActivePauseForDate(addDaysYMD(d, i))) pausedDays++;
    if (pausedDays >= 5) continue;
    chronicSum += computeWeeklyVolume(d).totalKg;
    chronicWeeks++;
  }
  if (chronicWeeks === 0) return null;
  const chronic = chronicSum / chronicWeeks;
  return chronic > 0 ? acute / chronic : null;
}
function computeMonotony(ymd) {
  const daily = [];
  for (let i = 0; i < 7; i++) {
    const d = addDaysYMD(ymd, -i);
    const sh = getShiftInfo(d);
    if (sh.type === 'guard' || sh.type === 'off' || getActivePauseForDate(d)) { daily.push(null); continue; }
    const log = appState.logs[d];
    daily.push(log && log.completed ? (Number(log.volumeKg) || 0) : 0);
  }
  const valid = daily.filter(v => v !== null);
  if (valid.length === 0) return null;
  const mean = valid.reduce((a,b) => a+b, 0) / valid.length;
  if (mean === 0) return null;
  const variance = valid.reduce((a,b) => a + Math.pow(b - mean, 2), 0) / valid.length;
  const sd = Math.sqrt(variance);
  return sd === 0 ? null : mean / sd;
}
function computeStrain(ymd) {
  const vol = computeWeeklyVolume(ymd).totalKg;
  const mono = computeMonotony(ymd);
  return mono === null ? null : vol * mono;
}

