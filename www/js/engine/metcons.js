/* =========================================================
   METCON BUILDER
   ========================================================= */
function pickMetconType(ctx, seed = 0) {
  const ws = ctx.weekScheme;
  if (ws.phase === 'deload') return 'short';
  if (ws.phase === 'test') return 'benchmark';
  const bias = ctx.cycleProfile.metconBias || ['medium','short','long'];
  const offset = Number.isFinite(Number(seed)) ? Math.abs(Math.trunc(Number(seed))) % bias.length : 0;
  return bias[(ctx.weekInCycle - 1 + offset) % bias.length];
}
function adaptMetconType(ctx, type) {
  const recovery = getRecoveryFactor(ctx);
  if (recovery < 0.85 && ['long', 'medium', 'strength-endurance', 'sprint'].includes(type)) return 'short';
  if (recovery < 0.95 && (type === 'long' || type === 'sprint')) return 'medium';
  return type;
}
function scaleMetcon(ctx, template) {
  const ws = ctx.weekScheme;
  const durFactor = ws.metconDur / 8;
  const recovery = getRecoveryFactor(ctx);
  const volumeFactor = Number(ctx.volumeFactor) || 1;
  const loadFactor = 0.52 + (ws.pct - 72) * 0.003;
  const restSec = Math.max(45, Math.round((template.baseRest || 120) - (ctx.weekInCycle - 1) * 8 + (1 - recovery) * 120));
  const duration = Math.max(4, Math.round((template.baseDur || 8) * durFactor * volumeFactor * recovery));
  return { duration, loadFactor, restSec };
}
function getMetconForType(type, seed, ctx, refs) {
  const { lightBarKg, medBarKg, dlMetconKg, dbSingleKg, dbPairKg, pcKg, runTarget } = refs;
  const pools = {
    sprint: [
      { baseDur: 2, baseRest: 180, title: '4x Sprint Intervals', body: () => `4 rondes (descans 3 min):\n• 200m Carrera màxim esforç\n• 10 Burpees Over Bar\n• 5 Power Cleans (${medBarKg} kg)\n• 12 T2B` },
      { baseDur: 1, baseRest: 180, title: '6x All-Out Sprint', body: () => `6 rondes (descans 2 min):\n• 6 Power Cleans (${medBarKg} kg)\n• 9 T2B\n• 12 Bar Facing Burpees` }
    ],
    short: [
      { baseDur: 8, baseRest: 180, title: 'AMRAP Curt', body: (d) => `AMRAP ${d} min:\n• 8 Thrusters (${lightBarKg} kg)\n• 10 Burpee Box Jump Overs` },
      { baseDur: 10, baseRest: 180, title: '5 Rondes per temps', body: (d, l) => `5 Rondes:\n• 6 Power Cleans (${round25(pcKg*l)} kg)\n• 9 T2B\n• 12 Bar Facing Burpees` },
      { baseDur: 8, baseRest: 120, title: 'EMOM Rotatiu', body: (d) => `EMOM ${d} min:\n• 10 cal Rem\n• 10 Burpees\n• 10 Air Squats` }
    ],
    medium: [
      { baseDur: 14, baseRest: 120, title: '5 RFT', body: () => `5 Rondes:\n• 4 Bar Muscle-Ups (o 6 C2B)\n• 8 DB Box Step Overs (2x${dbSingleKg} kg)\n• 12 Hang Power Snatch (${round25(lightBarKg*0.8)} kg)` },
      { baseDur: 14, baseRest: 90, title: 'AMRAP Densitat Mixta', body: (d) => `AMRAP ${d} min:\n• 7 Hang Power Cleans (${lightBarKg} kg)\n• 7 Front Squats (${lightBarKg} kg)\n• 7 Shoulder-to-Overhead (${lightBarKg} kg)\n• 42 Double Unders` },
      { baseDur: 12, baseRest: 90, title: 'Run + Gymnastics', body: (d) => `AMRAP ${d} min:\n• 400m Carrera\n• 15 KB Swings (24 kg)\n• 10 HSPU` }
    ],
    long: [
      { baseDur: 25, baseRest: 60, title: 'Chipper Llarg', body: () => `Per temps:\n• 60/45 cal Rem\n• 50 Wall Balls (9 kg)\n• 40 T2B\n• 30 Power Cleans (${medBarKg} kg)\n• 20 Push Jerk (${medBarKg} kg)\n• 60 cal Rem` },
      { baseDur: 30, baseRest: 60, title: 'AMRAP Llarg', body: (d) => `AMRAP ${d} min:\n• 500m Carrera\n• 15 Wall Balls\n• 12 Pull-Ups\n• 10 DB Snatch (${dbSingleKg} kg)` },
      { baseDur: 30, baseRest: 60, title: 'Long Chipper', body: () => `Per temps:\n• 1.6km Carrera\n• 400m DB Farmer Carry\n• 15 Devil Presses\n• 1.6km Carrera` }
    ],
    'strength-endurance': [
      { baseDur: 20, baseRest: 60, title: 'Força-Resistència', body: () => `20 min EMOM (alternant):\n• A: 5 Deadlifts (${dlMetconKg} kg) + 10 Wall Balls\n• B: 5 Power Cleans (${medBarKg} kg) + 10 Pull-Ups` },
      { baseDur: 15, baseRest: 60, title: 'Ritme Constant', body: () => `15 min a ritme constant:\n• 10 Thrusters (${lightBarKg} kg)\n• 10 Box Jumps\n• 10 KB Swings (24 kg)\n• 200m Rem` }
    ],
    benchmark: [
      { baseDur: 12, baseRest: 0, title: 'Benchmark: Fran', benchmarkId: 'benchmark_fran', benchmarkUnit: 'sec', body: () => `21-15-9:\n• Thrusters (42.5/30 kg)\n• Pull-Ups\n\nGuarda el resultat amb el botó de benchmark.` },
      { baseDur: 5, baseRest: 0, title: 'Benchmark: Grace', benchmarkId: 'benchmark_grace', benchmarkUnit: 'sec', body: () => `30 Clean & Jerks (61/43 kg) per temps.\nGuarda el resultat.` },
      { baseDur: 20, baseRest: 0, title: 'Benchmark: Cindy', benchmarkId: 'benchmark_cindy', benchmarkUnit: 'reps', body: () => `AMRAP 20 min:\n• 5 Pull-Ups\n• 10 Push-Ups\n• 15 Air Squats\nGuarda el resultat.` },
      { baseDur: 30, baseRest: 0, title: 'Benchmark: Murph', benchmarkId: 'benchmark_murph', benchmarkUnit: 'sec', body: () => `Per temps (armilla 9/6 kg):\n• 1.6km + 100 PU + 200 PushUp + 300 AirSquat + 1.6km\nGuarda el resultat.` }
    ]
  };
  return pickFrom(pools[type] || pools.medium, seed);
}

function getHybridMetconForType(type, seed, refs) {
  const { dbSingleKg, dlMetconKg } = refs;
  const pools = {
    sprint: [
      { baseDur: 2, baseRest: 180, title: '4x Sprint Híbrid', body: () => `4 rondes (descans 3 min):\n• 200m Carrera màxim esforç\n• 10 KB Swings\n• 12 T2B` },
      { baseDur: 1, baseRest: 180, title: '6x All-Out Sprint Híbrid', body: () => `6 rondes (descans 2 min):\n• 10 DB Thrusters (2x${dbSingleKg} kg)\n• 9 T2B\n• 12 Bar Facing Burpees` }
    ],
    short: [
      { baseDur: 8, baseRest: 180, title: 'AMRAP Híbrid Curt', body: (d) => `AMRAP ${d} min:\n• 8 DB Thrusters (2x${dbSingleKg} kg)\n• 10 Burpee Box Jump Overs` },
      { baseDur: 8, baseRest: 120, title: 'EMOM Rotatiu Híbrid', body: (d) => `EMOM ${d} min:\n• 10 cal Rem\n• 10 KB Swings\n• 10 Air Squats` }
    ],
    medium: [
      { baseDur: 14, baseRest: 120, title: '5 RFT Híbrid', body: () => `5 Rondes:\n• 4 Ring Dips (o 6 C2B)\n• 8 DB Box Step Overs (2x${dbSingleKg} kg)\n• 12 KB Swings (24 kg)` },
      { baseDur: 12, baseRest: 90, title: 'Run + Gymnastics Híbrid', body: (d) => `AMRAP ${d} min:\n• 400m Carrera\n• 15 KB Swings (24 kg)\n• 10 HSPU` }
    ],
    long: [
      { baseDur: 30, baseRest: 60, title: 'AMRAP Llarg Híbrid', body: (d) => `AMRAP ${d} min:\n• 500m Carrera\n• 15 Wall Balls\n• 12 Pull-Ups\n• 10 DB Thrusters (2x${dbSingleKg} kg)` },
      { baseDur: 30, baseRest: 60, title: 'Long Chipper Híbrid', body: () => `Per temps:\n• 1.6km Carrera\n• 400m DB Farmer Carry\n• 15 Devil Presses\n• 1.6km Carrera` }
    ],
    'strength-endurance': [
      { baseDur: 20, baseRest: 60, title: 'Força-Resistència Híbrid', body: () => `20 min EMOM (alternant):\n• A: 5 Deadlifts (${dlMetconKg} kg) + 10 Wall Balls\n• B: 10 DB Thrusters (2x${dbSingleKg} kg) + 10 Pull-Ups` },
      { baseDur: 15, baseRest: 60, title: 'Ritme Constant Híbrid', body: () => `15 min a ritme constant:\n• 10 DB Thrusters (2x${dbSingleKg} kg)\n• 10 Box Jumps\n• 10 KB Swings (24 kg)\n• 200m Rem` }
    ],
    benchmark: [
      { baseDur: 12, baseRest: 0, title: 'Benchmark Híbrid: Fran', body: () => `21-15-9:\n• DB Thrusters (2x${dbSingleKg} kg)\n• Pull-Ups\n\nRegistra el temps manualment.` },
      { baseDur: 20, baseRest: 0, title: 'Benchmark Híbrid: Cindy', body: () => `AMRAP 20 min:\n• 5 Pull-Ups\n• 10 Push-Ups\n• 15 Air Squats\nRegistra les repeticions manualment.` },
      { baseDur: 30, baseRest: 0, title: 'Benchmark Híbrid: Murph', body: () => `Per temps (armilla 9/6 kg):\n• 1.6km + 100 PU + 200 PushUp + 300 AirSquat + 1.6km\nRegistra el temps manualment.` }
    ]
  };
  return pickFrom(pools[type] || pools.medium, seed);
}

/* =========================================================
   PREHAB
   ========================================================= */
function getPrehabBlock(ctx, seed) {
  const pools = [
    { title: 'Prehab · Maluc i Turmell', load: '5-10 min · Abans', desc: '• 90/90 Hip Switches: 10\n• Cossack Squats: 8/costat\n• Ankle Rocks: 10/costat\n• Leg Swings: 10/cama\n• Band Pull-Aparts: 15' },
    { title: 'Prehab · Espatlla i Columna', load: '5-10 min · Abans', desc: '• Band Pass-Throughs: 10\n• Scapular Pull-Ups: 8\n• Wall Slides: 10\n• Cat-Cow: 10\n• Thoracic Rotations: 8/costat' },
    { title: 'Prehab · Bessons i Aquil·les', load: '5-10 min · Abans', desc: '• Calf Raises: 15\n• Tibialis Raises: 15\n• Ankle Circles: 10/costat\n• Downward Dog to Cobra: 8\n• Banded Ankle Distraction: 30s/costat' },
    { title: 'Prehab · Core i Respiració', load: '5-10 min · Abans', desc: '• 90/90 Breathing: 5 cicles\n• Box Breathing: 4x4\n• Dead Bug: 10/costat\n• Bird Dog: 10/costat\n• Pallof Press: 10/costat' }
  ];
  const chosen = pickFrom(pools, seed);
  return { tag: 'Prehabilitació Diària', load: chosen.load, title: chosen.title, desc: chosen.desc, blockClass: 'block-prehab', volumeKg: 0 };
}

