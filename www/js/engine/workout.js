/* =========================================================
   WORKOUT BUILDER
   ========================================================= */
function cacheBlocks(key, blocks) {
  if (_blocksCache.size >= BLOCKS_CACHE_LIMIT) {
    const oldestKeys = [..._blocksCache.keys()].slice(0, 50);
    oldestKeys.forEach(k => _blocksCache.delete(k));
  }
  // La prehabilitació es fa abans d'entrenar: va sempre la primera.
  blocks.sort((a, b) => (b.blockClass === 'block-prehab') - (a.blockClass === 'block-prehab'));
  _blocksCache.set(key, blocks);
}
function accessoryKey(name) {
  return String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(pesat|lleuger|explosiu|stationary)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
function formatAccessoryLines(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = accessoryKey(item.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(item => `• ${item.name}: ${item.prescription}${item.load ? ` (${item.load})` : ''}`).join('\n');
}
function buildWorkoutBlocks(ymd, track, shift, ctx) {
  const cacheKey = `${ymd}|${track}`;
  if (_blocksCache.has(cacheKey)) return _blocksCache.get(cacheKey);
  const cyc = ctx.cycleProfile;
  let result;

  if (shift.type === 'guard') {
    result = [
      { tag: 'Torn Operatiu 24h', load: 'Guàrdia', title: `Guàrdia (${shift.blockInPair === 0 ? 'Bloc A' : 'Bloc B'})`, desc: 'Prioritat operativa.\n• 10 min mobilitat si es pot.\n• Programa intacte per als dies lliures.', volumeKg: 0 },
      getPrehabBlock(ctx, hashSeed(ctx.weekIndex, shift.guardBlockIndex, 999))
    ];
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (shift.type === 'off') {
    result = [
      { tag: 'Descans Manual', load: 'Reïxat', title: 'Dia de descans manual', desc: 'Has marcat aquest dia com a descans. El programa reprèn al següent dia hàbil.', volumeKg: 0 },
      getPrehabBlock(ctx, hashSeed(ctx.weekIndex, shift.guardBlockIndex, 888))
    ];
    cacheBlocks(cacheKey, result);
    return result;
  }

  const adjToday = appState.adjustments[ymd];
  if (adjToday && adjToday.strategy === 'skip') {
    result = [{ tag: 'Dia Omes', load: 'Reajustat', title: 'Dia sense entrenament', desc: 'Descans extraordinari.', volumeKg: 0 }];
    cacheBlocks(cacheKey, result);
    return result;
  }
  if (adjToday && adjToday.strategy === 'cascade' && !adjToday.resolved) {
    result = [{ tag: 'Sessió Desplaçada', load: 'Reajustat', title: 'Entrenament mogut al següent dia hàbil', desc: 'L\'estímul exacte es recupera al següent dia hàbil.', volumeKg: 0 }];
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (shift.type === 'post') {
    const fatigue = appState.fatigue[ymd] || 'normal';
    const isHard = fatigue === 'hard';
    const z2 = getZone2Block(hashSeed(ctx.weekIndex, shift.blockInPair, 99), track, isHard, ctx);
    if (isHard) { result = [z2, getPrehabBlock(ctx, hashSeed(ctx.weekIndex, 1))]; cacheBlocks(cacheKey, result); return result; }
    const postSupport = shift.blockInPair === 0
      ? { tag: 'Post-Guàrdia · Suport Gimnàstic', load: '3-4 Rondes NFT', title: 'Control Escapular', desc: '• 3-4 rondes (descans 60-90s):\n  - 5-8 Strict Pull-Ups\n  - 20s Ring Support + 20s HS Hold\n  - 10 Cossack Squats lents', volumeKg: 0 }
      : { tag: 'Post-Guàrdia · Mobilitat i Carries', load: '3 Rondes NFT', title: 'Descompressió Unilateral', desc: '• 3 rondes:\n  - 2 TGU per costat (16 kg)\n  - 40m Suitcase Carry\n  - 45s Hollow Hold', volumeKg: 0 };
    result = [z2, postSupport, getPrehabBlock(ctx, hashSeed(ctx.weekIndex, shift.blockInPair))];
    cacheBlocks(cacheKey, result);
    return result;
  }

  const slotInSix = ctx.slotInSix;
  const ws = ctx.weekScheme;
  const effPct = Math.min(95, Math.round(ctx.intensityPct * cyc.strFactor));
  const snKg = round25(getPrVal('snatch', 85) * (effPct/100) * cyc.olyFactor);
  const cjKg = round25(getPrVal('clean_jerk', 110) * (effPct/100) * cyc.olyFactor);
  const pcKg = round25(getPrVal('power_clean', 105) * (effPct/100) * cyc.olyFactor);
  const sqKg = round25(getPrVal('back_squat', 160) * (effPct/100));
  const fsqKg = round25(getPrVal('front_squat', 135) * (effPct/100));
  const dlKg = round25(getPrVal('deadlift', 200) * (effPct/100));
  const bpKg = round25(getPrVal('bench_press', 125) * ((effPct-2)/100));
  const spKg = round25(getPrVal('shoulder_press', 82) * ((effPct-2)/100));
  const wpuKg = round25(getPrVal('weighted_pullup', 64) * (effPct/100));
  const rowKg = round25(getPrVal('barbell_row', 110) * (effPct/100));
  const lightBarKg = round25(pcKg * 0.52), medBarKg = round25(pcKg * 0.72);
  const dlMetconKg = round25(dlKg * 0.50), dbSingleKg = round25(spKg * 0.27), dbPairKg = round25(spKg * 0.25);
  const strScheme = getStrengthScheme(ctx);
  const olyScheme = getOlyScheme(ctx, track);
  const baseSeed = hashSeed(ctx.weekIndex, slotInSix, ctx.cycleNum, ctx.macroPass);

  if (ctx.isTestWeek && slotInSix !== null) {
    const testBlocks = buildTestBlocks(ctx, slotInSix);
    if (testBlocks) { result = [...testBlocks, getPrehabBlock(ctx, baseSeed)]; cacheBlocks(cacheKey, result); return result; }
  }

  if (slotInSix === 1) {
    const pullReps = ws.phase === 'deload' ? '4x4' : ws.phase === 'test' ? 'Build to 1RM (15 min)' : strScheme.reps;
    const accChoice = pickFrom(cyc.accessoryPool, baseSeed);
    const pullIsRow = accessoryKey(cyc.primaryPull) === accessoryKey('Barbell Row');
    const pullRefKg = pullIsRow ? rowKg : wpuKg;
    const pullVolume = strengthVolume(pullReps, pullRefKg) + (pullIsRow ? 0 : strengthVolume(pullReps, rowKg));
    const pullTitle = pullIsRow ? 'Barbell Row' : `${cyc.primaryPull} + Barbell Row`;
    const pullLoad = pullIsRow ? `Row ~${rowKg} kg` : `WPU ~${wpuKg} kg · Row ~${rowKg} kg`;
    const pullLines = [`• ${cyc.primaryPull}: ${pullReps} (~${pullRefKg} kg).`];
    if (!pullIsRow) pullLines.push(`• Barbell Row: ${pullReps} (~${rowKg} kg).`);
    pullLines.push(`• Descans: ${strScheme.rest}.`, `• Nota: ${strScheme.note}.`);
    const accessoryDesc = formatAccessoryLines([
      { name: accChoice, prescription: '3x10-12 reps' },
      { name: 'Face Pulls', prescription: '12 reps' },
      { name: 'Renegade Rows', prescription: '10 reps/costat', load: `2x${dbSingleKg} kg` },
      { name: 'Pallof Press', prescription: '30 s/costat' },
      { name: 'Weighted Sit-Ups', prescription: '12 reps' }
    ]);
    const pullBlocks = [
      { tag: `Bloc A · Força Tracció (${strScheme.pct}%)`, load: pullLoad, title: pullTitle, desc: pullLines.join('\n'), volumeKg: pullVolume },
      { tag: 'Accessoris de Tracció', load: '3 Rondes NFT', title: `Accessori: ${accChoice}`, desc: accessoryDesc, volumeKg: 3 * 10 * dbSingleKg }
    ];
    const metconType = pickMetconType(ctx, baseSeed);
    const tpl = getMetconForType(metconType, baseSeed, ctx, { lightBarKg, medBarKg, dlMetconKg, dbSingleKg, dbPairKg, pcKg, runTarget: getRunTargetText(ctx, 'Carrera') });
    const scaled = scaleMetcon(ctx, tpl);
    const metconVol = metconVolume(metconType, scaled.duration);
    const metconBlockCF = { tag: `Metcon · ${metconType}`, load: `${scaled.duration} min · desc ${scaled.restSec}s`, title: tpl.title, desc: tpl.body(scaled.duration, scaled.loadFactor), benchmarkId: tpl.benchmarkId, benchmarkUnit: tpl.benchmarkUnit, blockClass: tpl.benchmarkId ? 'block-benchmark' : undefined, volumeKg: metconVol };
    const metconBlockHY = { tag: 'Metcon Híbrid · Potència', load: `${scaled.duration} min · desc ${scaled.restSec}s`, title: 'Intervals Híbrids', desc: `4x AMRAP ${Math.max(3, Math.round(scaled.duration/3))} min:\n• 250m SkiErg fort\n• 12 Box Jump Overs\n• 10 DB Thrusters (2x${dbPairKg} kg)`, volumeKg: metconVol };
    result = [pullBlocks[0], pullBlocks[1], track === 'hybrid' ? metconBlockHY : metconBlockCF, getPrehabBlock(ctx, baseSeed)];
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (slotInSix === 2) {
    const squatName = track === 'hybrid' ? `${cyc.primarySquat} o Goblet/DB Squat` : cyc.primarySquat;
    const squatRef = cyc.primarySquat === 'Front Squat' ? fsqKg : sqKg;
    const pressName = cyc.primaryPush === 'Push Press' ? 'Push Press' : cyc.primaryPush === 'Push Jerk' ? 'Push Jerk' : (ctx.cycleNum >= 2 && ctx.weekInCycle % 2 === 1) ? 'Push Press' : 'Shoulder Press';
    const pressRef = pressName === 'Push Press' ? round25(spKg*1.15) : pressName === 'Push Jerk' ? round25(spKg*1.20) : spKg;
    const accChoice = pickFrom(cyc.accessoryPool, baseSeed + 1);
    const mainVol = strengthVolume(strScheme.reps, squatRef) + strengthVolume(strScheme.reps, pressRef);
    const accessoryLoad = /DB Bench Press/i.test(accChoice) ? `${dbSingleKg} kg` : /\bRDL\b/i.test(accChoice) ? `~${round25(dlKg*0.55)} kg` : undefined;
    const accessoryDesc = formatAccessoryLines([
      { name: accChoice, prescription: '3x10-12 reps', load: accessoryLoad },
      { name: 'RDL', prescription: '8 reps', load: `~${round25(dlKg*0.55)} kg` },
      { name: 'DB Bench Press', prescription: '10 reps', load: `${dbSingleKg} kg` },
      { name: 'Alternating Lunges', prescription: '16 reps' }
    ]);
    const blocks = [
      { tag: `Bloc A · Força Estructural (${strScheme.pct}%)`, load: `${strScheme.reps}`, title: `${squatName} (~${squatRef} kg) + ${pressName} (~${pressRef} kg)`, desc: `• ${squatName}: ${strScheme.reps} (~${squatRef} kg).\n• ${pressName}: ${strScheme.reps} (~${pressRef} kg).\n• Descans: ${strScheme.rest}.\n• Nota: ${strScheme.note}.`, volumeKg: mainVol },
      { tag: 'Strength Set · Cadena Posterior', load: '3-4 Rondes NFT', title: `Accessori: ${accChoice}`, desc: accessoryDesc, volumeKg: 3 * 8 * round25(dlKg*0.55) + 3 * 10 * dbSingleKg }
    ];
    if (track === 'hybrid') blocks.push({ tag: 'Transferència Híbrida · Z2', load: '20-25 min · Z2', title: 'Carrera o BikeErg Suau', desc: `• 20-25 min continus en Z2 (${getRunTargetText(ctx, 'ritme controlat')}).`, volumeKg: 0 });
    blocks.push(getPrehabBlock(ctx, baseSeed + 2));
    result = blocks;
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (slotInSix === 4) {
    const dlReps = ws.phase === 'deload' ? '4x4 @ 65%' : ws.phase === 'test' ? 'Build to 1RM (15m)' : strScheme.reps;
    if (track === 'hybrid') {
      const metconType = pickMetconType(ctx, baseSeed);
      const tpl = getMetconForType(metconType, baseSeed, ctx, { lightBarKg, medBarKg, dlMetconKg, dbSingleKg, dbPairKg, pcKg, runTarget: getRunTargetText(ctx, 'Carrera') });
      const scaled = scaleMetcon(ctx, tpl);
      const metconVol = metconVolume(metconType, scaled.duration);
      const dlVol = strengthVolume(dlReps, dlKg);
      result = [
        { tag: `Bloc B · Força i Tirada (${effPct}%)`, load: `DL ~${dlKg} kg`, title: 'Deadlift + Push Press o KB Clean & Press', desc: `• Deadlift: ${dlReps} (~${dlKg} kg) — sense touch & go.\n• Complement: 4x6 Push Press (~${round25(spKg*1.15)} kg).`, volumeKg: dlVol },
        { tag: 'Metcon Híbrid', load: `${scaled.duration} min · desc ${scaled.restSec}s`, title: tpl.title, desc: tpl.body(scaled.duration, scaled.loadFactor), benchmarkId: tpl.benchmarkId, benchmarkUnit: tpl.benchmarkUnit, blockClass: tpl.benchmarkId ? 'block-benchmark' : undefined, volumeKg: metconVol },
        getPrehabBlock(ctx, baseSeed + 3)
      ];
      cacheBlocks(cacheKey, result);
      return result;
    }
    const useCJ = ctx.cycleNum === 1 || ctx.cycleNum === 4 || ctx.cycleNum === 5;
    const olyName = useCJ ? cyc.secondaryOly : cyc.primaryOly;
    const olyRef = olyName === 'Snatch' ? snKg : olyName === 'Clean & Jerk' ? cjKg : pcKg;
    const metconType = pickMetconType(ctx, baseSeed);
    const tpl = getMetconForType(metconType, baseSeed, ctx, { lightBarKg, medBarKg, dlMetconKg, dbSingleKg, dbPairKg, pcKg, runTarget: getRunTargetText(ctx, 'Carrera') });
    const scaled = scaleMetcon(ctx, tpl);
    const metconVol = metconVolume(metconType, scaled.duration);
    const olyVol = olyVolume(olyScheme.format, olyRef);
    const dlVol = strengthVolume(dlReps, dlKg);
    result = [
      { tag: `Bloc B · Oly i Tirada (${effPct}%)`, load: `Oly ~${olyRef} kg · DL ~${dlKg} kg`, title: `${olyName} + Deadlift`, desc: `• ${olyName}: ${olyScheme.format} (~${olyRef} kg).\n• Deadlift: ${dlReps} (~${dlKg} kg) — sense touch & go.\n• Nota: ${olyScheme.note}`, volumeKg: olyVol + dlVol },
      { tag: 'Metcon Mitjà', load: `${scaled.duration} min · desc ${scaled.restSec}s`, title: tpl.title, desc: tpl.body(scaled.duration, scaled.loadFactor), benchmarkId: tpl.benchmarkId, benchmarkUnit: tpl.benchmarkUnit, blockClass: tpl.benchmarkId ? 'block-benchmark' : undefined, volumeKg: metconVol },
      getPrehabBlock(ctx, baseSeed + 4)
    ];
    cacheBlocks(cacheKey, result);
    return result;
  }

  const durFactor = ws.metconDur / 8;
  const longDur = Math.max(8, Math.round(12 * durFactor));
  const engineOrLong = [
    { tag: 'Bloc B · Engine', load: `${Math.max(15, Math.round(25*durFactor))} min · Llindar`, title: 'Intervals d\'Engine', desc: `• 4x (2min ràpid/2min suau) ${getRunTargetText(ctx, 'Carrera o Rem')}.\n• 3x (5min a 80-85% / 90s desc).\n• Accessori KB: 3 rondes NFT.`, volumeKg: metconVolume('medium', 25) },
    { tag: 'Bloc B · Long Metcon', load: `6x AMRAP ${Math.max(3, Math.round(longDur/3))} min`, title: 'Resistència Mixta', desc: `• 6x AMRAP (desc 1min, rotant A/B/C):\n  A) 15 cal Rem + 12 WB + 10 KB Swings\n  B) 15 cal Rem + 12 PU + 10 DB Thrusters\n  C) 15 cal Rem + 12 Box Jumps + 10 Push Press`, volumeKg: metconVolume('long', longDur) },
    { tag: 'Bloc B · Hyrox Conditioning', load: `${Math.max(18, Math.round(30*durFactor))} min`, title: 'Transicions Carrera + Estacions', desc: `• 4 Rondes:\n  - 600m Carrera\n  - 250m SkiErg\n  - 15 KB Swings (32 kg)\n  - 20m Walking Lunges\n  - 15 Push-Ups`, volumeKg: metconVolume('long', 30) }
  ];
  const gymProgressions = {
    1: `• Strict Weighted Pull-Ups: 4x5 (~${wpuKg} kg)\n• Strict Ring Dips: 4x5\n• Tempo Push-Ups: 4x8-10\n• Hollow Hold: 4x30s`,
    2: `• Strict Weighted Pull-Ups: 4x5 (~${wpuKg} kg)\n• Strict Ring Dips: 4x5\n• L-Sit: 4x20s\n• Handstand Hold: 4x30s`,
    3: `• Bar Muscle-Up: 4x3-5\n• Ring Muscle-Up: 4x2-3\n• Handstand Walk: 4x10m\n• Pistol Squat: 4x6/cama`,
    4: `• Weighted Muscle-Up: 4x2-3\n• Freestanding HSPU: 4x3-5\n• Handstand Walk: 4x15m\n• V-Sit: 4x15s`,
    5: `• Weighted Pull-Up: 4x3 (~${wpuKg} kg)\n• Strict Ring Muscle-Up: 4x3-4\n• Handstand Walk: 4x20m\n• L-Sit to V-Sit: 4x8`
  };
  const gymBlock = { tag: 'Gimnàstics Progressius', load: '12-15 min', title: `Progressió gimnàstica · Cicle ${ctx.cycleNum}`, desc: gymProgressions[ctx.cycleNum] || gymProgressions[1], volumeKg: 4 * 5 * wpuKg };
  const z2Finish = getZone2Block(hashSeed(baseSeed, 7), track, false, ctx);
  const z2Match = z2Finish.load.match(/(\d+)/);
  z2Finish.load = `${Math.max(20, Math.round(parseInt(z2Match ? z2Match[1] : 40, 10) * 0.75))} min · Z2 Final`;
  z2Finish.title = 'Tancament Aeròbic Z2';
  result = [pickFrom(engineOrLong, baseSeed), gymBlock, z2Finish, getPrehabBlock(ctx, baseSeed + 5)];
  cacheBlocks(cacheKey, result);
  return result;
}
function buildTestBlocks(ctx, slotInSix) {
  if (slotInSix === 1) return [{ tag: 'Test · 1RM Tracció', load: 'Build to 1RM', title: 'WPU 1RM + Row 1RM', desc: '• WPU: 15 min fins a 1RM.\n• Row: 10 min fins a 1RM.', volumeKg: 8 * getPrVal('weighted_pullup', 64) }];
  if (slotInSix === 2) return [{ tag: 'Test · 1RM Força', load: 'Build to 1RM', title: 'Back Squat 1RM + Bench 1RM', desc: '• Squat: 15 min fins a 1RM.\n• Bench: 10 min fins a 1RM.', volumeKg: 8 * getPrVal('back_squat', 160) }];
  if (slotInSix === 4) return [{ tag: 'Test · 1RM Oly + DL', load: 'Build to 1RM', title: 'Snatch + C&J + DL 1RM', desc: '• Snatch: 15 min.\n• C&J: 15 min.\n• DL: 10 min.', volumeKg: 8 * getPrVal('clean_jerk', 110) }];
  if (slotInSix === 5) return [{ tag: 'Test · Benchmark', load: 'Per temps', title: 'Benchmark + 5K', desc: '• Benchmark rotatiu.\n• 5K run time trial.', volumeKg: 0 }];
  return null;
}

