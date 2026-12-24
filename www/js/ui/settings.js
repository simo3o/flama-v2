/* =========================================================
   SHIFT MODAL
   ========================================================= */
function updateShiftPatternPreview() {
  const n = Math.max(1, Math.min(7, Number(document.getElementById('shiftOnDays').value) || 1));
  const m = Math.max(1, Math.min(14, Number(document.getElementById('shiftOffDays').value) || 3));
  const total = n + m;
  document.getElementById('shiftPatternPreview').textContent = `Patró: ${n}-${m} (cicle ${total} dies · 1 bloc cada ${total} dies)`;
}
function renderShiftModal() {
  const startEl = document.getElementById('shiftProgramStartInput');
  if (startEl) startEl.value = appState.profile.programStart;
  const effEl = document.getElementById('shiftEffectiveDate');
  if (effEl) effEl.value = toYMD(new Date());
  const lastRule = appState.shiftHistory[appState.shiftHistory.length - 1];
  if (lastRule) {
    const [n, m] = lastRule.pattern.split('-').map(Number);
    document.getElementById('shiftOnDays').value = n;
    document.getElementById('shiftOffDays').value = m;
    updateShiftPatternPreview();
  }
  const histList = document.getElementById('shiftHistoryList');
  if (histList) histList.innerHTML = appState.shiftHistory.slice().reverse().map(r => `
    <div class="pr-item" style="margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
      <div><strong>${r.effectiveDate}</strong> · Patró ${r.pattern}</div>
      <button type="button" class="btn btn-danger btn-sm" onclick="deleteShiftRule('${r.effectiveDate}')">✕</button>
    </div>
  `).join('');
}
function saveProgramStartFromShiftModal() { const val = document.getElementById('shiftProgramStartInput').value; if (!isValidYMD(val)) { showToast('Data invàlida'); return; } appState.profile.programStart = val; saveState(); showToast('Inici desat'); }
function saveShiftRule() {
  const n = Number(document.getElementById('shiftOnDays').value);
  const m = Number(document.getElementById('shiftOffDays').value);
  const eff = document.getElementById('shiftEffectiveDate').value;
  if (!Number.isInteger(n) || !Number.isInteger(m) || n < 1 || n > 7 || m < 1 || m > 14) {
    showToast('Cadència invàlida (N 1-7, M 1-14)');
    return;
  }
  if (!isValidYMD(eff)) { showToast('Data invàlida'); return; }
  const pattern = `${n}-${m}`;
  const existingIdx = appState.shiftHistory.findIndex(r => r.effectiveDate === eff);
  if (existingIdx >= 0) appState.shiftHistory[existingIdx].pattern = pattern;
  else appState.shiftHistory.push({ effectiveDate: eff, pattern });
  appState.shiftHistory.sort((a,b) => a.effectiveDate.localeCompare(b.effectiveDate));
  saveState(); renderShiftModal(); renderToday(); renderCalendar();
  const chip = document.getElementById('btnShiftChip');
  if (chip) chip.textContent = `⚙ Torn ${pattern}`;
  showToast(`Regla afegida: ${pattern} (efectiva ${eff})`);
}
function deleteShiftRule(effectiveDate) {
  if (appState.shiftHistory.length <= 1) { showToast('No es pot esborrar l\'última regla'); return; }
  appState.shiftHistory = appState.shiftHistory.filter(r => r.effectiveDate !== effectiveDate);
  saveState(); renderShiftModal(); renderToday(); renderCalendar(); showToast('Regla esborrada');
}

/* =========================================================
   SHIFT OVERRIDE MODAL
   ========================================================= */
function openShiftOverrideModal() {
  document.getElementById('overrideDateText').textContent = `Dia: ${formatDateCatalan(selectedDate)}`;
  const current = appState.shiftOverrides[selectedDate];
  document.querySelectorAll('input[name="overrideType"]').forEach(r => {
    r.checked = (r.value === current) || (!current && r.value === 'train');
  });
  renderShiftOverrideList();
  openModal('modalShiftOverride');
}
function applyShiftOverride() {
  const type = document.querySelector('input[name="overrideType"]:checked')?.value;
  if (!type) return;
  appState.shiftOverrides[selectedDate] = type;
  saveState();
  closeModal('modalShiftOverride');
  renderToday();
  renderCalendar();
  if (document.getElementById('view-volume')?.classList.contains('active') || document.getElementById('view-wellness')?.classList.contains('active')) { renderVolume(); const label=document.getElementById('wellnessDateLabel'); if(label) label.textContent=`Benestar · ${formatDateCatalan(selectedDate)}`; }
  showToast(`Torn canviat: ${type}`);
}
function clearShiftOverride() {
  delete appState.shiftOverrides[selectedDate];
  saveState();
  closeModal('modalShiftOverride');
  renderToday();
  renderCalendar();
  showToast('Override esborrat');
}
function clearShiftOverrideForDate(ymd) {
  delete appState.shiftOverrides[ymd];
  saveState();
  renderShiftOverrideList();
  renderToday();
  renderCalendar();
  showToast('Override esborrat');
}
function renderShiftOverrideList() {
  const listEl = document.getElementById('shiftOverrideList');
  if (!listEl) return;
  const entries = Object.entries(appState.shiftOverrides).sort(([a],[b]) => a.localeCompare(b));
  if (entries.length === 0) {
    listEl.innerHTML = '<div class="small-note">Cap override actiu.</div>';
    return;
  }
  const labels = { guard: '🚒 Guàrdia', post: '🌅 Post', off: '😴 Descans', train: '💪 Train' };
  listEl.innerHTML = entries.map(([ymd, type]) => `
    <div class="pr-item" style="margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
      <div><strong>${ymd}</strong> · ${labels[type] || type}</div>
      <button type="button" class="btn btn-danger btn-sm" onclick="clearShiftOverrideForDate('${ymd}')">✕</button>
    </div>
  `).join('');
}

/* =========================================================
   ADJUSTMENTS
   ========================================================= */
function openAdjustModal() { document.getElementById('adjustDateText').textContent = `Dia: ${formatDateCatalan(selectedDate)}`; openModal('modalAdjust'); }
function applyAdjustment() {
  const strategy = document.querySelector('input[name="adjustStrategy"]:checked')?.value || 'cascade';
  const ctx = getProgramContext(selectedDate);
  appState.adjustments[selectedDate] = { strategy, pendingSlot: strategy === 'cascade' ? ctx.slotInSix : null, resolved: strategy === 'skip', created: Date.now() };
  saveState(); closeModal('modalAdjust'); renderToday(); showToast(strategy === 'cascade' ? 'Sessió desplaçada' : 'Dia omès');
}
function undoAdjustmentForDate() { delete appState.adjustments[selectedDate]; saveState(); renderToday(); showToast('Desfet'); }

/* =========================================================
   PAUSES
   ========================================================= */
function openPauseModal() { document.getElementById('pauseResumeDate').value = addDaysYMD(toYMD(new Date()), 7); openModal('modalPauseProgram'); }
function saveProgramPause() { const reason = document.getElementById('pauseReasonSelect').value; const resume = document.getElementById('pauseResumeDate').value; if (!isValidYMD(resume)) { showToast('Data invàlida'); return; } appState.pauses.push({ startDate: toYMD(new Date()), resumeDate: resume, reason, strategy: 'shift' }); saveState(); closeModal('modalPauseProgram'); renderToday(); showToast('Pausa registrada'); }
function resumeProgramNow() { const today = toYMD(new Date()); appState.pauses = appState.pauses.map(p => (today >= p.startDate && today < p.resumeDate) ? { ...p, resumeDate: today } : p); saveState(); renderToday(); showToast('Programa reprès'); }

/* =========================================================
   PROFILE
   ========================================================= */
function openProfileModal() { document.getElementById('profWeight').value = appState.profile.weight; document.getElementById('profBirthYear').value = appState.profile.birthYear; document.getElementById('profProgramStart').value = appState.profile.programStart; openModal('modalProfile'); }
function saveProfile() {
  const w = Number(document.getElementById('profWeight').value);
  const by = Number(document.getElementById('profBirthYear').value);
  const ps = document.getElementById('profProgramStart').value;
  if (w > 0) appState.profile.weight = w;
  if (by > 1900 && by < 2100) appState.profile.birthYear = by;
  if (isValidYMD(ps)) appState.profile.programStart = ps;
  saveState(); closeModal('modalProfile'); updateProfileBadge(); renderToday(); showToast('Perfil desat');
}
function updateProfileBadge() { const el = document.getElementById('profileSummaryBadge'); if (!el) return; const age = new Date().getFullYear() - (appState.profile.birthYear || 1982); el.textContent = `${appState.profile.weight} kg · ${age} anys`; }

/* =========================================================
   TRACK SWITCHES
   ========================================================= */
function setGlobalTrack(track) { appState.globalTrack = track; saveState(); document.getElementById('globalTrackCF').classList.toggle('active', track === 'funcional'); document.getElementById('globalTrackHY').classList.toggle('active', track === 'hybrid'); renderToday(); renderCalendar(); }
function setDayTrack(track) { appState.dayTracks[selectedDate] = track; saveState(); renderToday(); }
function clearDayTrack() { delete appState.dayTracks[selectedDate]; saveState(); renderToday(); }
function setDayFatigue(level) { appState.fatigue[selectedDate] = level; saveState(); renderToday(); }

