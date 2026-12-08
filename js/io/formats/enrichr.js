// io/formats/enrichr.js: Enrichr results table.
// Web table: Index, Name, P-value, Adjusted p-value, Odds Ratio, Combined score.
// "Export entries to table" / R package enrichR: Term, Overlap ("k/K"), P-value, Adjusted p-value, Old ...,
// Odds Ratio, Combined Score, Genes (";" separated). Headers are compared without case and punctuation.
// Without an Overlap column Enrichr gives no counts; sizes stay 0 and the list size is estimated by parseFileText.
// Odds ratio is not a fold enrichment, so the fold-enrichment column stays 0. No DOM access.
import { keyed, nlog10, num, splitGenes, splitTermId } from './util.js';

export function isEnrichr(keys) {
  return keys.includes('adjustedpvalue') && keys.includes('oddsratio') && keys.includes('combinedscore') &&
         (keys.includes('name') || keys.includes('term'));
}

export function normaliseEnrichr(obj, n) {
  const o = keyed(obj);
  const t = splitTermId(o['term'] || o['name']);
  const padj = num(o['adjustedpvalue']);
  const [k, K] = String(o['overlap'] || '').split('/').map(num);
  n.term_id           = t.id;                            // only GO libraries carry an ID, "name (GO:...)"
  n.term_name         = t.name;
  n.p_value           = Number.isFinite(padj) ? padj : 0;
  n['-log10(padj)']   = nlog10(padj);
  n.genes             = splitGenes(o['genes']);
  n.intersection_size = Number.isFinite(k) ? k : n.genes.length;
  n.term_size         = Number.isFinite(K) ? K : 0;
  n.query_size        = 0;
  n['log2(Fold_Enrichment)'] = 0;
  n.group_name        = 'All';
}
