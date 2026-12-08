// io/parse.js: File parsing: separator handling, format detection, row normalisation. No DOM access.
import { normaliseGprofiler } from './formats/gprofiler.js';
import { normaliseGenecodis } from './formats/genecodis.js';
import { normaliseNative } from './formats/native.js';
import { normaliseClusterProfiler } from './formats/clusterprofiler.js';
import { isPantherHeader, normalisePanther } from './formats/panther.js';
import { normaliseString } from './formats/string.js';
import { isEnrichr, normaliseEnrichr } from './formats/enrichr.js';
import { isWebGestalt, normaliseWebGestalt } from './formats/webgestalt.js';
import { isReactome, normaliseReactome } from './formats/reactome.js';
import { normKey } from './formats/util.js';

// Raw exports that do not report the size of the submitted list: it is estimated as the largest overlap.
const ESTIMATE_QUERY_SIZE = new Set(['string', 'enrichr', 'webgestalt', 'reactome']);

export function parseLine(line, sep) {
  if (sep !== ',') return line.split('\t');
  const res=[]; let cur='', inQ=false;
  for (const c of line) {
    if (c==='"') inQ=!inQ;
    else if (c===',' && !inQ) { res.push(cur); cur=''; }
    else cur+=c;
  }
  res.push(cur); return res;
}

// ── Universal format detector ─────────────────────────────────────────────────
export function detectFormat(headers) {
  const h = headers.map(x => x.toLowerCase());
  // Native first: has term_name + -log10(padj) — takes priority over anything else
  if (h.includes('term_name') && h.includes('-log10(padj)'))
    return 'native';
  // gProfiler: has the long p-value column name (never present in native)
  if (h.includes('negative_log10_of_adjusted_p_value') ||
      (h.includes('effective_domain_size') && h.includes('source')))
    return 'gprofiler';
  // GeneCodis
  if (h.includes('relative_enrichment') || (h.includes('description') && h.includes('pval_adj')))
    return 'genecodis';
  // Native fallback: has term_name + fold enrichment but maybe different padj column name
  if (h.includes('term_name') && h.includes('log2(fold_enrichment)'))
    return 'native';
  // Raw exports of other enrichment tools
  if (h.includes('generatio') && h.includes('bgratio') && h.includes('p.adjust')) return 'clusterprofiler';
  if (h.includes('number_of_genes_in_background') && h.includes('fdr') && h.includes('term')) return 'string';
  if (isPantherHeader(headers.join('\t'))) return 'panther';
  const nk = headers.map(normKey);
  if (isReactome(nk)) return 'reactome';
  if (isWebGestalt(nk)) return 'webgestalt';
  if (isEnrichr(nk)) return 'enrichr';
  // Unrecognised
  return 'unknown';
}

// Normalise one raw row (header -> string) into the internal row shape.
export function normaliseRow(obj, fmt) {
  const n = {}; // normalised row

  if (fmt === 'gprofiler') {
    normaliseGprofiler(obj, n);
  } else if (fmt === 'genecodis') {
    normaliseGenecodis(obj, n);
  } else if (fmt === 'clusterprofiler') {
    normaliseClusterProfiler(obj, n);
  } else if (fmt === 'panther') {
    normalisePanther(obj, n);
  } else if (fmt === 'string') {
    normaliseString(obj, n);
  } else if (fmt === 'enrichr') {
    normaliseEnrichr(obj, n);
  } else if (fmt === 'webgestalt') {
    normaliseWebGestalt(obj, n);
  } else if (fmt === 'reactome') {
    normaliseReactome(obj, n);
  } else {
    normaliseNative(obj, n);
  }
  // Detect any cluster column (cluster, rrvgo_cluster, part_cluster, etc.)
  const clusterKey = Object.keys(obj).find(k => /cluster/i.test(k));
  if (clusterKey) n._rrvgoCluster = obj[clusterKey].trim();
  return n;
}

export function parseFileText(text) {
  // Strip lines starting with '#' (e.g. g:Profiler metadata headers)
  let lines = text.trim().split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'));
  // PANTHER files start with metadata lines ("Analysis Type:", ...): the table starts at the line with the P-value columns
  const pHead = lines.findIndex(isPantherHeader);
  if (pHead > 0) lines = lines.slice(pHead);
  if (!lines.length) return { data: [], fmt: 'unknown', error: 'The file is empty.' };
  // The header decides the separator, so a tab inside a quoted term name of a CSV does not switch it to TSV
  const sep = lines[0].includes('\t') ? '\t' : ',';
  const headers = parseLine(lines[0], sep).map(h => h.replace(/\r/g,'').replace(/^"|"$/g,'').trim());
  const fmt = detectFormat(headers);
  if (fmt === 'unknown') return { data: [], fmt: 'unknown', error: `Unrecognised file format — see supported formats above. Detected columns: ${headers.slice(0,6).join(', ')}…` };

  const data = lines.slice(1).map(line => {
    const vals = parseLine(line, sep);
    const obj = {};
    headers.forEach((h,i) => { obj[h] = (vals[i]||'').replace(/\r/g,'').replace(/^"|"$/g,'').trim(); });
    return normaliseRow(obj, fmt);
  }).filter(d => d.term_name && !d._underRepresented);   // PANTHER also lists under-represented terms ("-")

  if (ESTIMATE_QUERY_SIZE.has(fmt) && data.length) {
    // lower bound of the list size: the largest overlap, or the number of distinct genes seen in all terms
    const union = new Set(); data.forEach(d => d.genes.forEach(g => union.add(g)));
    const q = Math.max(1, union.size, ...data.map(d => d.intersection_size));
    data.forEach(d => { d.query_size = q; d._querySizeEstimated = true; });
  }

  const hasCluster = data.some(d => d._rrvgoCluster !== undefined);
  return { data, fmt, hasCluster };
}
