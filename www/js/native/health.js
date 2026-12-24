/* Health Connect i backup dins l'app d'Android. En el navegador no fa res. */
const isNativeApp = () => !!window.Capacitor?.isNativePlatform?.();
const nativePlugin = name => window.Capacitor?.Plugins?.[name];

async function authorizeHealth(types) {
  const Health = nativePlugin('Health');
  if (!Health || !(await Health.isAvailable()).available) throw new Error('Health Connect no disponible');
  const status = await Health.requestAuthorization({ read: types, write: [] });
  if (types.some(t => !status.readAuthorized.includes(t))) throw new Error('Falta el permís de lectura');
  return Health;
}

// Uneix intervals solapats i retorna els minuts totals.
function mergedMinutes(intervals) {
  let total = 0, end = 0;
  for (const [a, b] of intervals.sort((x, y) => x[0] - y[0])) {
    if (b > end) { total += b - Math.max(a, end); end = b; }
  }
  return total / 60000;
}

// Son que acaba en el dia indicat. Si hi ha diverses fonts, es pren la més completa (no se sumen).
function sleepHoursFor(samples, ymd) {
  const bySource = {};
  for (const s of samples) {
    if (toYMD(new Date(s.endDate)) !== ymd) continue;
    const parts = s.stages?.length ? s.stages.filter(x => x.stage !== 'awake' && x.stage !== 'inBed') : [s];
    if (s.sleepState === 'awake' && !s.stages?.length) continue;
    (bySource[s.sourceId || ''] ||= []).push(...parts.map(x => [Date.parse(x.startDate), Date.parse(x.endDate)]));
  }
  const best = Math.max(0, ...Object.values(bySource).map(mergedMinutes));
  return best ? Math.round(best / 6) / 10 : null;
}

function dayRange(ymd) {
  return { startDate: new Date(`${ymd}T00:00:00`).toISOString(), endDate: new Date(`${addDaysYMD(ymd, 1)}T00:00:00`).toISOString() };
}

async function importSleep() {
  const date = selectedDate;
  try {
    const Health = await authorizeHealth(['sleep']);
    const { samples } = await Health.readSamples({ dataType: 'sleep', ...dayRange(date),
      startDate: new Date(`${addDaysYMD(date, -1)}T00:00:00`).toISOString(), limit: 500 });
    const hours = sleepHoursFor(samples, date);
    if (hours === null) return showToast('No hi ha son registrat per a este dia');
    if (date !== selectedDate) return;
    document.getElementById('wellSleepHours').value = hours;
    showToast(`Son: ${hours} h. Completa la resta i desa`);
  } catch (e) { showToast(e.message); }
}

async function importHeartRate() {
  const date = selectedDate;
  try {
    const Health = await authorizeHealth(['heartRate', 'workouts']);
    const { workouts } = await Health.queryWorkouts({ ...dayRange(date), limit: 50 });
    if (!workouts.length) return showToast('No hi ha cap entrenament del rellotge este dia');
    const longest = workouts.sort((a, b) => b.duration - a.duration)[0];
    const { samples } = await Health.readSamples({ dataType: 'heartRate', startDate: longest.startDate, endDate: longest.endDate, limit: 20000 });
    if (date !== selectedDate) return;
    document.getElementById('sessionDuration').value = Math.round(longest.duration / 60);
    (appState.logs[date] ||= { completed: false, notes: '', volumeKg: 0 }).startTime = longest.startDate;
    if (!samples.length) { saveSessionMetrics(); return showToast('Durada importada; l\'entrenament no té dades de FC'); }
    const values = samples.map(s => s.value);
    document.getElementById('sessionHrAverage').value = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    document.getElementById('sessionHrMax').value = Math.round(Math.max(...values));
    saveSessionMetrics();
    showToast('FC i durada importades');
  } catch (e) { showToast(e.message); }
}

// Mitjana diària d'una sola font (la que cobreix més dies), per a no mesclar rellotge i banda.
function dailyAverages(samples) {
  const sources = {};
  for (const s of samples) {
    // Les lectures a partir de les 18 h compten per a la nit del dia següent.
    const day = toYMD(new Date(Date.parse(s.endDate) + 6 * 3600000));
    ((sources[s.sourceId || ''] ||= {})[day] ||= []).push(s.value);
  }
  const best = Object.values(sources).sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0] || {};
  return Object.fromEntries(Object.entries(best).map(([d, v]) => [d, Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10]));
}

const HEALTH_FIELDS = { sleep: 'son', rhr: 'FC en repòs', hrv: 'VFC' };
const missingHealth = date => Object.keys(HEALTH_FIELDS).filter(k => !(appState.readiness.daily[date]?.[k] > 0));
const healthRuns = {};
// Una sola lectura alhora per data, i com a molt una d'automàtica cada 5 minuts.
function ensureHealth(date = selectedDate) {
  const run = healthRuns[date] ||= { at: 0, busy: null };
  if (run.busy || !missingHealth(date).length || Date.now() - run.at < 300000) return run.busy;
  run.at = Date.now();
  return run.busy = importHealth(true).finally(() => { run.busy = null; });
}
function applyPendingAdjustment(date) {
  if (missingHealth(date).length || !appState.adaptation.enabled || date < toYMD(new Date())) return;
  runAdaptation(date);
  if (appState.adaptation.pending[date]) applyAdaptation(date, true);
}

// silent: lectura automàtica, només si ja hi ha permisos i sense avisos.
async function importHealth(silent) {
  const date = selectedDate;
  const types = ['sleep', 'restingHeartRate', 'heartRateVariability'];
  try {
    if (silent) {
      const status = await nativePlugin('Health')?.checkAuthorization({ read: types, write: [] });
      if (!status || types.some(t => !status.readAuthorized.includes(t))) return;
    }
    const Health = await authorizeHealth(types);
    const range = { startDate: new Date(`${addDaysYMD(date, -29)}T00:00:00`).toISOString(), endDate: dayRange(date).endDate, limit: 20000 };
    const daily = appState.readiness.daily;
    for (const [key, dataType] of [['rhr', 'restingHeartRate'], ['hrv', 'heartRateVariability']]) {
      const { samples } = await Health.readSamples({ dataType, ...range });
      for (const [day, value] of Object.entries(dailyAverages(samples))) (daily[day] ||= {})[key] = value;
    }
    const { samples } = await Health.readSamples({ dataType: 'sleep', ...range,
      startDate: new Date(`${addDaysYMD(date, -1)}T00:00:00`).toISOString() });
    const hours = sleepHoursFor(samples, date);
    if (hours !== null) {
      (daily[date] ||= {}).sleep = hours;
      appState.wellness[date] = { ...(appState.wellness[date] || {}), sleepHours: hours, updatedAt: Date.now() };
    }
    appState.readiness.lastSync = new Date().toISOString();
    saveState();
    if (daily[date] && appState.adaptation.enabled) { runAdaptation(date); saveState(); }
    applyPendingAdjustment(date);
    const missing = missingHealth(date);
    if (missing.length) showToast(`Dades de Health Connect incompletes: falta ${missing.map(k => HEALTH_FIELDS[k]).join(', ')}`);
    renderToday(); renderVolume(); loadWellnessForm(selectedDate);
    if (!silent) !missing.length && showToast('Dades de Health Connect completes');
  } catch (e) { if (!silent) showToast(e.message); }
}

// Amb dades del dia s'amaguen els selectors manuals (es poden recuperar amb un botó).
let manualWellnessDate = null;
function showManualWellness() { manualWellnessDate = selectedDate; renderRecoverySignals(selectedDate); }

function renderRecoverySignals(date) {
  const el = document.getElementById('recoverySignals');
  if (!el) return;
  const data = appState.readiness.daily[date] || {};
  const hasData = isNativeApp() && (data.sleep > 0 || data.hrv > 0 || data.rhr > 0);
  const hide = hasData && manualWellnessDate !== date;
  document.getElementById('manualWellness')?.classList.toggle('hidden', hide);
  document.getElementById('btnShowManual')?.classList.toggle('hidden', !hide);
  const lines = [['hrv', 'VFC', 'ms'], ['rhr', 'FC en repòs', 'bpm']].map(([key, name, unit]) => {
    const s = window.FlameAdaptationEngine.signal(appState.readiness.daily, date, key);
    if (!s) return `${name}: sense dada este dia`;
    if (!s.ready) return `${name}: ${Math.round(s.today)} ${unit} · línia base ${s.days}/14 dies`;
    return `${name}: ${Math.round(s.today)} ${unit} (habitual ${Math.round(s.base)}) ${s.bad ? '⚠️' : '✓'}`;
  });
  if (data.sleep > 0) lines.unshift(`Son: ${data.sleep} h`);
  el.textContent = lines.join(' · ');
}

if (isNativeApp()) window.addEventListener('load', () => ensureHealth());

async function shareBackup() {
  try {
    const Filesystem = nativePlugin('Filesystem');
    const { uri } = await Filesystem.writeFile({ path: `flama-backup-${toYMD(new Date())}.json`,
      data: JSON.stringify(appState, null, 2), directory: 'CACHE', encoding: 'utf8' });
    await nativePlugin('Share').share({ files: [uri] });
  } catch (e) { showToast('No s\'ha compartit el backup'); }
}

if (isNativeApp()) document.documentElement.classList.add('native-app');
