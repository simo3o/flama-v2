/* =========================================================
   CONSTANTS
   ========================================================= */
const STORAGE_KEY = 'flama_hibrid_v9';
const MACRO_BONUS_CAP = 15;
const BLOCKS_CACHE_LIMIT = 200;
const METCON_KG_PER_MIN = { sprint: 150, short: 200, medium: 250, long: 300, 'strength-endurance': 400, benchmark: 250 };
const BENCHMARK_RANGES = {
  benchmark_fran:   { min: 90,   max: 900,  unit: 'sec' },
  benchmark_grace:  { min: 60,   max: 600,  unit: 'sec' },
  benchmark_cindy:  { min: 5,    max: 40,   unit: 'reps' },
  benchmark_murph:  { min: 1200, max: 5400, unit: 'sec' }
};

const DEFAULT_MOVEMENTS = [
  { id: 'deadlift', name: 'Deadlift (Pes Mort)', category: 'Força', unit: 'kg', value: 200, stdRatio: 2.35, history: [{ date: '2026-01-10', value: 200 }] },
  { id: 'back_squat', name: 'Back Squat', category: 'Força', unit: 'kg', value: 160, stdRatio: 1.95, history: [{ date: '2026-01-10', value: 160 }] },
  { id: 'front_squat', name: 'Front Squat', category: 'Força', unit: 'kg', value: 135, stdRatio: 1.65, history: [{ date: '2026-01-10', value: 135 }] },
  { id: 'bench_press', name: 'Bench Press', category: 'Força', unit: 'kg', value: 125, stdRatio: 1.48, history: [{ date: '2026-01-10', value: 125 }] },
  { id: 'shoulder_press', name: 'Shoulder Press / Push Press', category: 'Força', unit: 'kg', value: 82, stdRatio: 0.98, history: [{ date: '2026-01-10', value: 82 }] },
  { id: 'weighted_pullup', name: 'Weighted Pull-Up (1RM Llast)', category: 'Gimnàstics', unit: 'kg', value: 64, stdRatio: 0.65, history: [{ date: '2026-01-10', value: 64 }] },
  { id: 'barbell_row', name: 'Barbell Row (Pendlay)', category: 'Força', unit: 'kg', value: 110, stdRatio: 1.30, history: [{ date: '2026-01-10', value: 110 }] },
  { id: 'snatch', name: 'Snatch (Arrancada)', category: 'Olímpics', unit: 'kg', value: 85, stdRatio: 1.12, history: [{ date: '2026-01-10', value: 85 }] },
  { id: 'clean_jerk', name: 'Clean & Jerk (Dos Temps)', category: 'Olímpics', unit: 'kg', value: 110, stdRatio: 1.38, history: [{ date: '2026-01-10', value: 110 }] },
  { id: 'power_clean', name: 'Power Clean', category: 'Olímpics', unit: 'kg', value: 105, stdRatio: 1.28, history: [{ date: '2026-01-10', value: 105 }] },
  { id: 'run_5k', name: '5K Carrera (segons)', category: 'Híbrid', unit: 'sec', value: 1215, stdRef: 1180, lowerBetter: true, history: [{ date: '2026-01-10', value: 1215 }] },
  { id: 'skierg_1k', name: '1000m SkiErg (segons)', category: 'Híbrid', unit: 'sec', value: 218, stdRef: 210, lowerBetter: true, history: [{ date: '2026-01-10', value: 218 }] },
  { id: 'row_2k', name: '2000m Rem Concept2 (segons)', category: 'Híbrid', unit: 'sec', value: 425, stdRef: 415, lowerBetter: true, history: [{ date: '2026-01-10', value: 425 }] },
  { id: 'benchmark_fran', name: 'Fran (segons)', category: 'Híbrid', unit: 'sec', value: 300, stdRef: 240, lowerBetter: true, history: [] },
  { id: 'benchmark_grace', name: 'Grace (segons)', category: 'Híbrid', unit: 'sec', value: 180, stdRef: 150, lowerBetter: true, history: [] },
  { id: 'benchmark_cindy', name: 'Cindy (rondes)', category: 'Híbrid', unit: 'reps', value: 15, stdRef: 20, history: [] },
  { id: 'benchmark_murph', name: 'Murph (segons)', category: 'Híbrid', unit: 'sec', value: 2700, stdRef: 2400, lowerBetter: true, history: [] }
];

const WEEK_SCHEME = [
  { week: 1,  pct: 72, vol: 1.00, metconDur: 8,  z2Factor: 1.00, phase: 'accumulation' },
  { week: 2,  pct: 76, vol: 1.10, metconDur: 10, z2Factor: 1.10, phase: 'accumulation' },
  { week: 3,  pct: 80, vol: 1.15, metconDur: 12, z2Factor: 1.15, phase: 'accumulation' },
  { week: 4,  pct: 64, vol: 0.70, metconDur: 8,  z2Factor: 0.90, phase: 'deload' },
  { week: 5,  pct: 78, vol: 1.05, metconDur: 10, z2Factor: 1.10, phase: 'accumulation' },
  { week: 6,  pct: 82, vol: 1.15, metconDur: 12, z2Factor: 1.20, phase: 'test' },
  { week: 7,  pct: 86, vol: 1.20, metconDur: 14, z2Factor: 1.25, phase: 'accumulation' },
  { week: 8,  pct: 66, vol: 0.70, metconDur: 8,  z2Factor: 0.90, phase: 'deload' },
  { week: 9,  pct: 84, vol: 1.10, metconDur: 12, z2Factor: 1.20, phase: 'accumulation' },
  { week: 10, pct: 88, vol: 1.15, metconDur: 14, z2Factor: 1.30, phase: 'accumulation' },
  { week: 11, pct: 90, vol: 1.10, metconDur: 12, z2Factor: 1.20, phase: 'accumulation' },
  { week: 12, pct: 95, vol: 0.60, metconDur: 8,  z2Factor: 1.00, phase: 'test' }
];

const CYCLE_PROFILES = {
  1: { name: 'Cicle 1 · Base Estructural i Força', focus: 'Tècnica olímpica i força màxima/submàxima', olyFactor: 1.00, strFactor: 1.00, metconLoadFactor: 0.72, z2MinBase: 45, z2Phase: 'base', runPaceHint: 'Ritme aeròbic còmode (Z2)', primarySquat: 'Back Squat', primaryHinge: 'Deadlift', primaryPush: 'Bench Press', primaryPull: 'Weighted Pull-Up', primaryOly: 'Snatch', secondaryOly: 'Clean & Jerk', accessoryPool: ['RDL', 'Bench Press', 'Front Rack Reverse Lunges', 'Good Morning', 'Plank', 'Single-Leg Deadlift (2 KB)', 'DB Bench Press', 'Alternating Stationary Lunges', 'Weighted Sit-Ups', 'Side Plank'], metconBias: ['medium', 'short', 'strength-endurance', 'short', 'medium', 'long', 'short', 'short', 'medium', 'long', 'strength-endurance', 'benchmark'] },
  2: { name: 'Cicle 2 · Motor Aeròbic i Zona 2', focus: 'Capacitat aeròbica i motor monoestructural', olyFactor: 0.95, strFactor: 0.98, metconLoadFactor: 0.75, z2MinBase: 55, z2Phase: 'aerobic', runPaceHint: 'Ritme sostingut Z2 / 10K +25-35s/km', primarySquat: 'Front Squat', primaryHinge: 'Pause Deadlift', primaryPush: 'Push Press', primaryPull: 'Weighted Pull-Up', primaryOly: 'Power Clean', secondaryOly: 'Power Snatch', accessoryPool: ['Hip Thrust', 'DB Bench Press', 'Bulgarian Split Squat', 'Back Extension', 'Side Plank', 'RDL lleuger', 'Incline Bench Press', 'Step-Ups', 'Reverse Hyper', 'Pallof Press'], metconBias: ['long', 'medium', 'strength-endurance', 'short', 'long', 'long', 'medium', 'short', 'long', 'long', 'medium', 'benchmark'] },
  3: { name: 'Cicle 3 · Llindar Lactàtic i Densitat', focus: 'Intensitat sota fatiga i llindar aeròbic-anaeròbic', olyFactor: 0.97, strFactor: 1.02, metconLoadFactor: 0.78, z2MinBase: 50, z2Phase: 'threshold', runPaceHint: 'Ritme llindar / 10K objectiu', primarySquat: 'Front Squat', primaryHinge: 'Deficit Deadlift', primaryPush: 'Push Press', primaryPull: 'Barbell Row', primaryOly: 'Power Snatch', secondaryOly: 'Power Clean', accessoryPool: ['Deficit RDL', 'Incline Bench Press', 'Step-Ups', 'Reverse Hyper', 'Pallof Press', 'Pause RDL', 'Close-Grip Bench Press', 'Pistol Squat', 'Glute Bridge', 'Dead Bug'], metconBias: ['sprint', 'medium', 'long', 'sprint', 'short', 'long', 'sprint', 'medium', 'long', 'sprint', 'medium', 'benchmark'] },
  4: { name: 'Cicle 4 · Potència i Transferència', focus: 'Velocitat de producció de força i potència explosiva', olyFactor: 1.03, strFactor: 1.04, metconLoadFactor: 0.80, z2MinBase: 45, z2Phase: 'power', runPaceHint: 'Ritme 5K-10K en trams curts', primarySquat: 'Box Squat', primaryHinge: 'Speed Deadlift', primaryPush: 'Push Jerk', primaryPull: 'Weighted Pull-Up', primaryOly: 'Power Clean', secondaryOly: 'Power Snatch', accessoryPool: ['Pause RDL', 'Close-Grip Bench Press', 'Pistol Squat', 'Glute Bridge', 'Dead Bug', 'RDL explosiu', 'DB Bench Press', 'Walking Lunges', 'Hip Thrust pesat', 'Hollow Hold'], metconBias: ['sprint', 'short', 'medium', 'sprint', 'short', 'medium', 'sprint', 'short', 'medium', 'sprint', 'short', 'benchmark'] },
  5: { name: 'Cicle 5 · Pic i Consolidació', focus: 'Consolidació de marques i eficiència energètica', olyFactor: 1.05, strFactor: 1.05, metconLoadFactor: 0.80, z2MinBase: 40, z2Phase: 'peak', runPaceHint: 'Ritme objectiu controlat + neteja Z2', primarySquat: 'Back Squat', primaryHinge: 'Deadlift', primaryPush: 'Split Jerk', primaryPull: 'Weighted Pull-Up', primaryOly: 'Snatch', secondaryOly: 'Clean & Jerk', accessoryPool: ['RDL pesat', 'DB Bench Press pesat', 'Walking Lunges', 'Hip Thrust pesat', 'Hollow Hold', 'Good Morning', 'Incline Bench Press', 'Bulgarian Split Squat', 'Back Extension', 'Weighted Sit-Ups'], metconBias: ['medium', 'short', 'long', 'medium', 'short', 'long', 'medium', 'short', 'long', 'medium', 'short', 'benchmark'] }
};

