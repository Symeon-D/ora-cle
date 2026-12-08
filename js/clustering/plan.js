// clustering/plan.js: Decides which similarity applies to which rows and groups them. No DOM access.
//
//   Wang / Resnik / Lin / Rel / Jiang  GO semantic similarity; rows without a GO ID in the DAG (or IC value) stay ungrouped.
//   Overlap                            Jaccard overlap of the gene lists; rows without genes stay ungrouped.
//   Auto                               rows with a GO ID in the DAG -> Wang; the other rows with genes -> Overlap.
// All use complete-linkage clustering cut at a distance (1 - similarity), see semantic/linkage.js.
import { computeJaccardMatrix } from './overlap/jaccard.js';
import { hierarchicalCluster } from './semantic/linkage.js';
import { computeSimilarityMatrix } from './semantic/matrix.js';

export const SEMANTIC_METHODS = ['Wang', 'Resnik', 'Lin', 'Rel', 'Jiang'];
export const NO_GO_METHODS = ['Overlap'];

const hasGenes = d => Array.isArray(d.genes) && d.genes.length > 0;
const inDag = (d, dag) => !!(d.term_id && dag && dag[d.term_id]);

// Group `rows` into clusters with the given similarity matrix builder.
function groupRows(rows, simMatrix, threshold) {
  const sim = simMatrix.map(r => r.map(x => (isNaN(x) ? 0 : x)));     // terms that could not be compared
  const assignment = hierarchicalCluster(sim, threshold);
  const groups = Array.from({ length: Math.max(...assignment) + 1 }, () => []);
  rows.forEach((d, i) => groups[assignment[i]].push(d));
  return groups;
}

// rows: panel rows after filtering. opts: { method, threshold, dag, ic }.
// Returns { error } or { clusters: [{ rows, kind }], ungrouped: [rows], counts: { semantic, overlap } }.
export function computeClusters(rows, { method, threshold, dag, ic }) {
  const isSemantic = SEMANTIC_METHODS.includes(method);
  const auto = method === 'Auto';
  const needsIC = isSemantic && method !== 'Wang';
  const clusters = [], used = new Set();

  // semantic part
  if (isSemantic || auto) {
    const valid = rows.filter(d => inDag(d, dag) && (!needsIC || ic[d.term_id] !== undefined));
    if (valid.length >= 2) {
      const sim = computeSimilarityMatrix(valid.map(d => d.term_id), dag, ic || {}, auto ? 'Wang' : method);
      groupRows(valid, sim, threshold).forEach(g => clusters.push({ rows: g, kind: 'semantic' }));
      valid.forEach(d => used.add(d));
    } else if (isSemantic) {
      return { error: `Need ≥2 terms with GO IDs in DAG! Found ${valid.length}.` };
    }
  }

  // overlap part
  if (method === 'Overlap' || auto) {
    const valid = rows.filter(d => !used.has(d) && hasGenes(d));
    if (valid.length >= 2) {
      groupRows(valid, computeJaccardMatrix(valid.map(d => d.genes)), threshold)
        .forEach(g => clusters.push({ rows: g, kind: 'overlap' }));
      valid.forEach(d => used.add(d));
    } else if (method === 'Overlap') {
      return { error: `Need ≥2 terms with gene lists. Found ${valid.length}.` };
    }
  }

  if (!clusters.length) return { error: 'Need ≥2 terms with GO IDs or gene lists to cluster.' };
  const count = k => clusters.filter(c => c.kind === k).reduce((s, c) => s + c.rows.length, 0);
  return {
    clusters,
    ungrouped: rows.filter(d => !used.has(d)),
    counts: { semantic: count('semantic'), overlap: count('overlap') }
  };
}
