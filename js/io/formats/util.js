// io/formats/util.js: Helpers shared by the raw-export parsers. No DOM access.

// Header text -> comparison key: lower case, letters and digits only ("Adjusted p-value" -> "adjustedpvalue").
export const normKey = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Row object keyed by normalised header. When two headers collapse to one key the first one wins.
export function keyed(obj) {
  const k = {};
  for (const h of Object.keys(obj)) { const nk = normKey(h); if (!(nk in k)) k[nk] = obj[h]; }
  return k;
}

// Number from export text. Handles "1.2E-05", ".00", " > 100" (-> 100, the cap), "< 0.01" (-> 0.01); anything else -> NaN.
export function num(x) {
  if (x === undefined || x === null) return NaN;
  const m = String(x).replace(/,/g, '').match(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}
export const numOr = (x, d = 0) => { const v = num(x); return Number.isFinite(v) ? v : d; };

// -log10 of a p-value, guarded so that 0 does not give Infinity
export const nlog10 = p => (Number.isFinite(p) && p >= 0 ? -Math.log10(Math.max(p, 1e-300)) : 0);

export const log2pos = x => (Number.isFinite(x) && x > 0 ? Math.log2(x) : 0);

export const splitGenes = s => String(s || '').split(/[,;/|\s]+/).map(g => g.trim()).filter(Boolean);

// "response to sucrose (GO:0009744)" -> { name, id }; text without a trailing "(ID)" -> { name: text, id: '' }
export function splitTermId(text) {
  const t = String(text || '').trim();
  const m = t.match(/^(.*?)\s*\(([A-Za-z0-9][A-Za-z0-9:._-]*)\)$/);
  return m && m[1] ? { name: m[1].trim(), id: m[2] } : { name: t, id: '' };
}
