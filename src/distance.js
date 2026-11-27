/**
 * Compute mean absolute difference (L1) between two equal-length numeric arrays.
 *
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {number}
 */
export function meanAbsDiff(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += Math.abs(a[i] - b[i]);
  }
  return sum / a.length;
}

/**
 * Compute combined distance between two frame feature objects.
 *
 * @param {{ centered: Float32Array, edges: Float32Array }} a
 * @param {{ centered: Float32Array, edges: Float32Array }} b
 * @returns {number}
 */
export function frameDistance(a, b) {
  return 0.5 * meanAbsDiff(a.centered, b.centered) + 0.5 * meanAbsDiff(a.edges, b.edges);
}

/**
 * Build a symmetric N x N pairwise distance matrix stored in a flat Float64Array.
 *
 * @param {Array<{ centered: Float32Array, edges: Float32Array }>} features
 * @returns {Float64Array}
 */
export function buildDistanceMatrix(features) {
  const n = features.length;
  const dist = new Float64Array(n * n);

  for (let i = 0; i < n; i++) {
    const fi = features[i];
    for (let j = i + 1; j < n; j++) {
      const d = frameDistance(fi, features[j]);
      dist[i * n + j] = d;
      dist[j * n + i] = d;
    }
  }

  return dist;
}
