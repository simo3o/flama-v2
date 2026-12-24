/* Flama híbrid · Motor d'adaptació (Fase 4)
 * Motor determinista i conservador. No prescriu increments automàtics.
 * Les dades de FC es reporten com a context fins que hi haja una línia base individual.
 */
(function (global) {
  'use strict';
  function evaluate(input) {
    const w = input.wellness || {};
    const components = [];
    const add = (value, weight) => { if (Number.isFinite(value)) components.push({ value, weight }); };
    if (Number.isFinite(Number(w.sleepHours))) add(Math.max(0, Math.min(100, (Number(w.sleepHours) - 4) / 5 * 100)), 0.30);
    if (Number.isFinite(Number(w.sleepQuality))) add((Number(w.sleepQuality) - 1) / 4 * 100, 0.20);
    if (Number.isFinite(Number(w.energy))) add((Number(w.energy) - 1) / 4 * 100, 0.20);
    if (Number.isFinite(Number(w.soreness))) add((5 - Number(w.soreness)) / 4 * 100, 0.15);
    if (Number.isFinite(Number(w.stress))) add((5 - Number(w.stress)) / 4 * 100, 0.15);
    const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
    const readiness = totalWeight ? Math.round(components.reduce((sum, c) => sum + c.value * c.weight, 0) / totalWeight) : null;
    const acute = Number(input.acuteSrpe) || 0;
    const chronic = Number(input.chronicWeeklySrpe) || 0;
    const ratio = chronic > 0 ? acute / chronic : null;
    let level = 'maintain', factor = 1, title = 'Mantenir planificació';
    const reasons = [];
    if (readiness !== null && readiness < 40) {
      level = 'major'; factor = 0.85; title = 'Reduir càrrega i prioritzar recuperació';
      reasons.push(`Readiness baix (${readiness}/100)`);
    } else if (ratio !== null && ratio > 1.5) {
      level = 'major'; factor = 0.90; title = 'Reduir càrrega per acumulació elevada';
      reasons.push(`Càrrega aguda/crònica elevada (${ratio.toFixed(2)})`);
    } else if ((readiness !== null && readiness < 60) || (ratio !== null && ratio > 1.3)) {
      level = 'minor'; factor = 0.95; title = 'Reducció lleu de la intensitat';
      if (readiness !== null && readiness < 60) reasons.push(`Readiness moderat-baix (${readiness}/100)`);
      if (ratio !== null && ratio > 1.3) reasons.push(`Ratio de càrrega ${ratio.toFixed(2)}`);
    } else if (readiness !== null) reasons.push(`Readiness ${readiness}/100`);
    const hrSessions = Number(input.hrSessions) || 0;
    if (hrSessions) reasons.push(`FC disponible en ${hrSessions} sessió(ns); es mostra com a context, sense comparar-la amb una línia base encara no establerta.`);
    return { date: input.date, readiness, acuteSrpe: acute, chronicWeeklySrpe: Math.round(chronic), ratio, level, factor, title, reasons, createdAt: Date.now(), hrSessions };
  }
  global.FlameAdaptationEngine = Object.freeze({ evaluate, version: 1 });
})(window);
