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
    if (!samples.length) return showToast('L\'entrenament no té dades de FC');
    if (date !== selectedDate) return;
    const values = samples.map(s => s.value);
    document.getElementById('sessionHrAverage').value = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    document.getElementById('sessionHrMax').value = Math.round(Math.max(...values));
    saveSessionMetrics();
    showToast('FC importada');
  } catch (e) { showToast(e.message); }
}

async function shareBackup() {
  try {
    const Filesystem = nativePlugin('Filesystem');
    const { uri } = await Filesystem.writeFile({ path: `flama-backup-${toYMD(new Date())}.json`,
      data: JSON.stringify(appState, null, 2), directory: 'CACHE', encoding: 'utf8' });
    await nativePlugin('Share').share({ files: [uri] });
  } catch (e) { showToast('No s\'ha compartit el backup'); }
}

if (isNativeApp()) document.documentElement.classList.add('native-app');
