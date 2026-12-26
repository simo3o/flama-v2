/* =========================================================
   BIOMETRICS DASHBOARD — Render SVG natiu, zero dependencies
   ========================================================= */

const BIO_RING_CIRCUMFERENCE = 2 * Math.PI * 42;
let bioCurrentDays = 14;

function bioSetRing(ringId, pct, color) {
  const ring = document.getElementById(ringId);
  if (!ring) return;
  const offset = BIO_RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, pct)) / 100);
  ring.setAttribute('stroke-dashoffset', String(offset));
  ring.setAttribute('stroke', color);
}

function bioRecoveryColor(score) {
  if (score === null) return 'var(--md-sys-color-outline)';
  if (score >= 67) return 'var(--md-sys-color-success)';
  if (score >= 34) return 'var(--md-sys-color-warning)';
  return 'var(--md-sys-color-error)';
}

function bioStatusRecovery(score) {
  if (score === null) return 'Sense dades suficients';
  if (score >= 67) return 'Òptim per a càrrega alta';
  if (score >= 34) return 'Càrrega moderada / tècnica';
  return 'Prioritzar recuperació activa';
}

function bioStatusStrain(strain) {
  if (strain >= 17) return 'Sobrecàrrega / Màxim';
  if (strain >= 12) return 'Estímul productiu';
  if (strain > 0) return 'Manteniment / Lleuger';
  return 'Sense entrenament';
}

function bioStatusSleep(pct) {
  if (pct === null) return 'Sense dada de son';
  if (pct >= 85) return 'Consolidació adequada';
  if (pct >= 70) return 'Deute parcial';
  return 'Privació significativa';
}

function bioFormatHours(h) {
  if (h === null || h === undefined) return '--';
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

function bioRenderLineChart(containerId, data, options) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const W = 300, H = 120, PAD = 24;
  const values = data.map(d => d.value).filter(v => v !== null);
  if (!values.length) {
    container.innerHTML = '<div class="small-note" style="text-align:center;padding:24px;">Sense dades per mostrar</div>';
    return;
  }
  const min = options.min !== undefined ? options.min : Math.min(...values);
  const max = options.max !== undefined ? options.max : Math.max(...values);
  const range = max - min || 1;
  const n = data.length;
  const stepX = n > 1 ? (W - PAD * 2) / (n - 1) : 0;

  const points = data.map((d, i) => {
    if (d.value === null) return null;
    const x = PAD + i * stepX;
    const y = H - PAD - ((d.value - min) / range) * (H - PAD * 2);
    return { x, y, value: d.value, date: d.date };
  });

  const validPoints = points.filter(p => p !== null);
  const pathD = validPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const bandTop = options.band
    ? validPoints.map(p => `${p.x.toFixed(1)},${(H - PAD - ((options.band.max - min) / range) * (H - PAD * 2)).toFixed(1)}`).join(' ')
    : '';
  const bandBottom = options.band
    ? validPoints.slice().reverse().map(p => `${p.x.toFixed(1)},${(H - PAD - ((options.band.min - min) / range) * (H - PAD * 2)).toFixed(1)}`).join(' ')
    : '';

  const baselineY = options.baseline !== null && options.baseline !== undefined
    ? H - PAD - ((options.baseline - min) / range) * (H - PAD * 2)
    : null;

  const dots = validPoints.map(p =>
    `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${options.color}" />`
  ).join('');

  const bandPath = options.band && bandTop && bandBottom
    ? `<polygon points="${bandTop} ${bandBottom}" fill="${options.color}" opacity="0.12" />`
    : '';

  const baselineLine = baselineY !== null
    ? `<line x1="${PAD}" y1="${baselineY.toFixed(1)}" x2="${W - PAD}" y2="${baselineY.toFixed(1)}" stroke="${options.color}" stroke-width="1" stroke-dasharray="4,4" opacity="0.5" />`
    : '';

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="xMidYMid meet" style="display:block;">
      ${bandPath}
      ${baselineLine}
      <path d="${pathD}" fill="none" stroke="${options.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      ${dots}
    </svg>
    <div style="display:flex;justify-content:space-between;font-size:.65rem;color:var(--md-sys-color-on-surface-variant);margin-top:4px;">
      <span>${data[0]?.date || ''}</span>
      <span>${data[n - 1]?.date || ''}</span>
    </div>`;
}

function renderBiometricsDashboard(date) {
  const container = document.getElementById('biometricsDashboard');
  if (!container) return;
  const daily = appState.readiness.daily || {};
  const sessions = appState.trainingLoad.sessions || {};
  const engine = window.FlameBiometricsEngine;
  if (!engine) return;

  const baselines = engine.computeBaselines(daily, date);
  const today = engine.getDayData(daily, date);
  const recovery = engine.computeRecoveryScore(today, baselines);
  const sleepPct = engine.computeSleepScore(today.sleep, 8);
  const strainInfo = engine.computeDailyStrain(daily, sessions, date, baselines);

  const windowData = engine.getWindowData(daily, date, bioCurrentDays);

  bioSetRing('bioRingRecovery', recovery.score, bioRecoveryColor(recovery.score));
  const valRecovery = document.getElementById('bioValRecovery');
  if (valRecovery) valRecovery.textContent = recovery.score !== null ? `${recovery.score}%` : '--';
  const statusRecovery = document.getElementById('bioStatusRecovery');
  if (statusRecovery) statusRecovery.textContent = bioStatusRecovery(recovery.score);
  const subHrv = document.getElementById('bioSubHrv');
  if (subHrv) subHrv.textContent = today.hrv ? `${Math.round(today.hrv)} ms` : 'BUIT';
  const subRhr = document.getElementById('bioSubRhr');
  if (subRhr) subRhr.textContent = today.rhr ? `${Math.round(today.rhr)} bpm` : '--';

  bioSetRing('bioRingStrain', strainInfo.normalized, 'var(--md-sys-color-primary)');
  const valStrain = document.getElementById('bioValStrain');
  if (valStrain) valStrain.textContent = strainInfo.strain.toFixed(1);
  const statusStrain = document.getElementById('bioStatusStrain');
  if (statusStrain) statusStrain.textContent = bioStatusStrain(strainInfo.strain);
  const subSrpe = document.getElementById('bioSubSrpe');
  if (subSrpe) subSrpe.textContent = engine.getSrpeForDate(sessions, date) || '0';

  bioSetRing('bioRingSleep', sleepPct, 'var(--md-sys-color-tertiary)');
  const valSleep = document.getElementById('bioValSleep');
  if (valSleep) valSleep.textContent = sleepPct !== null ? `${sleepPct}%` : '--';
  const statusSleep = document.getElementById('bioStatusSleep');
  if (statusSleep) statusSleep.textContent = bioStatusSleep(sleepPct);
  const subSleepDur = document.getElementById('bioSubSleepDur');
  if (subSleepDur) subSleepDur.textContent = bioFormatHours(today.sleep);

  const hrvChartData = windowData.map(d => ({ date: d.date, value: d.hrv }));
  const hrvBand = baselines.hrvReady && baselines.hrv.sd !== null
    ? { min: baselines.hrv.mean - baselines.hrv.sd, max: baselines.hrv.mean + baselines.hrv.sd }
    : null;
  bioRenderLineChart('bioHrvChart', hrvChartData, {
    color: 'var(--md-sys-color-success)',
    band: hrvBand,
    baseline: baselines.hrvReady ? baselines.hrv.mean : null
  });

  const rhrChartData = windowData.map(d => ({ date: d.date, value: d.rhr }));
  bioRenderLineChart('bioRhrChart', rhrChartData, {
    color: 'var(--md-sys-color-warning)',
    baseline: baselines.rhrReady ? baselines.rhr.mean : null
  });

  const hrvAvgLabel = document.getElementById('bioHrvAvg');
  if (hrvAvgLabel) {
    const vals = hrvChartData.map(d => d.value).filter(v => v !== null);
    hrvAvgLabel.textContent = vals.length
      ? `Mitj: ${Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)} ms`
      : 'Mitj: --';
  }
  const hrvBaseLabel = document.getElementById('bioHrvBase');
  if (hrvBaseLabel) {
    hrvBaseLabel.textContent = baselines.hrvReady && baselines.hrv.sd !== null
      ? `${Math.round(baselines.hrv.mean - baselines.hrv.sd)}–${Math.round(baselines.hrv.mean + baselines.hrv.sd)} ms`
      : 'Calibrant...';
  }
  const rhrBaseLabel = document.getElementById('bioRhrBase');
  if (rhrBaseLabel) {
    rhrBaseLabel.textContent = baselines.rhrReady
      ? `${Math.round(baselines.rhr.mean)} bpm`
      : 'Calibrant...';
  }

  const coverage = document.getElementById('bioCoverage');
  if (coverage) {
    const withData = windowData.filter(d => d.hrv || d.rhr || d.sleep).length;
    const pct = Math.round((withData / windowData.length) * 100);
    coverage.textContent = `${pct}%`;
  }
}

function bioSetRange(days) {
  bioCurrentDays = days;
  document.querySelectorAll('.bio-range-btn').forEach(btn => {
    const active = parseInt(btn.dataset.days, 10) === days;
    btn.classList.toggle('active', active);
  });
  renderBiometricsDashboard(selectedDate);
}

function initBiometricsDashboard() {
  document.querySelectorAll('.bio-range-btn').forEach(btn => {
    btn.addEventListener('click', () => bioSetRange(parseInt(btn.dataset.days, 10)));
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBiometricsDashboard);
} else {
  initBiometricsDashboard();
}
