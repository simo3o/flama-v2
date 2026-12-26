/* =========================================================
   NAVIGATION & MODALS
   ========================================================= */
function switchTab(tab) {
  document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => { n.classList.remove('active'); n.removeAttribute('aria-current'); });
  const sec = document.getElementById('view-' + tab), nav = document.getElementById('nav-' + tab);
  if (sec) sec.classList.add('active');
  if (nav) { nav.classList.add('active'); nav.setAttribute('aria-current', 'page'); }
  if (tab === 'calendar') renderCalendar();
  if (tab === 'backup') { renderVolume(); applyTheme(); }
  if (tab === 'wellness' && isNativeApp()) ensureHealth(selectedDate);
  if (tab === 'prs') renderPRs();
  if (tab === 'volume' || tab === 'wellness') { renderVolume(); loadWellnessForm(selectedDate); const label=document.getElementById('wellnessDateLabel'); if(label) label.textContent=`Benestar · ${formatDateCatalan(selectedDate)}`; }
}
function openModal(id) { const el = document.getElementById(id); if (!el) return; el.style.display = 'flex'; if (id === 'modalShift') renderShiftModal(); if (id === 'modalProfile') openProfileModal(); }
function closeModal(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
function backdropClose(ev, id) { if (ev.target.id === id) closeModal(id); }
function changeDay(delta) { selectedDate = addDaysYMD(selectedDate, delta); renderToday(); if (document.getElementById('view-volume')?.classList.contains('active') || document.getElementById('view-wellness')?.classList.contains('active')) { renderVolume(); if (document.getElementById('view-wellness')?.classList.contains('active') && typeof renderBiometricsDashboard === 'function') renderBiometricsDashboard(selectedDate); const label=document.getElementById('wellnessDateLabel'); if(label) label.textContent=`Benestar · ${formatDateCatalan(selectedDate)}`; } }
function goToday() { selectedDate = toYMD(new Date()); renderToday(); if (document.getElementById('view-volume')?.classList.contains('active') || document.getElementById('view-wellness')?.classList.contains('active')) { renderVolume(); if (document.getElementById('view-wellness')?.classList.contains('active') && typeof renderBiometricsDashboard === 'function') renderBiometricsDashboard(selectedDate); const label=document.getElementById('wellnessDateLabel'); if(label) label.textContent=`Benestar · ${formatDateCatalan(selectedDate)}`; } }

/* =========================================================
   BACKUP
   ========================================================= */
function downloadJsonBackup() { if (isNativeApp()) return shareBackup(); const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `flama-backup-${toYMD(new Date())}.json`; a.click(); URL.revokeObjectURL(url); }
function copyJsonBackup() { navigator.clipboard.writeText(JSON.stringify(appState)).then(() => showToast('JSON copiat')); }
function importJsonFile(ev) { const f = ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (e) => { try { appState = sanitizeState(JSON.parse(e.target.result)); saveState(); renderAll(); showToast('Backup importat'); } catch (err) { showToast('Error important'); } }; r.readAsText(f); }
function importJsonText() { const txt = document.getElementById('jsonPasteInput').value; try { appState = sanitizeState(JSON.parse(txt)); saveState(); renderAll(); showToast('Backup importat'); } catch (err) { showToast('JSON invàlid'); } }
function signInWithGoogle() { showToast('Firebase no configurat'); }

