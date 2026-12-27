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
function makeMetconBlock(type, seed, ctx, refs, tag) {
  const actualType = adaptMetconType(ctx, type);
  const tpl = refs.track === 'hybrid' ? getHybridMetconForType(actualType, seed, refs) : getMetconForType(actualType, seed, ctx, refs);
  const scaled = scaleMetcon(ctx, tpl);
  const baseTag = tag || `Metcon · ${type}`;
  return {
    tag: actualType === type ? baseTag : `${baseTag} · adaptat ${actualType}`,
    load: `${scaled.duration} min · desc ${scaled.restSec}s`,
    title: tpl.title,
    desc: tpl.body(scaled.duration, scaled.loadFactor),
    benchmarkId: tpl.benchmarkId,
    benchmarkUnit: tpl.benchmarkUnit,
    blockClass: tpl.benchmarkId ? 'block-benchmark' : undefined,
    volumeKg: metconVolume(actualType, scaled.duration)
  };
}
function getSessionMetconType(ctx, slot, seed) {
  if (slot === 4) return 'short';
  if (slot === 3 && ctx.cycleNum === 1) return 'long';
  const type = pickMetconType(ctx, seed);
  return type === 'benchmark' ? 'long' : type;
}
function getOlyDrillBlock(ctx, seed, olyName = ctx.cycleProfile.primaryOly) {
  const snatch = accessoryKey(olyName).includes('snatch');
  const options = snatch ? [
    { title: 'Snatch Pull', desc: '3x Snatch Pull' },
    { title: 'Snatch Balance + OHS', desc: '2x Snatch Balance + OHS' },
    { title: 'Hang Power Snatch complex', desc: 'Hang Power Snatch + Hang Power Snatch (deep catch) + Snatch' }
  ] : [
    { title: 'Jerk from rack', desc: '3x Jerk from rack amb 3s de pausa a l’aterratge' },
    { title: 'High Hang Clean', desc: '3x High Hang Clean' },
    { title: 'Front Squat', desc: '1 Front Squat @80-90% de la càrrega de Clean & Jerk' }
  ];
  const chosen = pickFrom(options, seed);
  return { tag: 'Weightlifting Drill', load: 'EMOM 8 min · 50-60%', title: chosen.title, desc: `• ${chosen.desc}\n• Utilitza un pes tècnic lleuger.`, volumeKg: 0 };
}
function getHybridPowerBlocks(seed, effPct, dbSingleKg, dbPairKg) {
  const options = [
    { title: 'KB Swing + DB Thruster', load: `KB 24 kg · DB ~${dbPairKg} kg`, desc: `• EMOM 10 min · alterna 5 KB Swings i 5 DB Thrusters.\n• Objectiu: potència de cos sencer sense halterofília.`, volumeKg: strengthVolume('10x5', dbPairKg) + 1200 },
    { title: 'Goblet Squat + KB Swing', load: `DB ~${dbSingleKg} kg · KB 24 kg`, desc: `• EMOM 10 min · alterna 5 Goblet Squats i 5 KB Swings.\n• Objectiu: potència de maluc i cames.`, volumeKg: strengthVolume('10x5', dbSingleKg) + 1200 },
    { title: 'DB Thruster + Bear Crawl', load: `DB ~${dbPairKg} kg`, desc: `• EMOM 10 min · alterna 5 DB Thrusters i 10m Bear Crawl.\n• Objectiu: potència i coordinació.`, volumeKg: strengthVolume('10x5', dbPairKg) }
  ];
  const chosen = pickFrom(options, seed);
  const drills = [
    { title: 'KB Swing · tècnica de maluc', desc: '3x5 KB Swings (24 kg)' },
    { title: 'DB Thruster · tècnica', desc: `3x5 DB Thrusters (2x${dbSingleKg} kg)` },
    { title: 'Goblet Squat · tècnica', desc: `3x8 Goblet Squats (${dbSingleKg} kg)` }
  ];
  const drill = pickFrom(drills, seed + 1);
  return [
    { tag: `Dia 1 · Potència Híbrida (${effPct}%)`, load: chosen.load, title: chosen.title, desc: chosen.desc, volumeKg: chosen.volumeKg },
    { tag: 'Hybrid Power Drill', load: 'EMOM 8 min · tècnica', title: drill.title, desc: `• ${drill.desc}\n• Utilitza una càrrega tècnica lleugera.`, volumeKg: 0 }
  ];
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
    const z2 = getZone2Block(hashSeed(ctx.weekIndex, shift.guardBlockIndex, 99), track, isHard, ctx, true);
    if (isHard) { result = [z2, getPrehabBlock(ctx, hashSeed(ctx.weekIndex, 1))]; cacheBlocks(cacheKey, result); return result; }
    const postSupport = shift.blockInPair === 0
      ? { tag: 'Post-Guàrdia · Suport Gimnàstic', load: '3-4 Rondes NFT', title: 'Control Escapular', desc: '• 3-4 rondes (descans 60-90s):\n  - 5-8 Strict Pull-Ups\n  - 20s Ring Support + 20s HS Hold\n  - 10 Cossack Squats lents', volumeKg: 0 }
      : { tag: 'Post-Guàrdia · Mobilitat i Carries', load: '3 Rondes NFT', title: 'Descompressió Unilateral', desc: '• 3 rondes:\n  - 2 TGU per costat (16 kg)\n  - 40m Suitcase Carry\n  - 45s Hollow Hold', volumeKg: 0 };
    result = [z2, postSupport, getPrehabBlock(ctx, hashSeed(ctx.weekIndex, shift.guardBlockIndex))];
    cacheBlocks(cacheKey, result);
    return result;
  }

  const ws = ctx.weekScheme;
  const effPct = Math.min(95, Math.round(ctx.intensityPct * cyc.strFactor));
  const snKg = round25(getPrVal('snatch', 85) * (effPct/100) * cyc.olyFactor);
  const cjKg = round25(getPrVal('clean_jerk', 110) * (effPct/100) * cyc.olyFactor);
  const pcKg = round25(getPrVal('power_clean', 105) * (effPct/100) * cyc.olyFactor);
  const sqKg = round25(getPrVal('back_squat', 160) * (effPct/100));
  const fsqKg = round25(getPrVal('front_squat', 135) * (effPct/100));
  const dlKg = round25(getPrVal('deadlift', 200) * (effPct/100));
  const spKg = round25(getPrVal('shoulder_press', 82) * ((effPct-2)/100));
  const wpuKg = round25(getPrVal('weighted_pullup', 64) * (effPct/100));
  const lightBarKg = round25(pcKg * 0.52), medBarKg = round25(pcKg * 0.72);
  const dlMetconKg = round25(dlKg * 0.50), dbSingleKg = round25(spKg * 0.27), dbPairKg = round25(spKg * 0.25);
  const strScheme = getStrengthScheme(ctx);
  const olyScheme = getOlyScheme(ctx, track);
  const requestedSlot = ctx.slotInSix;
  const slot = [1, 2, 3, 4, 5].includes(requestedSlot) ? requestedSlot : 1;
  const baseSeed = hashSeed(ctx.weekIndex, slot, ctx.cycleNum, ctx.macroPass, ctx.sessionSeed ?? shift.guardBlockIndex);
  const refs = { lightBarKg, medBarKg, dlMetconKg, dbSingleKg, dbPairKg, pcKg, runTarget: getRunTargetText(ctx, 'Carrera'), track };

  if (ctx.isTestWeek) {
    const testBlocks = buildTestBlocks(ctx, slot, track);
    if (testBlocks) { result = [...testBlocks, getPrehabBlock(ctx, baseSeed)]; cacheBlocks(cacheKey, result); return result; }
  }

  if (slot === 1) {
    if (track === 'hybrid') {
      result = [...getHybridPowerBlocks(baseSeed + 10, effPct, dbSingleKg, dbPairKg), makeMetconBlock(getSessionMetconType(ctx, slot, baseSeed + 2), baseSeed + 2, ctx, refs), getPrehabBlock(ctx, baseSeed + 3)];
      cacheBlocks(cacheKey, result);
      return result;
    }
    const olyName = pickFrom([...new Set([cyc.primaryOly, cyc.secondaryOly])], baseSeed + 10);
    const olyRef = olyName === 'Snatch' || olyName === 'Power Snatch' ? snKg : olyName === 'Clean & Jerk' ? cjKg : pcKg;
    const main = {
      tag: `Dia 1 · Weightlifting (${effPct}%)`,
      load: `Oly ~${olyRef} kg`,
      title: olyName,
      desc: `• ${olyName}: ${olyScheme.format} (~${olyRef} kg).\n• Nota: ${olyScheme.note}`,
      volumeKg: olyVolume(olyScheme.format, olyRef)
    };
    result = [main, getOlyDrillBlock(ctx, baseSeed + 1, olyName), makeMetconBlock(getSessionMetconType(ctx, slot, baseSeed + 2), baseSeed + 2, ctx, refs), getPrehabBlock(ctx, baseSeed + 3)];
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (slot === 2) {
    const squatOptions = [...new Set([cyc.primarySquat, cyc.primarySquat === 'Front Squat' ? 'Back Squat' : 'Front Squat'])];
    const squatBaseName = track === 'hybrid' ? 'Goblet/DB Squat' : pickFrom(squatOptions, baseSeed + 10);
    const squatName = squatBaseName;
    const squatRef = track === 'hybrid' ? dbSingleKg : squatBaseName === 'Front Squat' ? fsqKg : sqKg;
    const pressOptions = track === 'hybrid' ? ['Shoulder Press', 'DB Shoulder Press'] : [...new Set(ctx.cycleNum >= 2 ? [cyc.primaryPush, 'Push Press', 'Shoulder Press'] : [cyc.primaryPush, 'Shoulder Press'])];
    const pressName = pickFrom(pressOptions, baseSeed + 11);
    const pressRef = track === 'hybrid' && pressName === 'DB Shoulder Press' ? dbSingleKg : pressName === 'Push Press' ? round25(spKg*1.15) : pressName === 'Push Jerk' ? round25(spKg*1.20) : spKg;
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
      { tag: `Dia 2 · Força (${strScheme.pct}%)`, load: `${strScheme.reps}`, title: `${squatName} (~${squatRef} kg) + ${pressName} (~${pressRef} kg)`, desc: `• ${squatName}: ${strScheme.reps} (~${squatRef} kg).\n• ${pressName}: ${strScheme.reps} (~${pressRef} kg).\n• Descans: ${strScheme.rest}.\n• Nota: ${strScheme.note}.`, volumeKg: mainVol },
      { tag: 'Strength Set · Cadena Posterior', load: '3-4 Rondes NFT', title: `Accessori: ${accChoice}`, desc: accessoryDesc, volumeKg: 3 * 8 * round25(dlKg*0.55) + 3 * 10 * dbSingleKg }
    ];
    if (ctx.cycleNum >= 2) blocks.push(makeMetconBlock(pickMetconType(ctx, baseSeed + 2), baseSeed + 2, ctx, refs, 'Metcon · Strength + Metcon'));
    if (track === 'hybrid') blocks.push({ tag: 'Transferència Híbrida · Z2', load: '20-25 min · Z2', title: 'Carrera o BikeErg Suau', desc: `• 20-25 min continus en Z2 (${getRunTargetText(ctx, 'ritme controlat')}).`, volumeKg: 0 });
    blocks.push(getPrehabBlock(ctx, baseSeed + 2));
    result = blocks;
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (slot === 3) {
    if (ctx.cycleNum === 1) {
      result = [makeMetconBlock(getSessionMetconType(ctx, slot, baseSeed + 3), baseSeed + 3, ctx, refs), getPrehabBlock(ctx, baseSeed + 4)];
      cacheBlocks(cacheKey, result);
      return result;
    }
    const durFactor = ws.metconDur / 8;
    const recovery = getRecoveryFactor(ctx);
    const engineMinutes = Math.max(12, Math.round(25 * durFactor * recovery));
    const fastRounds = recovery < 0.9 ? 2 : 4;
    const engineMode = pickFrom(['Carrera', 'Rem', 'BikeErg'], baseSeed + 8);
    const accChoice = pickFrom(cyc.accessoryPool, baseSeed + 3);
    const engineBlock = {
      tag: 'Dia 3 · Engine',
      load: `${engineMinutes} min · Llindar`,
      title: 'Intervals d\'Engine',
      desc: `• ${fastRounds}x (2min ràpid/2min suau) ${getRunTargetText(ctx, engineMode)}.\n• 3x (5min a 80-85% / 90s desc).`,
      volumeKg: metconVolume('medium', engineMinutes)
    };
    const accessoryBlock = {
      tag: 'Accessoris KB/DB',
      load: '4 Rondes NFT',
      title: `Accessori: ${accChoice}`,
      desc: formatAccessoryLines([
        { name: accChoice, prescription: '3x10-12 reps' },
        { name: 'KB Swings', prescription: '3x15 reps' },
        { name: 'Hollow Hold', prescription: '3x30s' }
      ]),
      volumeKg: 3 * 10 * dbSingleKg
    };
    result = [engineBlock, accessoryBlock, getPrehabBlock(ctx, baseSeed + 4)];
    cacheBlocks(cacheKey, result);
    return result;
  }

  if (slot === 4) {
    const dlReps = ws.phase === 'deload' ? '4x4 @ 65%' : ws.phase === 'test' ? 'Build to 1RM (15m)' : strScheme.reps;
    const olyName = pickFrom([...new Set([cyc.primaryOly, cyc.secondaryOly])], baseSeed + 10);
    const olyRef = olyName === 'Snatch' || olyName === 'Power Snatch' ? snKg : olyName === 'Clean & Jerk' ? cjKg : pcKg;
    const metcon = makeMetconBlock(getSessionMetconType(ctx, slot, baseSeed + 4), baseSeed + 4, ctx, refs);
    const dlVol = strengthVolume(dlReps, dlKg);
    if (track === 'hybrid') {
      result = [
        { tag: `Dia 4 · Força i Potència Híbrida (${effPct}%)`, load: `DL ~${dlKg} kg · DB ~${dbPairKg} kg`, title: 'Deadlift + DB Thruster', desc: `• Deadlift: ${dlReps} (~${dlKg} kg) — sense touch & go.\n• Complement: 4x6 DB Thruster (~${dbPairKg} kg).\n• Objectiu: potència de cos sencer sense halterofília.`, volumeKg: dlVol + strengthVolume('4x6', dbPairKg) },
        metcon,
        getPrehabBlock(ctx, baseSeed + 5)
      ];
      cacheBlocks(cacheKey, result);
      return result;
    }
    const olyVol = olyVolume(olyScheme.format, olyRef);
    result = [
      { tag: `Dia 4 · Weightlifting + Força (${effPct}%)`, load: `Oly ~${olyRef} kg · DL ~${dlKg} kg`, title: `${olyName} + Deadlift`, desc: `• ${olyName}: ${olyScheme.format} (~${olyRef} kg).\n• Deadlift: ${dlReps} (~${dlKg} kg) — sense touch & go.\n• Nota: ${olyScheme.note}`, volumeKg: olyVol + dlVol },
      getOlyDrillBlock(ctx, baseSeed + 5, olyName),
      metcon,
      getPrehabBlock(ctx, baseSeed + 6)
    ];
    cacheBlocks(cacheKey, result);
    return result;
  }

  const metcon = makeMetconBlock(getSessionMetconType(ctx, slot, baseSeed + 5), baseSeed + 5, ctx, refs);
  const gymProgressions = {
    1: `• Strict Weighted Pull-Ups: 4x5 (~${wpuKg} kg)\n• Strict Ring Dips: 4x5\n• Tempo Push-Ups: 4x8-10\n• Hollow Hold: 4x30s`,
    2: `• Strict Weighted Pull-Ups: 4x5 (~${wpuKg} kg)\n• Strict Ring Dips: 4x5\n• L-Sit: 4x20s\n• Handstand Hold: 4x30s`,
    3: `• Bar Muscle-Up: 4x3-5\n• Ring Muscle-Up: 4x2-3\n• Handstand Walk: 4x10m\n• Pistol Squat: 4x6/cama`,
    4: `• Weighted Muscle-Up: 4x2-3\n• Freestanding HSPU: 4x3-5\n• Handstand Walk: 4x15m\n• V-Sit: 4x15s`,
    5: `• Weighted Pull-Up: 4x3 (~${wpuKg} kg)\n• Strict Ring Muscle-Up: 4x3-4\n• Handstand Walk: 4x20m\n• L-Sit to V-Sit: 4x8`
  };
  const gymBlock = { tag: 'Gimnàstics Progressius', load: '12-15 min', title: `Progressió gimnàstica · Cicle ${ctx.cycleNum}`, desc: gymProgressions[ctx.cycleNum] || gymProgressions[1], volumeKg: 4 * 5 * wpuKg };
  const z2Finish = getZone2Block(hashSeed(baseSeed, 7), track, false, ctx, true);
  const z2Match = z2Finish.load.match(/(\d+)/);
  z2Finish.load = `${Math.max(20, Math.round(parseInt(z2Match ? z2Match[1] : 40, 10) * 0.75))} min · Z2 Final`;
  z2Finish.title = 'Z2 · Recuperació activa';
  result = [metcon, gymBlock, z2Finish, getPrehabBlock(ctx, baseSeed + 6)];
  cacheBlocks(cacheKey, result);
  return result;
}
function buildTestBlocks(ctx, slotInSix, track = 'funcional') {
  if (track === 'hybrid') {
    if (slotInSix === 1) return [{ tag: 'Test · Potència Híbrida', load: 'Build to 1RM', title: 'DB Thruster + KB Swing', desc: '• DB Thruster: 10 min fins a 1RM.\n• KB Swing: 5x10 repeticions NFT.', volumeKg: 8 * getPrVal('shoulder_press', 82) }];
    if (slotInSix === 3) return [{ tag: 'Test · Benchmark Híbrid', load: 'Per temps', title: 'DB Thruster + KB Swing + 5K', desc: '• 21-15-9 DB Thrusters i Pull-Ups.\n• 5K run time trial.', volumeKg: 0 }];
    if (slotInSix === 4) return [{ tag: 'Test · Força + Potència Híbrida', load: 'Build to 1RM', title: 'Deadlift + DB Thruster', desc: '• Deadlift: 10 min fins a 1RM.\n• DB Thruster: 10 min fins a 1RM.', volumeKg: 8 * getPrVal('deadlift', 200) }];
    if (slotInSix === 5) return [{ tag: 'Test · Benchmark + Gimnàstics', load: 'Per temps', title: 'Benchmark híbrid + Strict Pull-Ups/Dips', desc: '• DB Thrusters, KB Swings i Pull-Ups.\n• Màxims repeticions estrictes de tracció i dips.', volumeKg: 0 }];
  }
  if (slotInSix === 1) {
    const oly = ctx.cycleProfile.primaryOly;
    const prId = oly === 'Snatch' || oly === 'Power Snatch' ? 'snatch' : oly === 'Clean & Jerk' ? 'clean_jerk' : 'power_clean';
    return [{ tag: 'Test · 1RM Weightlifting', load: 'Build to 1RM', title: `${oly} 1RM`, desc: `• ${oly}: 15 min fins a 1RM.`, volumeKg: 8 * getPrVal(prId, 85) }];
  }
  if (slotInSix === 2) return [{ tag: 'Test · 1RM Força', load: 'Build to 1RM', title: 'Back Squat + Shoulder Press 1RM', desc: '• Squat: 15 min fins a 1RM.\n• Shoulder Press: 10 min fins a 1RM.', volumeKg: 8 * getPrVal('back_squat', 160) }];
  if (slotInSix === 3) return [{ tag: 'Test · Benchmark', load: 'Per temps', title: 'Benchmark + 5K', desc: '• Benchmark rotatiu.\n• 5K run time trial.', volumeKg: 0 }];
  if (slotInSix === 4) return [{ tag: 'Test · 1RM Oly + DL', load: 'Build to 1RM', title: 'Snatch + C&J + DL 1RM', desc: '• Snatch: 15 min.\n• C&J: 15 min.\n• DL: 10 min.', volumeKg: 8 * getPrVal('clean_jerk', 110) }];
  if (slotInSix === 5) return [{ tag: 'Test · Benchmark + Gimnàstics', load: 'Per temps', title: 'Benchmark + Strict Pull-Ups/Dips', desc: '• Benchmark rotatiu.\n• Màxims repeticions estrictes de tracció i dips.', volumeKg: 0 }];
  return null;
}
