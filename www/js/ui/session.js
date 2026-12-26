/* =========================================================
   SESSION COMPLETE
   ========================================================= */
function toggleSessionComplete() {
  const activePause = getActivePauseForDate(selectedDate);
  if (activePause) { showToast('Dia en pausa — no es pot marcar'); return; }
  saveSessionMetrics();
  const log = appState.logs[selectedDate] || { completed: false, notes: '', volumeKg: 0 };
  log.completed = !log.completed;
  if (log.completed) {
    const shift = getShiftInfo(selectedDate);
    const ctx = getProgramContext(selectedDate);
    const track = appState.dayTracks[selectedDate] || appState.globalTrack;
    const blocks = buildWorkoutBlocks(selectedDate, track, shift, ctx);
    log.volumeKg = estimateSessionVolume(blocks);
    log.track = track;
    consumePendingCascade(selectedDate);
  } else {
    log.volumeKg = 0;
  }
  appState.logs[selectedDate] = log;
  syncTrainingLoadSession(selectedDate);
  if (appState.adaptation.enabled) runAdaptation(selectedDate);
  saveState();
  renderToday();
  if (document.getElementById('view-wellness')?.classList.contains('active') && typeof renderBiometricsDashboard === 'function') renderBiometricsDashboard(selectedDate);
  if (document.getElementById('view-volume')?.classList.contains('active') || document.getElementById('view-wellness')?.classList.contains('active')) { renderVolume(); const label=document.getElementById('wellnessDateLabel'); if(label) label.textContent=`Benestar · ${formatDateCatalan(selectedDate)}`; }
  showToast(log.completed ? `Sessió completada ✓ (${log.volumeKg} kg)` : 'Sessió desmarcada');
}

