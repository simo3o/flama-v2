/* =========================================================
   WELLNESS + ADAPTATION ENGINE
   ========================================================= */
function setWellnessValue(key, value, button) {
  const ids = { sleepQuality:'wellSleepQuality', soreness:'wellSoreness', stress:'wellStress', energy:'wellEnergy' };
  const input = document.getElementById(ids[key]);
  if (!input) return;
  input.value = String(value);
  const scale = button?.closest('.wellness-scale') || document.querySelector(`.wellness-scale[data-field="${key}"]`);
  if (scale) scale.querySelectorAll('.wellness-choice').forEach(el => el.classList.toggle('active', el === button || Number(el.textContent.trim().match(/^\d+/)?.[0]) === Number(value)));
}
function saveWellness() {
  const date = selectedDate;
  const fields = { sleepHours:['wellSleepHours',0,24], sleepQuality:['wellSleepQuality',1,5], soreness:['wellSoreness',1,5], stress:['wellStress',1,5], energy:['wellEnergy',1,5] };
  const record = {};
  for (const [key, [id,min,max]] of Object.entries(fields)) {
    const el = document.getElementById(id); const raw = el?.value;
    if (raw === '' || raw === undefined) continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || n > max) { showToast(`Valor invàlid: ${key}`); return; }
    record[key] = n;
  }
  if (!Object.keys(record).length) { showToast('Introdueix almenys una dada'); return; }
  appState.wellness[date] = { ...(appState.wellness[date] || {}), ...record, updatedAt: Date.now() };
  saveState();
  const decision = runAdaptation(date);
  renderToday(); renderVolume();
  showToast(decision && decision.level !== 'maintain' ? 'Benestar desat · sessió revisada' : 'Benestar desat');
}
function loadWellnessForm(date) {
  renderRecoverySignals(date);
  if (typeof renderBiometricsDashboard === 'function') renderBiometricsDashboard(date);
  const w = appState.wellness[date] || {};
  const map = { sleepHours:'wellSleepHours', sleepQuality:'wellSleepQuality', soreness:'wellSoreness', stress:'wellStress', energy:'wellEnergy' };
  for (const [key,id] of Object.entries(map)) {
    const el=document.getElementById(id); if(el) el.value = w[key] ?? '';
    if (key !== 'sleepHours' && w[key] !== undefined) setWellnessValue(key, w[key]);
    else if (key !== 'sleepHours') { const scale=document.querySelector(`.wellness-scale[data-field="${key}"]`); if(scale) scale.querySelectorAll('.wellness-choice').forEach(b=>b.classList.remove('active')); }
  }
}
function getDailySrpe(date) {
  return Object.values(appState.trainingLoad.sessions || {}).filter(x => x.date === date).reduce((sum,x)=>sum+(Number(x.srpe)||0),0);
}
function buildAdaptationDecision(date) {
  const w = appState.wellness[date] || {};
  const acute = Array.from({length:7},(_,i)=>getDailySrpe(addDaysYMD(date,-i))).reduce((a,b)=>a+b,0);
  const chronicDaily = Array.from({length:21},(_,i)=>getDailySrpe(addDaysYMD(date,-(i+7))));
  const chronicWeekly = chronicDaily.reduce((a,b)=>a+b,0)/21*7;
  const ratio = chronicWeekly > 0 ? acute/chronicWeekly : null;
  const hrSessions = Object.values(appState.trainingLoad.sessions || {}).filter(x=>x.date>=addDaysYMD(date,-6)&&x.date<=date&&x.hr&&x.hr.average).length;
  return window.FlameAdaptationEngine.evaluate({ date, wellness:w, daily:appState.readiness.daily, acuteSrpe:acute, chronicWeeklySrpe:chronicWeekly, hrSessions, sessions:appState.trainingLoad.sessions });
}
// Recalcula les càrregues després de qualsevol canvi en l'ajust per recuperació.
function removeAdjustment(date = selectedDate) {
  if (!confirm('Vols eliminar l\'ajust per descans i fer la sessió original, sense adaptar?')) return;
  delete appState.adaptation.dailyFactor[date];
  delete appState.adaptation.pending[date];
  appState.adaptation.history[date] = { ...appState.adaptation.history[date], status: 'removed' };
  saveState(); renderAll(); showToast('Sessió original restaurada');
}
function refreshAfterAdaptation() { invalidateCaches(); renderToday(); }
function runAdaptation(date) {
  if (!appState.adaptation.enabled) return null;
  const decision = buildAdaptationDecision(date);
  if (decision.level === 'maintain') { delete appState.adaptation.dailyFactor[date]; appState.adaptation.history[date]=decision; delete appState.adaptation.pending[date]; saveState(); return decision; }
  // Una decisió ja aprovada o rebutjada no es torna a preguntar si la recomanació no canvia.
  const previous = appState.adaptation.history[date];
  if (previous?.status === 'removed') return previous;
  if (previous && ['approved','rejected'].includes(previous.status) && previous.factor === decision.factor) return previous;
  const settings = appState.adaptation.settings || {};
  const autoMinor = settings.autoMinorChanges === true || appState.adaptation.autoMinorChanges === true;
  if (decision.level === 'minor' && autoMinor) {
    appState.adaptation.dailyFactor[date] = decision.factor;
    decision.status='applied_automatically';
    appState.adaptation.history[date]=decision; delete appState.adaptation.pending[date];
  } else {
    delete appState.adaptation.dailyFactor[date];
    decision.status='pending_approval'; appState.adaptation.pending[date]=decision;
  }
  saveState(); return decision;
}
function applyAdaptation(date, approved) {
  const d=appState.adaptation.pending[date]; if(!d) return;
  if(approved) { appState.adaptation.dailyFactor[date]=d.factor; d.status='approved'; d.appliedAt=Date.now(); }
  else { delete appState.adaptation.dailyFactor[date]; d.status='rejected'; d.rejectedAt=Date.now(); }
  appState.adaptation.history[date]=d; delete appState.adaptation.pending[date]; saveState(); renderAll(); showToast(approved?'Ajust adaptatiu aplicat':'Recomanació rebutjada');
}
function configureAdaptation(enabled, autoMinor) {
  appState.adaptation.enabled=!!enabled;
  appState.adaptation.settings={...(appState.adaptation.settings||{}), autoMinorChanges:!!autoMinor, mode:'rules', requireApprovalForMajor:true};
  appState.adaptation.autoMinorChanges=!!autoMinor;
  saveState(); runAdaptation(selectedDate); renderVolume();
}

