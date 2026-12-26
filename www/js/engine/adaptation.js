/* Flama híbrid · Motor d'adaptació (Fase 4)
 * Motor determinista i conservador. No prescriu increments automàtics.
 * Les dades de FC es reporten com a context fins que hi haja una línia base individual.
 */
(function (global) {
  'use strict';
  // Compara el dia amb els 28 anteriors. Calen almenys 14 dies per a tindre línia base.
  function signal(daily, date, key) {
    const day = 86400000, end = Date.parse(date);
    const values = Object.entries(daily || {})
      .filter(([d, v]) => Date.parse(d) < end && Date.parse(d) >= end - 28 * day && v[key] > 0)
      .map(([, v]) => key === 'hrv' ? Math.log(v[key]) : v[key]);
    const today = daily?.[date]?.[key];
    if (!(today > 0)) return null;
    if (values.length < 14) return { today, days: values.length, ready: false };
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1));
    // VFC: roí si baixa més d'1 desviació. FC en repòs: roí si puja més d'1 desviació (mínim 3 bpm).
    const bad = key === 'hrv' ? Math.log(today) < mean - Math.max(sd, 0.05) : today > mean + Math.max(sd, 3);
    return { today, days: values.length, ready: true, base: key === 'hrv' ? Math.exp(mean) : mean, bad };
  }

  function evaluate(input) {
    const w = input.wellness || {};
    const components = [];
    const add = (value, weight) => { if (Number.isFinite(value)) components.push({ value, weight }); };
    if (Number.isFinite(Number(w.sleepHours))) add(Math.max(0, Math.min(100, (Number(w.sleepHours) - 4) / 5 * 100)), 0.30);
    if (Number.isFinite(Number(w.sleepQuality))) add((Number(w.sleepQuality) - 1) / 4 * 100, 0.20);
    if (Number.isFinite(Number(w.energy))) add((Number(w.energy) - 1) / 4 * 100, 0.20);
    if (Number.isFinite(Number(w.soreness))) add((5 - Number(w.soreness)) / 4 * 100, 0.15);
    if (Number.isFinite(Number(w.stress))) add((5 - Number(w.stress)) / 4 * 100, 0.15);
    // Recovery Score biomètric (VFC + FCR + Son des de Health Connect)
    let bioRecovery = null;
    if (global.FlameBiometricsEngine && input.daily) {
      const baselines = global.FlameBiometricsEngine.computeBaselines(input.daily, input.date);
      const dayData = global.FlameBiometricsEngine.getDayData(input.daily, input.date);
      const bio = global.FlameBiometricsEngine.computeRecoveryScore(dayData, baselines);
      if (bio.ready && bio.score !== null) {
        bioRecovery = bio.score;
        add(bio.score, 0.35);
      }
    }
    const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
    const readiness = totalWeight ? Math.round(components.reduce((sum, c) => sum + c.value * c.weight, 0) / totalWeight) : null;
    const acute = Number(input.acuteSrpe) || 0;
    const chronic = Number(input.chronicWeeklySrpe) || 0;
    const ratio = chronic > 0 ? acute / chronic : null;
    const usedTrimp = input.usedTrimp === true;
    const loadLabel = usedTrimp ? 'TRIMP' : 'sRPE';
    const hrv = signal(input.daily, input.date, 'hrv'), rhr = signal(input.daily, input.date, 'rhr');
    // Les hores de son soles no redueixen: cal una altra sensació, o VFC / FC en repòs fora del normal.
    const onlySleep = components.length === 1 && Number.isFinite(Number(w.sleepHours));
    const score = onlySleep && !hrv?.bad && !rhr?.bad ? null : readiness;
    let level = 'maintain', factor = 1, title = 'Mantenir planificació';
    const reasons = [];
    if (score !== null && score < 40) {
      level = 'major'; factor = 0.85; title = 'Reduir càrrega i prioritzar recuperació';
      reasons.push(`Readiness baix (${readiness}/100)`);
    } else if (ratio !== null && ratio > 1.5) {
      level = 'major'; factor = 0.90; title = 'Reduir càrrega per acumulació elevada';
      reasons.push(`Càrrega aguda/crònica elevada (${ratio.toFixed(2)} · ${loadLabel})`);
    } else if ((score !== null && score < 60) || (ratio !== null && ratio > 1.3)) {
      level = 'minor'; factor = 0.95; title = 'Reducció lleu de la intensitat';
      if (score !== null && score < 60) reasons.push(`Readiness moderat-baix (${readiness}/100)`);
      if (ratio !== null && ratio > 1.3) reasons.push(`Ratio de càrrega ${ratio.toFixed(2)} · ${loadLabel}`);
    } else if (score !== null) reasons.push(`Readiness ${readiness}/100`);
    if (hrv?.bad) reasons.push(`VFC baixa (${Math.round(hrv.today)} ms, habitual ${Math.round(hrv.base)})`);
    if (rhr?.bad) reasons.push(`FC en repòs alta (${Math.round(rhr.today)} bpm, habitual ${Math.round(rhr.base)})`);
    // Només ajusta quan coincideixen les dos senyals.
    if (hrv?.bad && rhr?.bad) {
      const major = readiness !== null && readiness < 60;
      const next = major ? 0.85 : 0.95;
      if (next < factor) { factor = next; level = major ? 'major' : 'minor'; title = 'Reduir càrrega: VFC i FC en repòs fora del normal'; }
    }
    if (bioRecovery !== null) reasons.push(`Recovery Score biomètric: ${bioRecovery}/100 (VFC + FCR + Son)`);
    if (usedTrimp) reasons.push('Càrrega calculada amb TRIMP (FC de la sessió + FC en repòs de Health Connect).');
    const hrSessions = Number(input.hrSessions) || 0;
    if (hrSessions) reasons.push(`FC disponible en ${hrSessions} sessió(ns); es mostra com a context, sense comparar-la amb una línia base encara no establerta.`);
    return { date: input.date, readiness, bioRecovery, acuteSrpe: acute, chronicWeeklySrpe: Math.round(chronic), ratio, level, factor, title, reasons, createdAt: Date.now(), hrSessions, usedTrimp };
  }
  global.FlameAdaptationEngine = Object.freeze({ evaluate, signal, version: 1 });
})(window);
