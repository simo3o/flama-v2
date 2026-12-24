/* =========================================================
   RENDERING: CALENDAR
   ========================================================= */
function renderCalendar() {
  const titleEl = document.getElementById('calMonthTitle');
  const gridEl = document.getElementById('calDaysGrid');
  const macroPill = document.getElementById('calMacroPill');
  if (!titleEl || !gridEl) return;
  const firstDay = new Date(calViewYear, calViewMonth, 1);
  titleEl.textContent = firstDay.toLocaleDateString('ca-ES', { month: 'long', year: 'numeric' });
  const midYmd = toYMD(new Date(calViewYear, calViewMonth, 15));
  const ctx = getProgramContext(midYmd);
  if (macroPill) macroPill.textContent = `✦ ${ctx.cycleName} · ${ctx.phaseLabel} ⓘ`;
  const startDow = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
  const todayYmd = toYMD(new Date());
  let html = '';
  for (let i = 0; i < startDow; i++) html += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const shift = getShiftInfo(ymd);
    const log = appState.logs[ymd];
    const pause = getActivePauseForDate(ymd);
    const track = appState.dayTracks[ymd] || appState.globalTrack;
    const ctxD = getProgramContext(ymd);
    let cls = 'cal-cell';
    if (ymd === todayYmd) cls += ' today';
    if (ymd === selectedDate) cls += ' selected';
    if (appState.shiftOverrides[ymd]) cls += ' has-override';
    if (pause) cls += ' is-paused';
    else if (ctxD.isTestWeek) cls += ' is-test';
    else if (shift.type === 'guard') cls += ' is-guard';
    else if (shift.type === 'post') cls += ' is-post';
    else if (shift.type === 'off') cls += ' is-off';
    let dots = '';
    if (pause) dots += `<span class="dot dot-pause"></span>`;
    else if (ctxD.isTestWeek) dots += `<span class="dot dot-test"></span>`;
    else if (shift.type === 'guard') dots += `<span class="dot dot-guard"></span>`;
    else if (shift.type === 'post') dots += `<span class="dot dot-post"></span>`;
    if (log && log.completed) dots += `<span class="dot dot-done"></span>`;
    if (track === 'hybrid') dots += `<span class="dot dot-hy"></span>`;
    if (appState.shiftOverrides[ymd]) dots += `<span class="dot dot-override"></span>`;
    html += `<div class="${cls}" onclick="selectCalDay('${ymd}')"><span class="cal-num">${d}</span><div class="cal-dots">${dots}</div></div>`;
  }
  gridEl.innerHTML = html;
}
function selectCalDay(ymd) { selectedDate = ymd; renderToday(); switchTab('today'); }
function changeCalMonth(delta) { calViewMonth += delta; if (calViewMonth < 0) { calViewMonth = 11; calViewYear--; } if (calViewMonth > 11) { calViewMonth = 0; calViewYear++; } renderCalendar(); }

