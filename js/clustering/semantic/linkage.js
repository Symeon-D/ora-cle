// clustering/semantic/linkage.js: Complete-linkage hierarchical clustering on a similarity matrix. No DOM access.

// Complete-linkage hierarchical clustering — threshold is DISTANCE (1-sim), matching R's hclust+cutree.
// Complete linkage: distance between clusters = MAX distance between members = 1 - MIN similarity between members.
// The cluster-to-cluster distances are kept in a matrix and updated on every merge (max of the two merged rows),
// which gives the same merges, in the same order and with the same tie-breaking, as recomputing them from the
// members every time, but is much faster for large tables.
export function hierarchicalCluster(simMatrix, distThreshold) {
  const n = simMatrix.length;
  const clusters = Array.from({length:n},(_,i)=>[i]);
  const D = simMatrix.map(row => row.map(s => 1 - s));
  while (true) {
    let bestDist=Infinity, bestI=-1, bestJ=-1;
    const m = clusters.length;
    for (let i=0;i<m;i++) {
      const Di = D[i];
      for (let j=i+1;j<m;j++) {
        if (Di[j]<bestDist) { bestDist=Di[j]; bestI=i; bestJ=j; }
      }
    }
    // merge if distance <= threshold (same as R cutree h=threshold)
    if (bestDist>distThreshold||bestI===-1) break;
    clusters[bestI]=clusters[bestI].concat(clusters[bestJ]);
    for (let k=0;k<m;k++) {
      if (k===bestI || k===bestJ) continue;
      const d = Math.max(D[bestI][k], D[bestJ][k]);
      D[bestI][k] = d; D[k][bestI] = d;
    }
    clusters.splice(bestJ,1);
    D.splice(bestJ,1);
    for (const row of D) row.splice(bestJ,1);
  }
  const assignment=new Array(n);
  clusters.forEach((members,ci)=>members.forEach(idx=>{assignment[idx]=ci;}));
  return assignment;
}
