// io/formats/string.js: STRING enrichment table from the API (/api/tsv/enrichment), tab separated.
// Fields (STRING API page): category, term, number_of_genes, number_of_genes_in_background, ncbiTaxonId,
// inputGenes, preferredNames, p_value, fdr, description  (+ strength, signal with add_scores=1).
// STRING does not report the size of the input list. No DOM access.
import { nlog10, num, splitGenes } from './util.js';

export function normaliseString(obj, n) {
  const fdr = num(obj['fdr']);
  n.term_id           = obj['term'] || '';
  n.term_name         = obj['description'] || obj['term'] || '';
  n.p_value           = Number.isFinite(fdr) ? fdr : 0;
  n['-log10(padj)']   = nlog10(fdr);
  n.intersection_size = num(obj['number_of_genes']) || 0;
  n.term_size         = num(obj['number_of_genes_in_background']) || 0;
  n.query_size        = 0;                               // not reported: estimated by parseFileText
  // strength = log10(observed / expected) (STRING), only present with add_scores=1
  const strength = num(obj['strength']);
  n['log2(Fold_Enrichment)'] = Number.isFinite(strength) ? strength * Math.log2(10) : 0;
  n.group_name        = obj['category'] || 'All';
  n.genes             = splitGenes(obj['preferredNames'] || obj['inputGenes']);
}
