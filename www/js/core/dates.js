/* =========================================================
   CACHES
   ========================================================= */
const _ctxCache = new Map();
const _shiftCache = new Map();
const _blocksCache = new Map();
const _trainingOrdinalCache = new Map();
function invalidateCaches() { _ctxCache.clear(); _shiftCache.clear(); _blocksCache.clear(); _trainingOrdinalCache.clear(); }

/* =========================================================
   DATE HELPERS
   ========================================================= */
function isValidYMD(ymd) { return typeof ymd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ymd); }
function toYMD(d) { const dt = (d instanceof Date && !isNaN(d)) ? d : new Date(); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`; }
function parseYMD(ymd) { if (!isValidYMD(ymd)) return new Date(); const [y,m,d] = ymd.split('-').map(Number); const dt = new Date(y, m-1, d, 12); return isNaN(dt) ? new Date() : dt; }
function addDaysYMD(ymd, delta) { const dt = parseYMD(ymd); dt.setDate(dt.getDate() + (Number(delta)||0)); return toYMD(dt); }
function diffDaysYMD(a, b) { const diff = Math.round((parseYMD(b) - parseYMD(a)) / 86400000); return Number.isFinite(diff) ? diff : 0; }
function formatDateCatalan(ymd) { return parseYMD(ymd).toLocaleDateString('ca-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
function formatSeconds(sec) { const s = Math.max(0, Math.round(Number(sec)||0)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; }
function hashSeed(...nums) { let h = 2166136261; for (const n of nums) { h ^= (Number(n)|0); h = Math.imul(h, 16777619); } return Math.abs(h); }
function pickFrom(arr, seed) { return (!Array.isArray(arr)||arr.length===0) ? undefined : arr[seed % arr.length]; }

