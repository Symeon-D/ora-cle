import test from 'node:test';
import assert from 'node:assert/strict';
import { hierarchicalCluster } from '../js/clustering/semantic/linkage.js';

// The previous implementation (recomputes the distance from the members at every step), kept as reference.
function reference(simMatrix, distThreshold) {
  const n = simMatrix.length;
  let clusters = Array.from({ length: n }, (_, i) => [i]);
  while (true) {
    let bestDist = Infinity, bestI = -1, bestJ = -1;
    for (let i = 0; i < clusters.length; i++) for (let j = i + 1; j < clusters.length; j++) {
      let minSim = Infinity;
      for (const a of clusters[i]) for (const b of clusters[j]) { const s = simMatrix[a][b]; if (s < minSim) minSim = s; }
      const dist = 1 - minSim;
      if (dist < bestDist) { bestDist = dist; bestI = i; bestJ = j; }
    }
    if (bestDist > distThreshold || bestI === -1) break;
    clusters[bestI] = clusters[bestI].concat(clusters[bestJ]);
    clusters.splice(bestJ, 1);
  }
  const a = new Array(n);
  clusters.forEach((m, ci) => m.forEach(i => { a[i] = ci; }));
  return a;
}

test('linkage gives the same clusters as the reference implementation (random matrices with many ties)', () => {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  for (let trial = 0; trial < 60; trial++) {
    const n = 2 + Math.floor(rnd() * 40);
    const levels = trial % 2 ? 5 : 1000;                 // few levels -> lots of ties
    const sim = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) { sim[i][i] = 1; for (let j = i + 1; j < n; j++) sim[i][j] = sim[j][i] = Math.round(rnd() * levels) / levels; }
    for (const th of [0.3, 0.5, 0.7, 0.95]) assert.deepEqual(hierarchicalCluster(sim, th), reference(sim, th), `trial ${trial} n=${n} th=${th}`);
  }
});

test('linkage handles 0 and 1 terms', () => {
  assert.deepEqual(hierarchicalCluster([], 0.7), []);
  assert.deepEqual(hierarchicalCluster([[1]], 0.7), [0]);
});
