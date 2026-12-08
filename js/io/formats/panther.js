// io/formats/panther.js: PANTHER overrepresentation test result file (tab separated).
// Layout (checked on two real PANTHER files): some blank lines, metadata lines "Key:<tab>value", then
//   <annotation set> | <species> - REFLIST (N) | upload_1 (n) | upload_1 (expected) | upload_1 (over/under) |
//   upload_1 (fold Enrichment) | upload_1 (raw P-value) | upload_1 (FDR)
// The term is "name (ID)", the fold enrichment can be " > 100" or "< 0.01". There is no gene list. No DOM access.
import { log2pos, nlog10, num, splitTermId } from './util.js';

export const isPantherHeader = line => /\(raw p-value\)/i.test(line) && /\(fdr\)/i.test(line);

export function normalisePanther(obj, n) {
  const keys = Object.keys(obj);
  const find = re => keys.find(k => re.test(k));
  const refKey = find(/REFLIST/i), upKey = keys[2];
  const foldKey = find(/fold enrichment/i), fdrKey = find(/\(fdr\)/i), ouKey = find(/over\/under/i);
  const count = key => { const m = String(key || '').match(/\((\d+)\)\s*$/); return m ? +m[1] : 0; };
  const t = splitTermId(obj[keys[0]]);
  const fdr = num(obj[fdrKey]);
  n.term_id           = t.id;
  n.term_name         = t.name;
  n.p_value           = Number.isFinite(fdr) ? fdr : 0;
  n['-log10(padj)']   = nlog10(fdr);
  n.term_size         = num(obj[refKey]) || 0;
  n.intersection_size = num(obj[upKey]) || 0;
  n.query_size        = count(upKey);                    // "upload_1 (36)"
  n['log2(Fold_Enrichment)'] = log2pos(num(obj[foldKey]));
  n.group_name        = 'All';
  n.genes             = [];
  n._underRepresented = String(obj[ouKey] || '').trim() === '-';
  n._effectiveDomain  = count(refKey);
  if (!Number.isFinite(fdr)) n.term_name = '';          // unusable row, dropped by the caller
}
