/* =========================================================
   STATE MANAGEMENT
   ========================================================= */
function sanitizeMovement(m) {
  if (!m || typeof m !== 'object' || !m.id || !m.name) return null;
  const cats = ['Força','Olímpics','Híbrid','Gimnàstics'];
  const units = ['kg','reps','sec'];
  const value = Number(m.value);
  const clean = {
    id: String(m.id), name: String(m.name),
    category: cats.includes(m.category) ? m.category : 'Força',
    unit: units.includes(m.unit) ? m.unit : 'kg',
    value: Number.isFinite(value) && value >= 0 ? value : 0,
    history: Array.isArray(m.history) ? m.history.filter(h => h && isValidYMD(h.date) && Number.isFinite(Number(h.value))).map(h => ({ date: h.date, value: Number(h.value) })).sort((a,b) => a.date.localeCompare(b.date)) : []
  };
  if (m.stdRatio !== undefined && Number.isFinite(Number(m.stdRatio))) clean.stdRatio = Number(m.stdRatio);
  if (m.stdRef !== undefined && Number.isFinite(Number(m.stdRef))) clean.stdRef = Number(m.stdRef);
  if (m.lowerBetter) clean.lowerBetter = true;
  if (clean.history.length === 0 && clean.value > 0) clean.history = [{ date: '2026-01-10', value: clean.value }];
  return clean;
}
function sanitizeShiftPattern(p) {
  if (typeof p !== 'string') return null;
  const m = p.match(/^(\d+)-(\d+)$/);
  if (!m) return null;
  const onDays = Math.max(1, Math.min(7, Number(m[1])));
  const offDays = Math.max(1, Math.min(14, Number(m[2])));
  return `${onDays}-${offDays}`;
}
function sanitizeState(raw) {
  // Migració suau del nom antic del track (dades locals, backups i Firestore).
  raw = JSON.parse(JSON.stringify(raw ?? null).replace(/"crossfit"/g, '"funcional"'));
  const defaultStart = toYMD(new Date());
  const base = {
    updatedAt: Date.now(), globalTrack: 'funcional',
    profile: { weight: 83, birthYear: 1982, programStart: defaultStart },
    shiftHistory: [{ effectiveDate: '2026-01-01', pattern: '1-3' }],
    shiftOverrides: {},
    logs: {}, fatigue: {}, dayTracks: {}, adjustments: {}, pauses: [], rpe: {},
    trainingLoad: { sessions: {} }, wellness: {}, readiness: { daily: {}, baseline: {}, lastSync: null },
    adaptation: { enabled: false, mode: 'rules', autoMinorChanges: false, requireApprovalForMajor: true, pending: {}, history: {}, weeklyReviews: {}, algorithmVersion: 1, dailyFactor: {}, settings: { mode: 'recommendations', autoMinorChanges: false, requireApprovalForMajor: true } },
    movements: JSON.parse(JSON.stringify(DEFAULT_MOVEMENTS))
  };
  if (!raw || typeof raw !== 'object') return base;
  base.updatedAt = Number(raw.updatedAt) || Date.now();
  base.globalTrack = raw.globalTrack === 'hybrid' ? 'hybrid' : 'funcional';
  if (raw.profile && typeof raw.profile === 'object') {
    base.profile.weight = Number(raw.profile.weight) || 83;
    base.profile.birthYear = Number(raw.profile.birthYear) || 1982;
    base.profile.programStart = isValidYMD(raw.profile.programStart) ? raw.profile.programStart : defaultStart;
  }
  if (Array.isArray(raw.shiftHistory) && raw.shiftHistory.length > 0) {
    const cleanRules = raw.shiftHistory
      .filter(r => r && isValidYMD(r.effectiveDate) && sanitizeShiftPattern(r.pattern) !== null)
      .map(r => ({ effectiveDate: r.effectiveDate, pattern: sanitizeShiftPattern(r.pattern) }))
      .sort((a,b) => a.effectiveDate.localeCompare(b.effectiveDate));
    if (cleanRules.length > 0) base.shiftHistory = cleanRules;
  }
  if (raw.shiftOverrides && typeof raw.shiftOverrides === 'object') {
    for (const k of Object.keys(raw.shiftOverrides)) {
      if (!isValidYMD(k)) continue;
      const v = raw.shiftOverrides[k];
      if (v === 'guard' || v === 'post' || v === 'off' || v === 'train') base.shiftOverrides[k] = v;
    }
  }
  if (raw.logs && typeof raw.logs === 'object') {
    for (const k of Object.keys(raw.logs)) {
      if (!isValidYMD(k)) continue;
      const l = raw.logs[k];
      if (l && typeof l === 'object') {
        const cleanLog = {
          completed: !!l.completed,
          notes: typeof l.notes === 'string' ? l.notes : '',
          volumeKg: Number.isFinite(Number(l.volumeKg)) ? Number(l.volumeKg) : 0,
          track: (l.track === 'hybrid' || l.track === 'funcional') ? l.track : undefined
        };
        const durationMin = Number(l.durationMin);
        const sessionRpe = Number(l.sessionRpe);
        const hrAverage = Number(l.hrAverage);
        const hrMax = Number(l.hrMax);
        if (Number.isFinite(durationMin) && durationMin >= 1 && durationMin <= 1440) cleanLog.durationMin = durationMin;
        if (Number.isFinite(sessionRpe) && sessionRpe >= 1 && sessionRpe <= 10) cleanLog.sessionRpe = sessionRpe;
        if (Number.isFinite(hrAverage) && hrAverage >= 30 && hrAverage <= 250) cleanLog.hrAverage = hrAverage;
        if (Number.isFinite(hrMax) && hrMax >= 30 && hrMax <= 260) cleanLog.hrMax = hrMax;
        for (const key of ['startTime', 'endTime']) if (!Number.isNaN(Date.parse(l[key]))) cleanLog[key] = l[key];
        base.logs[k] = cleanLog;
      }
    }
  }
  if (raw.fatigue && typeof raw.fatigue === 'object') for (const k of Object.keys(raw.fatigue)) { if (isValidYMD(k) && (raw.fatigue[k]==='normal'||raw.fatigue[k]==='hard')) base.fatigue[k] = raw.fatigue[k]; }
  if (raw.dayTracks && typeof raw.dayTracks === 'object') for (const k of Object.keys(raw.dayTracks)) { if (isValidYMD(k) && (raw.dayTracks[k]==='funcional'||raw.dayTracks[k]==='hybrid')) base.dayTracks[k] = raw.dayTracks[k]; }
  if (raw.adjustments && typeof raw.adjustments === 'object') {
    for (const k of Object.keys(raw.adjustments)) {
      if (!isValidYMD(k)) continue;
      const a = raw.adjustments[k];
      if (a && (a.strategy==='cascade'||a.strategy==='skip')) base.adjustments[k] = { strategy: a.strategy, pendingSlot: Number.isFinite(Number(a.pendingSlot)) ? Number(a.pendingSlot) : null, resolved: !!a.resolved, created: Number(a.created) || Date.now() };
    }
  }
  if (raw.pauses && Array.isArray(raw.pauses)) base.pauses = raw.pauses.filter(p => p && isValidYMD(p.startDate) && isValidYMD(p.resumeDate)).map(p => ({ startDate: p.startDate, resumeDate: p.resumeDate, reason: typeof p.reason === 'string' ? p.reason : 'Altres', strategy: p.strategy === 'calendar' ? 'calendar' : 'shift' }));
  if (raw.rpe && typeof raw.rpe === 'object') for (const k of Object.keys(raw.rpe)) { if (isValidYMD(k)) { const v = Number(raw.rpe[k]); if (Number.isFinite(v) && v>=1 && v<=10) base.rpe[k] = v; } }
  // Model de càrrega i recuperació: camps nous opcionals i compatibles amb backups antics.
  for (const [date, log] of Object.entries(base.logs)) {
    if (!log.completed || !log.durationMin || !log.sessionRpe) continue;
    const id = `session-${date}`;
    base.trainingLoad.sessions[id] = {
      id, date, durationMin: log.durationMin, sessionRpe: log.sessionRpe,
      srpe: log.durationMin * log.sessionRpe,
      hr: (log.hrAverage || log.hrMax) ? { average: log.hrAverage || null, max: log.hrMax || null, source: 'manual', quality: 'user-entered' } : null,
      externalVolumeKg: log.volumeKg || 0, track: log.track || base.globalTrack,
      sessionType: 'training', source: 'manual', updatedAt: Date.now()
    };
  }
  if (raw.trainingLoad && raw.trainingLoad.sessions && typeof raw.trainingLoad.sessions === 'object') {
    for (const [id, session] of Object.entries(raw.trainingLoad.sessions)) {
      if (!session || !isValidYMD(session.date)) continue;
      const durationMin = Number(session.durationMin), sessionRpe = Number(session.sessionRpe);
      if (!Number.isFinite(durationMin) || durationMin < 1 || durationMin > 1440 || !Number.isFinite(sessionRpe) || sessionRpe < 1 || sessionRpe > 10) continue;
      const hr = session.hr && typeof session.hr === 'object' ? session.hr : null;
      const avg = hr ? Number(hr.average) : NaN, max = hr ? Number(hr.max) : NaN;
      base.trainingLoad.sessions[String(id)] = {
        id: String(id), date: session.date, durationMin, sessionRpe, srpe: durationMin * sessionRpe,
        hr: hr ? { average: Number.isFinite(avg) && avg >= 30 && avg <= 250 ? avg : null, max: Number.isFinite(max) && max >= 30 && max <= 260 ? max : null, source: typeof hr.source === 'string' ? hr.source : 'unknown', quality: typeof hr.quality === 'string' ? hr.quality : 'unknown' } : null,
        externalVolumeKg: Number.isFinite(Number(session.externalVolumeKg)) ? Number(session.externalVolumeKg) : 0,
        track: session.track === 'hybrid' ? 'hybrid' : 'funcional',
        sessionType: typeof session.sessionType === 'string' ? session.sessionType : 'training',
        source: typeof session.source === 'string' ? session.source : 'manual', updatedAt: Number(session.updatedAt) || Date.now()
      };
    }
  }
  if (raw.wellness && typeof raw.wellness === 'object') for (const [date, w] of Object.entries(raw.wellness)) {
    if (!isValidYMD(date) || !w || typeof w !== 'object') continue;
    const clean = {};
    for (const key of ['fatigue','soreness','stress','motivation','sleepQuality','energy']) { const v = Number(w[key]); if (Number.isInteger(v) && v >= 1 && v <= 5) clean[key] = v; }
    const sleepHours = Number(w.sleepHours); if (Number.isFinite(sleepHours) && sleepHours >= 0 && sleepHours <= 24) clean.sleepHours = sleepHours;
    if (typeof w.illness === 'boolean') clean.illness = w.illness;
    if (Object.keys(clean).length) base.wellness[date] = clean;
  }
  if (raw.readiness && typeof raw.readiness === 'object') {
    base.readiness.lastSync = typeof raw.readiness.lastSync === 'string' ? raw.readiness.lastSync : null;
    for (const key of ['daily','baseline']) if (raw.readiness[key] && typeof raw.readiness[key] === 'object') base.readiness[key] = raw.readiness[key];
  }
  if (raw.adaptation && typeof raw.adaptation === 'object') {
    base.adaptation.enabled = raw.adaptation.enabled === true;
    base.adaptation.mode = raw.adaptation.mode === 'recommendations' ? 'recommendations' : 'rules';
    base.adaptation.autoMinorChanges = raw.adaptation.autoMinorChanges === true;
    base.adaptation.requireApprovalForMajor = raw.adaptation.requireApprovalForMajor !== false;
    base.adaptation.algorithmVersion = Number(raw.adaptation.algorithmVersion) || 1;
    for (const key of ['pending','history','weeklyReviews','settings']) if (raw.adaptation[key] && typeof raw.adaptation[key] === 'object') base.adaptation[key] = raw.adaptation[key];
    if (raw.adaptation.dailyFactor && typeof raw.adaptation.dailyFactor === 'object') for (const [date, factor] of Object.entries(raw.adaptation.dailyFactor)) { const n=Number(factor); if (isValidYMD(date) && Number.isFinite(n) && n >= 0.75 && n <= 1.05) base.adaptation.dailyFactor[date]=n; }
  }
  if (Array.isArray(raw.movements) && raw.movements.length > 0) {
    const cleanMovs = raw.movements.map(sanitizeMovement).filter(Boolean);
    if (cleanMovs.length > 0) base.movements = cleanMovs;
  }
  if (['light','dark','system'].includes(raw?.theme)) base.theme = raw.theme;
  return base;
}
function loadState() { try { const raw = localStorage.getItem(STORAGE_KEY); return sanitizeState(raw ? JSON.parse(raw) : null); } catch (e) { return sanitizeState(null); } }

let appState = loadState();
let selectedDate = toYMD(new Date());
let calViewYear = new Date().getFullYear();
let calViewMonth = new Date().getMonth();
let currentPrFilter = 'all';
let activePrModalId = null;
let activeBenchmarkId = null;

function saveState() {
  appState.updatedAt = Date.now();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) {}
  invalidateCaches();
}
function showToast(msg) {
  const el = document.getElementById('toastMsg');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2800);
}

