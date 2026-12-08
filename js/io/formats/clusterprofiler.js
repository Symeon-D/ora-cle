// io/formats/clusterprofiler.js: clusterProfiler enrichResult table (write.csv(as.data.frame(x))).
// Columns (clusterProfiler docs): ID, Description, GeneRatio, BgRatio, pvalue, p.adjust, qvalue, geneID, Count
// (+ ONTOLOGY for enrichGO(ont = "ALL")). GeneRatio = "k/n", BgRatio = "K/N", geneID = "A/B/C". No DOM access.
import { log2pos, nlog10, num, splitGenes } from './util.js';

const ratio = s => { const [a, b] = String(s || '').split('/').map(num); return [a, b]; };

export function normaliseClusterProfiler(obj, n) {
  const [k, nq] = ratio(obj['GeneRatio']);
  const [K, N] = ratio(obj['BgRatio']);
  n.term_id           = obj['ID'] || '';
  n.term_name         = obj['Description'] || obj['ID'] || '';
  n.p_value           = Number.isFinite(num(obj['p.adjust'])) ? num(obj['p.adjust']) : 0;
  n['-log10(padj)']   = nlog10(num(obj['p.adjust']));
  n.intersection_size = Number.isFinite(k) ? k : (num(obj['Count']) || 0);
  n.query_size        = Number.isFinite(nq) ? nq : 0;
  n.term_size         = Number.isFinite(K) ? K : 0;
  // fold enrichment = (k/n) / (K/N), as in Pro-teus
  n['log2(Fold_Enrichment)'] = log2pos((k / nq) / (K / N));
  n.group_name        = obj['ONTOLOGY'] || 'All';
  n.genes             = splitGenes(obj['geneID']);
}
