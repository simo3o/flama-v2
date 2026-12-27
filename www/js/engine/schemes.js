/* =========================================================
   PR HELPERS
   ========================================================= */
function getPrVal(id, fallback) { const m = appState.movements.find(x => x.id === id); if (!m) return fallback; const v = Number(m.value); return Number.isFinite(v) && v > 0 ? v : fallback; }
function round25(kg) { return Math.round(kg / 2.5) * 2.5; }

/* =========================================================
   STRENGTH / OLY SCHEMES
   ========================================================= */
function getStrengthScheme(ctx) {
  const cyc = ctx.cycleProfile, ws = ctx.weekScheme;
  if (ws.phase === 'deload') return { reps: '4x4', pct: Math.round(65 * cyc.strFactor), rest: '120s', note: 'Descàrrega tècnica' };
  if (ws.phase === 'test') return { reps: 'Build to 1RM (15-20 min)', pct: 95, rest: '180-240s', note: 'Build to 1RM' };
  const weekMod = ctx.weekInCycle % 3;
  const schemes = {
    1: [{ reps: '5x4', pct: ws.pct-2, rest: '120s', note: 'Volum controlat' }, { reps: '4x4 · 1x3 · 1x2', pct: ws.pct, rest: '150s', note: 'Escala ascendent' }, { reps: '4x3', pct: ws.pct+2, rest: '150s', note: 'Força base' }],
    2: [{ reps: '5x5', pct: ws.pct-1, rest: '120s', note: 'Resistència muscular' }, { reps: '4x6', pct: ws.pct, rest: '90s', note: 'Control postural' }, { reps: '4x5', pct: ws.pct+1, rest: '120s', note: 'Força sota fatiga' }],
    3: [{ reps: '5x3', pct: ws.pct+1, rest: '150s', note: 'Llindar de força' }, { reps: '3x(1x2@75%,1x2@80%,1x2@85%)', pct: 80, rest: '150s', note: 'Onades de força' }, { reps: '4x4', pct: ws.pct, rest: '120s', note: 'Ritme constant' }],
    4: [{ reps: '5x2', pct: ws.pct+3, rest: '180s', note: 'Velocitat de barra' }, { reps: '6x2 + salts/medball', pct: ws.pct+1, rest: '150s', note: 'Potència explosiva' }, { reps: '4x3', pct: ws.pct+2, rest: '150s', note: 'Sortida ràpida' }],
    5: [{ reps: '5x2', pct: ws.pct+4, rest: '180s', note: 'Pic neural' }, { reps: '3x3', pct: ws.pct+3, rest: '150s', note: 'Manteniment de força' }, { reps: '2x4 · 2x2', pct: ws.pct+3, rest: '150s', note: 'Ajust fi' }]
  };
  const chosen = (schemes[ctx.cycleNum] || schemes[1])[weekMod];
  if (getRecoveryFactor(ctx) < 0.85) return { reps: '4x3', pct: Math.min(94, Math.round(chosen.pct * cyc.strFactor * 0.9)), rest: '180s', note: 'Volum reduït per recuperació' };
  return { reps: chosen.reps, pct: Math.min(94, Math.round(chosen.pct * cyc.strFactor)), rest: chosen.rest, note: chosen.note };
}
function getOlyScheme(ctx, track) {
  const cyc = ctx.cycleProfile, ws = ctx.weekScheme;
  if (ws.phase === 'deload') return { format: 'E75S 10 min · 8x2 @ 62-68%', note: 'Sense touch & go' };
  if (ws.phase === 'test') return { format: '15-20 min · Build to 1RM', note: 'Intents individuals' };
  if (getRecoveryFactor(ctx) < 0.85) return { format: 'EMOM 8 min · 3 reps @ 65-75%', note: 'Volum reduït per recuperació' };
  if (track === 'hybrid') return { format: 'EMOM 10 min · 3 reps @ 70-78%', note: 'Moviments senzills' };
  const weekMod = ctx.weekInCycle % 3;
  const schemes = {
    1: [{ format: 'Every 75s x 10 min · 1 rep @ 65-88%', note: 'Progressió de càrrega' }, { format: 'Every 90s x 12 min · 8x2 @ 75-80%', note: 'Sense touch & go' }, { format: 'Every 90s x 15 min · 10x(1+1) @ 75-85%', note: 'Complet + Hang' }],
    2: [{ format: 'EMOM 10 min · 2 reps @ 70-75%', note: 'Eficiència tècnica' }, { format: 'Every 90s x 12 min · 8x2 @ 72-78%', note: 'Ritme constant' }, { format: 'EMOM 12 min · 6x2 @ 75-80%', note: 'Consistència' }],
    3: [{ format: 'EMOM 12 min · 2 reps @ 78-83%', note: 'Qualitat sota fatiga' }, { format: 'Every 75s x 12 min · 9x(1+1) @ 78-84%', note: 'Complex fatiga' }, { format: 'EMOM 10 min · 5x2 @ 80-85%', note: 'Densitat alta' }],
    4: [{ format: 'Every 75s x 10 min · 8x1 @ 82-90%', note: 'Màxima acceleració' }, { format: '3x3 @72% · 3x2 @82% · 2x1 @90%', note: 'Piràmide potència' }, { format: 'EMOM 10 min · 3x1 @ 85-92%', note: 'Velocitat de barra' }],
    5: [{ format: 'Every 90s x 12 min · 8x1 @ 85-92%', note: 'Pic tècnic' }, { format: '6x2 @ 80-85%', note: 'Precisió neuromuscular' }, { format: 'EMOM 10 min · 2x1 @ 88-93%', note: 'Pic rendiment' }]
  };
  const chosen = (schemes[ctx.cycleNum] || schemes[1])[weekMod];
  return { format: `${chosen.format} (factor cicle x${cyc.olyFactor.toFixed(2)})`, note: chosen.note };
}

/* =========================================================
   ZONA 2
   ========================================================= */
function getZone2Block(seed, track, isPostHard, ctx, recoveryOnly = false) {
  const cyc = ctx ? ctx.cycleProfile : CYCLE_PROFILES[1];
  const ws = ctx ? ctx.weekScheme : WEEK_SCHEME[0];
  const recovery = recoveryOnly && ctx ? getRecoveryFactor(ctx) : 1;
  const mins = Math.max(20, Math.round((cyc.z2MinBase || 45) * ws.z2Factor * recovery));
  if (isPostHard) return { tag: 'Zona 2 · Recuperació (<4h son)', load: '25-30 min · Z1-Z2', title: 'Descàrrega Aeròbica + Mobilitat', desc: '• 25-30 min ergòmetre o caminada.\n• 10 min mobilitat articular.', volumeKg: 0 };
  const phase = cyc.z2Phase;
  const zoneLabel = recoveryOnly ? 'Z2 (65-72%)' : phase === 'threshold' ? 'Z2 Alta / Z3 (72-78%)' : phase === 'power' ? 'Z2 (68-74%)' : 'Z2 (65-72%)';
  const z2Options = recoveryOnly ? [
    { title: 'Z2 Monoestructural · Rem', load: `${mins} min · ${zoneLabel}`, desc: `• ${mins} min de rem suau a Z2 (65-72%).` },
    { title: 'Z2 Monoestructural · Carrera', load: `${mins} min · ${zoneLabel}`, desc: `• ${mins} min de carrera suau a Z2 (65-72%).` },
    { title: 'Z2 Monoestructural · BikeErg', load: `${mins} min · ${zoneLabel}`, desc: `• ${mins} min de BikeErg a intensitat Z2.` }
  ] : [
    { title: 'Z2 Mixta · Rem / SkiErg / BikeErg', load: `${mins} min · ${zoneLabel}`, desc: `• Canvia cada 10 min (${cyc.runPaceHint}).` },
    { title: 'Z2 Carrera Contínua + Core', load: `${mins}-${mins+5} min · ${zoneLabel}`, desc: `• ${mins-5}-${mins} min carrera suau (${cyc.runPaceHint}).\n• Cada 8 min: 30s Hollow + 30s Side Plank.` },
    { title: 'Z2 amb Carries Lleugers', load: `${mins} min · ${zoneLabel}`, desc: '• 500m Rem + 400m Carrera + 50m Farmer Carry + 30s Plank.' },
    { title: 'Z2 Monoestructural Long Steady', load: `${mins+5}-${mins+10} min · ${zoneLabel}`, desc: `• Sessió contínua a intensitat constant (${cyc.runPaceHint}).` }
  ];
  if (!recoveryOnly && (phase === 'aerobic' || phase === 'threshold')) z2Options.push({ title: 'Z2 + Intervals Z3/Z4', load: `${mins} min · Z2 + 4x3min Z4`, desc: `• ${mins-12} min Z2 + 4x 3min Z4 amb 90s rec.` });
  if (!recoveryOnly && phase === 'threshold') z2Options.push({ title: 'Intervals Llindar Z4', load: `6x2min Z4 + 1min Z2`, desc: '• 6x (2min Z4 / 1min Z2).' });
  const chosen = pickFrom(z2Options, seed);
  return { tag: track === 'hybrid' ? 'Motor Aeròbic · Z2' : 'Base Aeròbica · Z2', load: chosen.load, title: chosen.title, desc: chosen.desc, volumeKg: 0 };
}
function getRunTargetText(ctx, modeLabel) {
  const r5k = getPrVal('run_5k', 1200);
  const paceSec = r5k / 5;
  const pm = Math.floor(paceSec/60), ps = String(Math.round(paceSec%60)).padStart(2,'0');
  const f = ctx.cycleNum === 2 ? 1.12 : ctx.cycleNum === 3 ? 1.02 : ctx.cycleNum === 4 ? 0.96 : 1.0;
  const adj = paceSec * f;
  const am = Math.floor(adj/60), as = String(Math.round(adj%60)).padStart(2,'0');
  return `${modeLabel} (ref 5K ~${pm}:${ps}/km → objectiu ~${am}:${as}/km)`;
}

