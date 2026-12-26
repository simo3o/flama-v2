/* =========================================================
   BIOMETRICS ENGINE
   Càlculs purs de Recovery Score, Strain i línies base.
   Zero dependències. Determinista.
   ========================================================= */
(function (global) {
  'use strict';

  const DAY_MS = 86400000;
  const BASELINE_DAYS = 30;
  const MIN_BASELINE_DAYS = 7;

  function getDailySeries(daily, date, key, days) {
    const end = Date.parse(date);
    const start = end - days * DAY_MS;
    const series = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(end - i * DAY_MS);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const entry = daily?.[ymd];
      const val = entry?.[key];
      series.push({ date: ymd, value: (Number.isFinite(val) && val > 0) ? val : null });
    }
    return series;
  }

  function calcStats(values) {
    const valid = values.filter(v => v !== null && Number.isFinite(v));
    if (!valid.length) return { mean: null, sd: null, count: 0, min: null, max: null };
    const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
    const variance = valid.length > 1
      ? valid.reduce((a, b) => a + (b - mean) ** 2, 0) / (valid.length - 1)
      : 0;
    return {
      mean,
      sd: Math.sqrt(variance),
      count: valid.length,
      min: Math.min(...valid),
      max: Math.max(...valid)
    };
  }

  function computeBaselines(daily, date) {
    const hrvSeries = getDailySeries(daily, date, 'hrv', BASELINE_DAYS);
    const rhrSeries = getDailySeries(daily, date, 'rhr', BASELINE_DAYS);
    const sleepSeries = getDailySeries(daily, date, 'sleep', BASELINE_DAYS);
    const hrvVals = hrvSeries.filter(d => d.date < date).map(d => d.value);
    const rhrVals = rhrSeries.filter(d => d.date < date).map(d => d.value);
    const sleepVals = sleepSeries.filter(d => d.date < date).map(d => d.value);
    return {
      hrv: calcStats(hrvVals),
      rhr: calcStats(rhrVals),
      sleep: calcStats(sleepVals),
      hrvReady: hrvVals.filter(v => v !== null).length >= MIN_BASELINE_DAYS,
      rhrReady: rhrVals.filter(v => v !== null).length >= MIN_BASELINE_DAYS,
      sleepReady: sleepVals.filter(v => v !== null).length >= MIN_BASELINE_DAYS
    };
  }

  function normalizedScore(value, baseline, lowerIsBetter) {
    if (value === null || baseline.mean === null || !baseline.sd) return null;
    const z = (value - baseline.mean) / Math.max(baseline.sd, baseline.mean * 0.05);
    const clamped = Math.max(-3, Math.min(3, z));
    const score = lowerIsBetter
      ? 50 - clamped * 16.67
      : 50 + clamped * 16.67;
    return Math.max(0, Math.min(100, Math.round(score)));
  }

  function computeRecoveryScore(dayData, baselines) {
    const components = [];
    if (dayData.hrv > 0 && baselines.hrvReady) {
      const s = normalizedScore(dayData.hrv, baselines.hrv, false);
      if (s !== null) components.push({ value: s, weight: 0.40, key: 'hrv' });
    }
    if (dayData.rhr > 0 && baselines.rhrReady) {
      const s = normalizedScore(dayData.rhr, baselines.rhr, true);
      if (s !== null) components.push({ value: s, weight: 0.35, key: 'rhr' });
    }
    if (dayData.sleep > 0) {
      const sleepScore = Math.max(0, Math.min(100, ((dayData.sleep - 4) / 5) * 100));
      components.push({ value: Math.round(sleepScore), weight: 0.25, key: 'sleep' });
    }
    if (!components.length) return { score: null, components: [], ready: false };
    const totalWeight = components.reduce((a, c) => a + c.weight, 0);
    const score = Math.round(components.reduce((a, c) => a + c.value * c.weight, 0) / totalWeight);
    return { score, components, ready: true };
  }

  function computeStrain(srpe, baselineSrpe) {
    if (!Number.isFinite(srpe) || srpe <= 0) return { strain: 0, normalized: 0 };
    const ref = baselineSrpe && baselineSrpe > 0 ? baselineSrpe : 500;
    const strain = Math.min(21, Math.round((srpe / ref) * 21 * 10) / 10);
    return { strain, normalized: Math.round((strain / 21) * 100) };
  }

  function computeSleepScore(sleepHours, needHours) {
    const need = needHours || 8;
    if (!Number.isFinite(sleepHours) || sleepHours <= 0) return null;
    const ratio = sleepHours / need;
    return Math.max(0, Math.min(100, Math.round(ratio * 100)));
  }

  // TRIMP de Banister modificat (Morton). FC máxima estimada per edat (Tanaka).
  // Retorna null si falten dades essencials (durada, FC mitja, FC repòs).
  function computeTrimp(durationMin, hrAverage, rhr, age) {
    if (!Number.isFinite(durationMin) || durationMin <= 0) return null;
    if (!Number.isFinite(hrAverage) || hrAverage <= 0) return null;
    if (!Number.isFinite(rhr) || rhr <= 0) return null;
    if (!Number.isFinite(age) || age <= 0 || age > 100) return null;
    const maxHr = 208 - 0.7 * age; // Fórmula de Tanaka
    if (maxHr <= rhr || hrAverage >= maxHr) return null;
    const dHR = (hrAverage - rhr) / (maxHr - rhr);
    if (dHR <= 0 || dHR >= 1) return null;
    const trimp = durationMin * dHR * 0.64 * Math.exp(1.92 * dHR);
    return Math.round(trimp * 10) / 10;
  }

  function getDayData(daily, date) {
    const entry = daily?.[date] || {};
    return {
      date,
      hrv: Number(entry.hrv) || null,
      rhr: Number(entry.rhr) || null,
      sleep: Number(entry.sleep) || null
    };
  }

  function getWindowData(daily, date, days) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.parse(date) - i * DAY_MS);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push(getDayData(daily, ymd));
    }
    return out;
  }

  function getSrpeForDate(sessions, date) {
    return Object.values(sessions || {})
      .filter(s => s.date === date)
      .reduce((sum, s) => sum + (Number(s.srpe) || 0), 0);
  }

  function computeDailyStrain(daily, sessions, date, baselines) {
    const srpe = getSrpeForDate(sessions, date);
    const chronic = Array.from({ length: 21 }, (_, i) =>
      getSrpeForDate(sessions, addDaysYMD(date, -(i + 1)))
    );
    const chronicAvg = chronic.reduce((a, b) => a + b, 0) / 21;
    const ref = chronicAvg > 0 ? chronicAvg * 1.5 : 500;
    return computeStrain(srpe, ref);
  }

  global.FlameBiometricsEngine = Object.freeze({
    version: 1,
    computeBaselines,
    computeRecoveryScore,
    computeStrain,
    computeSleepScore,
    computeTrimp,
    getDayData,
    getWindowData,
    getSrpeForDate,
    computeDailyStrain,
    calcStats,
    normalizedScore
  });
})(window);
