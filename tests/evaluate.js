import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { loadAllFeatures } from '../src/features.js';
import { buildDistanceMatrix } from '../src/distance.js';
import { solveOpenTsp } from '../src/tsp.js';

const WIDTH = 160;
const HEIGHT = 120;

/**
 * Render a synthetic RGB frame with a gradient background, moving circle, and optional brightness offset.
 */
async function writeFrame(filePath, { cx, cy, brightness = 0 }) {
  const buf = Buffer.alloc(WIDTH * HEIGHT * 3);

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const idx = (y * WIDTH + x) * 3;
      // Textured background so horizontal/vertical motion is visually distinct
      let r = 40 + Math.floor((x / WIDTH) * 120) + brightness;
      let g = 60 + Math.floor((y / HEIGHT) * 100) + brightness;
      let b = 120 + Math.floor(((x + y) / (WIDTH + HEIGHT)) * 80) + brightness;

      // Moving foreground circle
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= 16 * 16) {
        r = 230 + brightness;
        g = 80 + brightness;
        b = 50 + brightness;
      }

      buf[idx] = Math.max(0, Math.min(255, r));
      buf[idx + 1] = Math.max(0, Math.min(255, g));
      buf[idx + 2] = Math.max(0, Math.min(255, b));
    }
  }

  await sharp(buf, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
    .png()
    .toFile(filePath);
}

/**
 * Score predicted order (array of true indices 0..n-1) against true order [0, 1, ..., n-1].
 */
function scoreOrder(predicted) {
  const n = predicted.length;
  let adjacentMatches = 0;
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(predicted[i] - predicted[i + 1]) === 1) {
      adjacentMatches++;
    }
  }

  // Pairwise inversion count (Kendall-like), taking best of forward vs reverse
  const countConcordant = (arr) => {
    let ok = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (arr[i] < arr[j]) ok++;
      }
    }
    return ok;
  };
  const totalPairs = (n * (n - 1)) / 2;
  const forwardOk = countConcordant(predicted);
  const bestOk = Math.max(forwardOk, totalPairs - forwardOk);

  return {
    neighborAccuracy: (adjacentMatches / (n - 1)) * 100,
    sequenceAccuracy: (bestOk / totalPairs) * 100,
    reversed: forwardOk < totalPairs / 2,
  };
}

async function runScenario(name, frameCount, makeParams) {
  const dir = mkdtempSync(path.join(tmpdir(), 'frame-eval-'));
  try {
    const trueNames = [];
    for (let t = 0; t < frameCount; t++) {
      const randName = `${crypto.randomBytes(4).toString('hex')}.png`;
      trueNames.push(randName);
      await writeFrame(path.join(dir, randName), makeParams(t, frameCount));
    }

    // Shuffle list of filenames as our program would see them on disk
    const diskNames = [...trueNames].sort();
    const trueIndexByName = new Map(trueNames.map((n, idx) => [n, idx]));

    const features = await loadAllFeatures(dir, diskNames);
    const dist = buildDistanceMatrix(features);
    const order = solveOpenTsp(dist, diskNames.length);
    const predictedTrueIndices = order.map((i) => trueIndexByName.get(diskNames[i]));

    const scores = scoreOrder(predictedTrueIndices);
    console.log(
      `${name.padEnd(28)} | neighbors: ${scores.neighborAccuracy.toFixed(1)}% | sequence: ${scores.sequenceAccuracy.toFixed(1)}% | dir: ${scores.reversed ? 'reversed' : 'forward'}`
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log('Running synthetic video benchmarks...\n');
await runScenario('1. Smooth diagonal pan', 30, (t, n) => ({
  cx: 20 + (t / (n - 1)) * 120,
  cy: 20 + (t / (n - 1)) * 80,
}));

await runScenario('2. Bouncing (oscillating)', 30, (t, n) => {
  const half = (n - 1) / 2;
  const pos = t <= half ? t / half : (n - 1 - t) / half;
  return { cx: 25 + pos * 110, cy: 60 };
});

await runScenario('3. Motion + brightness pulse', 30, (t, n) => ({
  cx: 20 + (t / (n - 1)) * 120,
  cy: 60,
  brightness: Math.round(Math.sin(t * 1.1) * 35),
}));
