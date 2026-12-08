// io/formats/reactome.js: Reactome Analysis Service pathways table (CSV or TSV).
// Columns: Pathway identifier, Pathway name, #Entities found, #Entities total, Entities ratio, Entities pValue,
// Entities FDR, #Reactions found, #Reactions total, Reactions ratio, Species identifier, Species name,
// Submitted entities found, Mapped entities, Found reaction identifiers.
// "Entities ratio" is the share of the pathway in all Reactome entities, not a fold enrichment, and the size of the
// submitted list is not reported: fold enrichment stays 0 and the list size is estimated by parseFileText.
// The separator inside "Submitted entities found" is not documented; any of , ; / | space is accepted. No DOM access.
import { keyed, nlog10, num, splitGenes } from './util.js';

export function isReactome(keys) {
  return keys.includes('pathwayidentifier') && keys.includes('entitiesfdr');
}

export function normaliseReactome(obj, n) {
  const o = keyed(obj);
  const fdr = num(o['entitiesfdr']);
  n.term_id           = o['pathwayidentifier'] || '';
  n.term_name         = o['pathwayname'] || o['pathwayidentifier'] || '';
  n.p_value           = Number.isFinite(fdr) ? fdr : 0;
  n['-log10(padj)']   = nlog10(fdr);
  n.intersection_size = num(o['entitiesfound']) || 0;
  n.term_size         = num(o['entitiestotal']) || 0;
  n.query_size        = 0;
  n['log2(Fold_Enrichment)'] = 0;
  n.group_name        = 'All';
  n.genes             = splitGenes(o['submittedentitiesfound']);
}
