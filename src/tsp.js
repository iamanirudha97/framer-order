/**
 * Compute total open-path cost for an ordering `path` given flat N x N `dist`.
 *
 * @param {number[]} path
 * @param {Float64Array} dist
 * @param {number} n
 * @returns {number}
 */
export function pathCost(path, dist, n) {
  let total = 0;
  for (let k = 0; k < path.length - 1; k++) {
    total += dist[path[k] * n + path[k + 1]];
  }
  return total;
}

/**
 * Greedy nearest-neighbor open path starting at `start`.
 *
 * @param {number} start
 * @param {Float64Array} dist
 * @param {number} n
 * @returns {number[]}
 */
export function nearestNeighborPath(start, dist, n) {
  const visited = new Uint8Array(n);
  const path = new Array(n);
  let curr = start;
  visited[curr] = 1;
  path[0] = curr;

  for (let step = 1; step < n; step++) {
    let bestNext = -1;
    let bestDist = Infinity;
    const rowOffset = curr * n;

    for (let cand = 0; cand < n; cand++) {
      if (visited[cand]) continue;
      const d = dist[rowOffset + cand];
      if (d < bestDist) {
        bestDist = d;
        bestNext = cand;
      }
    }

    visited[bestNext] = 1;
    path[step] = bestNext;
    curr = bestNext;
  }

  return path;
}

/**
 * Reverse `path[i..j]` in place.
 *
 * @param {number[]} path
 * @param {number} i
 * @param {number} j
 */
function reverseSegment(path, i, j) {
  while (i < j) {
    const tmp = path[i];
    path[i] = path[j];
    path[j] = tmp;
    i++;
    j--;
  }
}

/**
 * Improve an open Hamiltonian path in place using 2-opt local search.
 * Reversing segment [i..j] removes edges (i-1, i) and (j, j+1) (when present)
 * and replaces them with (i-1, j) and (i, j+1).
 *
 * @param {number[]} path
 * @param {Float64Array} dist
 * @param {number} n
 * @param {number} [maxPasses=50]
 * @returns {number[]}
 */
export function twoOptOpenPath(path, dist, n, maxPasses = 50) {
  if (n < 3) return path;

  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;

    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        // Reversing the entire path [0..n-1] doesn't change its undirected cost.
        if (i === 0 && j === n - 1) continue;

        const a = i > 0 ? path[i - 1] : -1;
        const b = path[i];
        const c = path[j];
        const d = j < n - 1 ? path[j + 1] : -1;

        const oldCost =
          (a !== -1 ? dist[a * n + b] : 0) +
          (d !== -1 ? dist[c * n + d] : 0);
        const newCost =
          (a !== -1 ? dist[a * n + c] : 0) +
          (d !== -1 ? dist[b * n + d] : 0);

        if (newCost + 1e-9 < oldCost) {
          reverseSegment(path, i, j);
          improved = true;
        }
      }
    }

    if (!improved) break;
  }

  return path;
}

/**
 * Solve open-loop TSP using multi-start nearest neighbor + 2-opt refinement.
 *
 * @param {Float64Array} dist
 * @param {number} n
 * @returns {number[]}
 */
export function solveOpenTsp(dist, n) {
  if (n <= 1) return n === 1 ? [0] : [];

  // For larger N, sample evenly spaced starts so runtime stays bounded.
  const maxStarts = Math.min(n, 40);
  const step = Math.max(1, Math.floor(n / maxStarts));

  let bestPath = null;
  let bestCost = Infinity;

  for (let start = 0; start < n; start += step) {
    const candidate = twoOptOpenPath(nearestNeighborPath(start, dist, n), dist, n);
    const cost = pathCost(candidate, dist, n);
    if (cost < bestCost) {
      bestCost = cost;
      bestPath = candidate;
    }
  }

  return bestPath;
}
