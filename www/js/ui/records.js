/* =========================================================
   RENDERING: PRs
   ========================================================= */
function computeMasterPercentile(mov) {
  const bw = appState.profile.weight || 83;
  const age = new Date().getFullYear() - (appState.profile.birthYear || 1982);
  const ageFactor = age >= 40 ? 1 + ((age - 35) * 0.008) : 1;
  const val = Number(mov.value) || 0;
  if (val <= 0) return 0;
  if (mov.lowerBetter && mov.stdRef) return Math.max(15, Math.min(99, Math.round((mov.stdRef / val) * 82 * Math.sqrt(ageFactor))));
  if (mov.unit === 'kg' && mov.stdRatio && bw > 0) return Math.max(15, Math.min(99, Math.round(((val / bw) * ageFactor / mov.stdRatio) * 85)));
  return 75;
}
function renderPRs() {
  const bw = appState.profile.weight || 83;
  const dl = getPrVal('deadlift', 200), sq = getPrVal('back_squat', 160), fsq = getPrVal('front_squat', 135), bp = getPrVal('bench_press', 125), cj = getPrVal('clean_jerk', 110), sn = getPrVal('snatch', 85);
  const ratios = [
    { lbl: 'Squat / Deadlift', val: `${Math.round((sq/dl)*100)}%`, ref: 'Òptim: 78-85%' },
    { lbl: 'Front / Back Squat', val: `${Math.round((fsq/sq)*100)}%`, ref: 'Òptim: 82-88%' },
    { lbl: 'Bench / Back Squat', val: `${Math.round((bp/sq)*100)}%`, ref: 'Òptim: 72-80%' },
    { lbl: 'Snatch / C&J', val: `${Math.round((sn/cj)*100)}%`, ref: 'Òptim: 78-82%' },
    { lbl: 'DL / Pes Corp.', val: `${(dl/bw).toFixed(2)}x`, ref: 'Objectiu: 2.50x' }
  ];
  const ratiosGrid = document.getElementById('structuralRatiosGrid');
  if (ratiosGrid) ratiosGrid.innerHTML = ratios.map(r => `<div class="ratio-box"><div class="ratio-lbl">${r.lbl}</div><div class="ratio-num">${r.val}</div><div class="ratio-ref">${r.ref}</div></div>`).join('');
  const listEl = document.getElementById('prListContainer');
  if (!listEl) return;
  const filtered = currentPrFilter === 'all' ? appState.movements : appState.movements.filter(m => m.category === currentPrFilter);
  listEl.innerHTML = filtered.map(m => {
    const pct = computeMasterPercentile(m);
    const safeVal = Number(m.value) || 0;
    const dispVal = m.unit === 'sec' ? formatSeconds(safeVal) : `${safeVal} ${m.unit}`;
    const bwMult = m.unit === 'kg' && safeVal > 0 ? ` · ${(safeVal/bw).toFixed(2)}x BW` : '';
    return `<div class="pr-item" onclick="openPrDetail('${m.id}')" style="cursor:pointer;"><div class="pr-top"><span class="pr-name">${m.name}</span><span class="pr-val">${dispVal}</span></div><div class="pr-meta">${m.category}${bwMult} · Percentil Màster: <strong>P${pct}</strong></div><div class="pct-bar-bg"><div class="pct-bar-fill" style="width:${pct}%;"></div></div></div>`;
  }).join('');
}
function setPrFilter(cat, btn) { currentPrFilter = cat; document.querySelectorAll('#prCategoryFilter .chip-btn').forEach(b => b.classList.remove('active')); if (btn) btn.classList.add('active'); renderPRs(); }
function openPrDetail(id) {
  const m = appState.movements.find(x => x.id === id);
  if (!m) return;
  activePrModalId = id;
  document.getElementById('prModalTitle').textContent = m.name;
  document.getElementById('prNewValueLabel').textContent = `Nou registre (${m.unit}):`;
  document.getElementById('prNewValue').value = m.value;
  document.getElementById('prNewDate').value = toYMD(new Date());
  const hist = (m.history || []).slice().sort((a,b) => String(a.date).localeCompare(String(b.date)));
  const chartEl = document.getElementById('prHistoryChart');
  if (hist.length >= 2) {
    const vals = hist.map(h => Number(h.value) || 0);
    const minV = Math.min(...vals) * 0.95, maxV = Math.max(...vals) * 1.03 || 1;
    const pts = hist.map((h, i) => {
      const x = 15 + (i / (hist.length - 1)) * 270;
      const norm = (Number(h.value) - minV) / (maxV - minV || 1);
      const y = 65 - (m.lowerBetter ? (1 - norm) : norm) * 50;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    chartEl.innerHTML = `<svg viewBox="0 0 300 80" style="width:100%; height:70px; background:var(--md-sys-color-surface-container); border-radius:10px;"><polyline fill="none" stroke="var(--md-sys-color-primary)" stroke-width="3" points="${pts}" /></svg>`;
  } else chartEl.innerHTML = '';
  document.getElementById('prHistoryList').innerHTML = hist.slice().reverse().map(h => `<div class="small-note" style="padding:3px 0; border-bottom:1px solid var(--md-sys-color-outline-variant);">${h.date} · <strong>${m.unit === 'sec' ? formatSeconds(h.value) : h.value + ' ' + m.unit}</strong></div>`).join('');
  openModal('modalPrDetail');
}
function savePrEntry() {
  if (!activePrModalId) return;
  const m = appState.movements.find(x => x.id === activePrModalId);
  if (!m) return;
  const val = Number(document.getElementById('prNewValue').value);
  const date = document.getElementById('prNewDate').value;
  if (!Number.isFinite(val) || val < 0 || !isValidYMD(date)) { showToast('Valor o data invàlids'); return; }
  m.value = val;
  if (!Array.isArray(m.history)) m.history = [];
  m.history.push({ date, value: val });
  m.history.sort((a,b) => a.date.localeCompare(b.date));
  saveState(); renderPRs(); closeModal('modalPrDetail'); showToast('Marca actualitzada');
}
function openAddMovementModal() { document.getElementById('newMovName').value = ''; document.getElementById('newMovVal').value = ''; openModal('modalAddMovement'); }
function createMovement() {
  const name = document.getElementById('newMovName').value.trim();
  if (!name) { showToast('Cal un nom'); return; }
  const cat = document.getElementById('newMovCat').value;
  const unit = document.getElementById('newMovUnit').value;
  const val = Number(document.getElementById('newMovVal').value) || 0;
  const id = 'mov_' + Date.now();
  appState.movements.push({ id, name, category: cat, unit, value: val, history: val > 0 ? [{ date: toYMD(new Date()), value: val }] : [] });
  saveState(); renderPRs(); closeModal('modalAddMovement'); showToast('Exercici creat');
}

/* =========================================================
   BENCHMARK
   ========================================================= */
function openBenchmarkModal(benchmarkId, benchmarkUnit) {
  const m = appState.movements.find(x => x.id === benchmarkId);
  if (!m) { showToast('Benchmark no trobat'); return; }
  activeBenchmarkId = benchmarkId;
  document.getElementById('benchmarkModalTitle').textContent = `Guardar: ${m.name}`;
  document.getElementById('benchmarkModalDesc').textContent = `Introdueix el resultat. Actualitzarà el PR.`;
  document.getElementById('benchmarkValue').value = '';
  document.getElementById('benchmarkUnitLabel').value = benchmarkUnit === 'sec' ? 'segons' : benchmarkUnit === 'reps' ? 'repeticions' : 'kg';
  document.getElementById('benchmarkDate').value = selectedDate;
  document.getElementById('benchmarkRangeWarn').style.display = 'none';
  openModal('modalBenchmark');
}
function validateBenchmarkInput() {
  const warnEl = document.getElementById('benchmarkRangeWarn');
  if (!warnEl || !activeBenchmarkId) return;
  const range = BENCHMARK_RANGES[activeBenchmarkId];
  if (!range) { warnEl.style.display = 'none'; return; }
  const val = Number(document.getElementById('benchmarkValue').value);
  if (!Number.isFinite(val) || val <= 0) { warnEl.style.display = 'none'; return; }
  if (val < range.min || val > range.max) {
    warnEl.textContent = `⚠️ Valor fora del rang típic (${range.min}-${range.max} ${range.unit}). Pots guardar-lo igualment.`;
    warnEl.style.display = 'block';
  } else warnEl.style.display = 'none';
}
function saveBenchmarkResult() {
  if (!activeBenchmarkId) return;
  const m = appState.movements.find(x => x.id === activeBenchmarkId);
  if (!m) return;
  const val = Number(document.getElementById('benchmarkValue').value);
  const date = document.getElementById('benchmarkDate').value;
  if (!Number.isFinite(val) || val <= 0 || !isValidYMD(date)) { showToast('Valor o data invàlids'); return; }
  m.value = val;
  if (!Array.isArray(m.history)) m.history = [];
  m.history.push({ date, value: val });
  m.history.sort((a,b) => a.date.localeCompare(b.date));
  saveState(); renderPRs(); closeModal('modalBenchmark'); showToast(`Resultat: ${m.name} → ${val}`);
}

