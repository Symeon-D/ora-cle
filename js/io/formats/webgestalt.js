// io/formats/webgestalt.js: WebGestalt ORA result table.
// Web table: Gene Set, Description, Size, Expect, Ratio, P Value, FDR.
// WebGestaltR file: geneSet, description, link, size, overlap, expect, enrichmentRatio, pValue, FDR, overlapId, userId.
// Headers are compared without case and punctuation. When there is no overlap column the overlap is
// Ratio x Expect (enrichment ratio = overlap / expect). The list size is not reported (estimated by parseFileText).
// The separator of the gene lists is not documented; any of , ; / | space is accepted. No DOM access.
import { keyed, log2pos, nlog10, num, splitGenes } from './util.js';

export function isWebGestalt(keys) {
  return keys.includes('geneset') && keys.includes('expect') && keys.includes('fdr') && keys.includes('pvalue');
}

export function normaliseWebGestalt(obj, n) {
  const o = keyed(obj);
  const fdr = num(o['fdr']);
  const ratio = num(o['enrichmentratio'] ?? o['ratio']);
  const expect = num(o['expect']);
  const overlap = num(o['overlap']);
  n.term_id           = o['geneset'] || '';
  n.term_name         = o['description'] || o['geneset'] || '';
  n.p_value           = Number.isFinite(fdr) ? fdr : 0;
  n['-log10(padj)']   = nlog10(fdr);
  n.term_size         = num(o['size']) || 0;
  n.intersection_size = Number.isFinite(overlap) ? overlap : Math.round((ratio * expect) || 0);
  n.query_size        = 0;
  n['log2(Fold_Enrichment)'] = log2pos(ratio);
  n.group_name        = 'All';
  n.genes             = splitGenes(o['userid'] || o['overlapid']);
}
