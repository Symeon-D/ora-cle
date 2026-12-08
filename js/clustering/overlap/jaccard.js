// clustering/overlap/jaccard.js: Pairwise Jaccard similarity of gene lists. No DOM access.
// Used for terms that have no GO ID (KEGG, Reactome, MSigDB, ...) but carry the genes they matched.

export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let inter = 0;
  for (const g of small) if (large.has(g)) inter++;
  return inter / (a.size + b.size - inter);
}

// geneLists: array of string arrays. Returns an n x n similarity matrix with 1 on the diagonal.
export function computeJaccardMatrix(geneLists) {
  const sets = geneLists.map(l => new Set(l));
  const n = sets.length;
  const sim = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    sim[i][i] = 1;
    for (let j = i + 1; j < n; j++) sim[i][j] = sim[j][i] = jaccard(sets[i], sets[j]);
  }
  return sim;
}
