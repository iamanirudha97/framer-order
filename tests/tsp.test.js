import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDistanceMatrix, meanAbsDiff } from '../src/distance.js';
import { centerBrightness, computeEdgeMap } from '../src/features.js';
import { pathCost, solveOpenTsp, twoOptOpenPath } from '../src/tsp.js';

test('meanAbsDiff computes L1 pixel difference', () => {
  const a = new Uint8Array([10, 20, 30, 40]);
  const b = new Uint8Array([10, 25, 20, 40]);
  assert.equal(meanAbsDiff(a, b), (0 + 5 + 10 + 0) / 4);
});

test('centerBrightness and computeEdgeMap ignore uniform brightness shifts', () => {
  const frameA = new Uint8Array([10, 20, 30, 50, 60, 70, 90, 100, 110, 20, 30, 40]);
  const frameB = new Uint8Array(frameA.map((v) => v + 40));

  assert.equal(meanAbsDiff(centerBrightness(frameA), centerBrightness(frameB)), 0);
  assert.equal(meanAbsDiff(computeEdgeMap(frameA, 2), computeEdgeMap(frameB, 2)), 0);
});

test('solveOpenTsp recovers a 1D line ordering up to reversal', () => {
  // Points at positions [0, 3, 1, 4, 2] on a line -> true order is [0, 2, 4, 1, 3] or reverse.
  const coords = [0, 3, 1, 4, 2];
  const n = coords.length;
  const dist = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      dist[i * n + j] = Math.abs(coords[i] - coords[j]);
    }
  }

  const order = solveOpenTsp(dist, n);
  assert.equal(pathCost(order, dist, n), 4);
  const forward = JSON.stringify([0, 2, 4, 1, 3]);
  const backward = JSON.stringify([3, 1, 4, 2, 0]);
  assert.ok(
    JSON.stringify(order) === forward || JSON.stringify(order) === backward,
    `Unexpected order: ${order}`
  );
});

test('twoOptOpenPath untangles a crossed open path', () => {
  const coords = [0, 1, 2, 3, 4];
  const n = coords.length;
  const dist = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      dist[i * n + j] = Math.abs(coords[i] - coords[j]);
    }
  }

  const tangled = [0, 3, 2, 1, 4];
  twoOptOpenPath(tangled, dist, n);
  assert.equal(pathCost(tangled, dist, n), 4);
});

test('buildDistanceMatrix is symmetric with zero diagonal', () => {
  const makeFeature = (val) => ({
    centered: new Float32Array([val, val, val]),
    edges: new Float32Array([val]),
  });
  const features = [makeFeature(0), makeFeature(10), makeFeature(30)];
  const dist = buildDistanceMatrix(features);
  assert.equal(dist[0], 0);
  assert.equal(dist[4], 0);
  assert.equal(dist[8], 0);
  assert.equal(dist[1], dist[3]);
  assert.equal(dist[2], dist[6]);
  assert.equal(dist[5], dist[7]);
});
