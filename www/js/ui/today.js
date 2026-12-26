/* =========================================================
   RENDERING: TODAY
   ========================================================= */
function renderToday() {
  const todayYmd = toYMD(new Date());
  const dateLabel = document.getElementById('todayDateLabel');
  const weekLabel = document.getElementById('todayWeekLabel');
  if (dateLabel) dateLabel.textContent = (selectedDate === todayYmd ? 'Avui · ' : '') + formatDateCatalan(selectedDate);
  const shift = getShiftInfo(selectedDate);
  const ctx = getProgramContext(selectedDate);
  const activeTrack = appState.dayTracks[selectedDate] || appState.globalTrack;
  if (weekLabel) weekLabel.textContent = `${ctx.phaseLabel} · ${shift.pattern}`;
  const macroPill = document.getElementById('todayMacroPill');
  if (macroPill) macroPill.textContent = `✦ ${ctx.cycleName} · ${ctx.phaseLabel} ⓘ`;
  const badgeWrap = document.getElementById('todayShiftBadgeWrap');
  const activePause = getActivePauseForDate(selectedDate);
  if (badgeWrap) {
    let badgeHtml = '';
    if (activePause) badgeHtml = `<span class="shift-badge shift-pause">⏸ Pausa (${activePause.reason})</span>`;
    else if (ctx.isTestWeek) badgeHtml = `<span class="shift-badge shift-test">🏆 Test setmana ${ctx.weekInCycle}</span>`;
    else {
      const cls = shift.type === 'guard' ? 'shift-guard' : shift.type === 'post' ? 'shift-post' : shift.type === 'off' ? 'shift-off' : 'shift-train';
      badgeHtml = `<span class="shift-badge ${cls}">${shift.label}${shift.overridden ? ' ✏️' : ''}</span>`;
    }
    badgeWrap.innerHTML = badgeHtml + ` <button type="button" class="chip-btn" style="margin-left:6px; padding:2px 8px;" onclick="openShiftOverrideModal()">✏️ Canviar torn</button>`;
  }
  // Indicador visible quan la sessió del dia s'ha adaptat per recuperació.
  const recoveryBadge = document.getElementById('todayRecoveryBadge');
  if (recoveryBadge) {
    const pendingRecovery = appState.adaptation?.pending?.[selectedDate];
    const appliedRecovery = appState.adaptation?.dailyFactor?.[selectedDate];
    const historyRecovery = appState.adaptation?.history?.[selectedDate];
    if (pendingRecovery) {
      recoveryBadge.innerHTML = `<span class="recovery-status pending">⚠️ Ajust per recuperació pendent de confirmar</span>`;
      recoveryBadge.style.display = 'block';
    } else if (Number.isFinite(Number(appliedRecovery)) && Number(appliedRecovery) < 1) {
      const pct = Math.round((1 - Number(appliedRecovery)) * 100);
      recoveryBadge.innerHTML = `<button type="button" class="recovery-status" onclick="removeAdjustment()">💚 Sessió adaptada: -${pct}% per recuperació ✕</button>`;
      recoveryBadge.style.display = 'block';
    } else if (historyRecovery?.status === 'approved' || historyRecovery?.status === 'applied_automatically') {
      const pct = Math.round((1 - (Number(historyRecovery.factor) || 1)) * 100);
      recoveryBadge.innerHTML = `<span class="recovery-status">💚 Ajust de recuperació aplicat${pct > 0 ? `: -${pct}%` : ''}</span>`;
      recoveryBadge.style.display = 'block';
    } else { recoveryBadge.innerHTML = ''; recoveryBadge.style.display = 'none'; }
  }
  const btnCF = document.getElementById('dayTrackCF');
  const btnHY = document.getElementById('dayTrackHY');
  if (btnCF) btnCF.classList.toggle('active', activeTrack === 'funcional');
  if (btnHY) btnHY.classList.toggle('active', activeTrack === 'hybrid');
  const overrideNotice = document.getElementById('dayTrackOverrideNotice');
  if (overrideNotice) overrideNotice.style.display = appState.dayTracks[selectedDate] ? 'block' : 'none';
  const postPanel = document.getElementById('postGuardPanel');
  if (postPanel) {
    postPanel.style.display = (!activePause && shift.type === 'post') ? 'block' : 'none';
    const fat = appState.fatigue[selectedDate] || 'normal';
    const bNorm = document.getElementById('btnFatigueNormal');
    const bHard = document.getElementById('btnFatigueHard');
    if (bNorm) bNorm.className = fat === 'normal' ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outlined';
    if (bHard) bHard.className = fat === 'hard' ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-outlined';
  }
  const pauseBanner = document.getElementById('activePauseBanner');
  if (pauseBanner) {
    if (activePause) {
      pauseBanner.style.display = 'block';
      document.getElementById('pauseBannerTitle').textContent = `⏸ Programa pausat · ${activePause.reason}`;
      document.getElementById('pauseBannerDesc').textContent = `Represa prevista el ${formatDateCatalan(activePause.resumeDate)}.`;
    } else pauseBanner.style.display = 'none';
  }
  const blocksWrap = document.getElementById('workoutBlocksContainer');
  const volumeNote = document.getElementById('sessionVolumeNote');
  if (blocksWrap) {
    if (activePause) { blocksWrap.innerHTML = ''; if (volumeNote) volumeNote.textContent = ''; }
    else {
      const blocks = buildWorkoutBlocks(selectedDate, activeTrack, shift, ctx);
      const totalVol = estimateSessionVolume(blocks);
      blocksWrap.innerHTML = blocks.map(b => {
        const cls = b.blockClass || (shift.type === 'post' ? 'block-rec' : (activeTrack === 'hybrid' ? 'block-hy' : ''));
        const benchBtn = b.benchmarkId ? `<div class="action-row"><button type="button" class="btn btn-primary btn-sm" onclick="openBenchmarkModal('${b.benchmarkId}', '${b.benchmarkUnit}')">🏆 Guardar resultat benchmark</button></div>` : '';
        return `<div class="w-block ${cls}"><div class="w-block-head"><span class="w-block-tag">${b.tag}</span><span class="w-block-load">${b.load}</span></div><div class="w-block-title">${b.title}</div><div class="w-block-desc">${b.desc}</div>${benchBtn}</div>`;
      }).join('');
      if (volumeNote) volumeNote.textContent = totalVol > 0 ? `Volum estimat sessió: ${totalVol} kg` : '';
    }
  }
  const rpePanel = document.getElementById('rpePanel');
  const showSessionMetrics = shift.type === 'train' || shift.type === 'post';
  if (rpePanel) rpePanel.style.display = showSessionMetrics ? 'block' : 'none';
  const sessionMetricsPanel = document.getElementById('sessionMetricsPanel');
  if (sessionMetricsPanel) sessionMetricsPanel.style.display = showSessionMetrics ? 'block' : 'none';
  const undoWrap = document.getElementById('undoAdjustWrap');
  if (undoWrap) undoWrap.style.display = appState.adjustments[selectedDate] ? 'block' : 'none';
  const log = appState.logs[selectedDate] || { completed: false, notes: '' };
  const notesEl = document.getElementById('sessionNotes');
  if (notesEl) notesEl.value = log.notes || '';
  const durationEl = document.getElementById('sessionDuration');
  if (durationEl) durationEl.value = log.durationMin || '';
  const hrAvgEl = document.getElementById('sessionHrAverage');
  if (hrAvgEl) hrAvgEl.value = log.hrAverage || '';
  const hrMaxEl = document.getElementById('sessionHrMax');
  if (hrMaxEl) hrMaxEl.value = log.hrMax || '';
  const rpeSlider = document.getElementById('rpeSlider');
  if (rpeSlider) rpeSlider.value = log.sessionRpe || appState.rpe[selectedDate] || 5;
  updateSessionRpeDisplay(Number(rpeSlider?.value || log.sessionRpe || appState.rpe[selectedDate] || 5));
  const srpeNote = document.getElementById('sessionLoadNote');
  if (srpeNote) srpeNote.textContent = log.durationMin && log.sessionRpe ? `Càrrega interna: ${log.durationMin * log.sessionRpe} UA (min × RPE)` : 'Introdueix duració i RPE per calcular la càrrega interna.';
  const btnComplete = document.getElementById('btnToggleComplete');
  if (btnComplete) {
    if (log.completed) { btnComplete.className = 'btn btn-tonal btn-block'; btnComplete.textContent = '✓ Sessió completada (toca per desmarcar)'; }
    else { btnComplete.className = 'btn btn-success btn-block'; btnComplete.textContent = '✓ Marcar sessió completada'; }
  }
}
function updateSessionRpeDisplay(value) {
  const slider = document.getElementById('rpeSlider');
  if (slider) slider.style.setProperty('--rpe-progress', `${Math.max(0, Math.min(100, ((Number(value) - 1) / 9) * 100))}%`);
  const valueEl = document.getElementById('rpeValue');
  const labelEl = document.getElementById('rpeLabel');
  if (valueEl) valueEl.textContent = String(value);
  if (labelEl) labelEl.textContent = value <= 2 ? 'Molt suau' : value <= 4 ? 'Suau' : value <= 6 ? 'Moderat' : value <= 8 ? 'Dur' : 'Molt dur / màxim';
}
function onRpeSliderChange(value) { updateSessionRpeDisplay(Number(value)); }
function onRpeSliderCommit(value) { setRpe(Number(value)); }
function setRpe(val) {
  const n = Math.max(1, Math.min(10, Math.round(Number(val))));
  appState.rpe[selectedDate] = n; // Manté el factor d'autoregulació que ja utilitza el programa.
  const log = appState.logs[selectedDate] || { completed: false, notes: '', volumeKg: 0 };
  log.sessionRpe = n;
  appState.logs[selectedDate] = log;
  syncTrainingLoadSession(selectedDate);
  if (appState.adaptation.enabled) runAdaptation(selectedDate);
  saveState();
  renderToday();
  if (document.getElementById('view-wellness')?.classList.contains('active') && typeof renderBiometricsDashboard === 'function') renderBiometricsDashboard(selectedDate);
  updateSessionRpeDisplay(n);
  const note = document.getElementById('sessionLoadNote');
  if (note) note.textContent = log.durationMin ? `Càrrega interna: ${log.durationMin * n} UA (min × RPE)` : 'Introdueix la duració per calcular la càrrega interna.';
}
function saveSessionMetrics() {
  const log = appState.logs[selectedDate] || { completed: false, notes: '', volumeKg: 0 };
  const duration = Number(document.getElementById('sessionDuration')?.value);
  const hrAverage = Number(document.getElementById('sessionHrAverage')?.value);
  const hrMax = Number(document.getElementById('sessionHrMax')?.value);
  if (Number.isFinite(duration) && duration >= 1 && duration <= 1440) log.durationMin = duration; else delete log.durationMin;
  // Inici i final coherents amb la durada (es conserva l'hora d'inici si ja es coneix).
  if (log.durationMin) {
    const start = Date.parse(log.startTime) || (selectedDate === toYMD(new Date()) ? Date.now() - log.durationMin * 60000 : NaN);
    if (start) { log.startTime = new Date(start).toISOString(); log.endTime = new Date(start + log.durationMin * 60000).toISOString(); }
  } else { delete log.startTime; delete log.endTime; }
  if (Number.isFinite(hrAverage) && hrAverage >= 30 && hrAverage <= 250) log.hrAverage = hrAverage; else delete log.hrAverage;
  if (Number.isFinite(hrMax) && hrMax >= 30 && hrMax <= 260) log.hrMax = hrMax; else delete log.hrMax;
  const rpe = Number(document.getElementById('rpeSlider')?.value);
  if (Number.isFinite(rpe) && rpe >= 1 && rpe <= 10) log.sessionRpe = rpe;
  appState.logs[selectedDate] = log;
  syncTrainingLoadSession(selectedDate);
  if (appState.adaptation.enabled) runAdaptation(selectedDate);
  saveState();
  renderToday();
  if (document.getElementById('view-wellness')?.classList.contains('active') && typeof renderBiometricsDashboard === 'function') renderBiometricsDashboard(selectedDate);
  const note = document.getElementById('sessionLoadNote');
  if (note) note.textContent = log.durationMin && log.sessionRpe ? `Càrrega interna: ${log.durationMin * log.sessionRpe} UA (min × RPE)` : 'Introdueix duració i RPE per calcular la càrrega interna.';
}
function saveSessionNotes() {
  const log = appState.logs[selectedDate] || { completed: false, notes: '', volumeKg: 0 };
  log.notes = document.getElementById('sessionNotes')?.value || '';
  appState.logs[selectedDate] = log;
  saveState();
}
function syncTrainingLoadSession(date) {
  const log = appState.logs[date];
  const id = `session-${date}`;
  if (!log || !log.completed || !log.durationMin || !log.sessionRpe) { delete appState.trainingLoad.sessions[id]; return; }
  appState.trainingLoad.sessions[id] = {
    id, date, durationMin: log.durationMin, sessionRpe: log.sessionRpe,
    srpe: log.durationMin * log.sessionRpe,
    hr: (log.hrAverage || log.hrMax) ? { average: log.hrAverage || null, max: log.hrMax || null, source: 'manual', quality: 'user-entered' } : null,
    externalVolumeKg: log.volumeKg || 0, track: log.track || appState.globalTrack,
    sessionType: 'training', source: 'manual', updatedAt: Date.now()
  };
}

