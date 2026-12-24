/* =========================================================
   VOLUME HELPERS
   ========================================================= */
function parseRepsString(s) {
  if (!s) return 0;
  const parts = s.split(/[·+]/).map(p => p.trim()).filter(Boolean);
  let total = 0;
  for (const p of parts) {
    const complex = p.match(/^(\d+)x\(([^)]+)\)$/);
    if (complex) {
      const outer = Number(complex[1]);
      let inner = 0;
      for (const ip of complex[2].split(',')) {
        const m = ip.trim().match(/^(\d+)x(\d+)/);
        if (m) inner += Number(m[1]) * Number(m[2]);
      }
      total += outer * inner;
      continue;
    }
    const m = p.match(/^(\d+)x(\d+)/);
    if (m) total += Number(m[1]) * Number(m[2]);
  }
  if (total === 0 && s.trim().length > 0 && !s.toLowerCase().includes('build')) console.warn('[parseRepsString] Format no reconegut:', s);
  return total;
}
function estimateOlyReps(format) {
  if (!format) return 0;
  const emom = format.match(/EMOM\s*(\d+)\s*min.*?(\d+)\s*rep/i);
  if (emom) return Number(emom[1]) * Number(emom[2]);
  const every = format.match(/Every\s*(\d+)s\s*x\s*(\d+)\s*min.*?(\d+)\s*rep/i);
  if (every) return Math.floor(Number(every[2]) * 60 / Number(every[1])) * Number(every[3]);
  const simple = format.match(/(\d+)x(\d+)\s*@/);
  if (simple) return Number(simple[1]) * Number(simple[2]);
  let total = 0;
  for (const p of format.split(/[·+]/)) { const m = p.match(/(\d+)x(\d+)\s*@/); if (m) total += Number(m[1]) * Number(m[2]); }
  if (total > 0) return total;
  if (format.includes('Build')) return 8;
  return 10;
}
function extractAvgPct(format) {
  const pcts = [...(format.matchAll(/(\d+)-?(\d+)?%/g))].map(m => m[2] ? (Number(m[1])+Number(m[2]))/2 : Number(m[1]));
  return pcts.length === 0 ? 75 : pcts.reduce((a,b) => a+b, 0) / pcts.length;
}
function strengthVolume(repsStr, kg) { return Math.round(parseRepsString(repsStr) * kg); }
function olyVolume(format, pr) { return Math.round(estimateOlyReps(format) * (extractAvgPct(format)/100) * pr); }
function metconVolume(type, durationMin) { return Math.round((METCON_KG_PER_MIN[type] || 200) * durationMin); }

