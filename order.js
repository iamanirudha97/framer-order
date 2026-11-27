import { readdirSync } from 'node:fs';
import { loadAllFeatures } from './src/features.js';
import { buildDistanceMatrix } from './src/distance.js';
import { solveOpenTsp } from './src/tsp.js';

const dir = process.argv[2] ?? '/frames';
const filenames = readdirSync(dir)
  .filter((name) => name.toLowerCase().endsWith('.png'))
  .sort();

if (filenames.length <= 1) {
  for (const name of filenames) {
    console.log(name);
  }
  process.exit(0);
}

const features = await loadAllFeatures(dir, filenames);
const dist = buildDistanceMatrix(features);
const order = solveOpenTsp(dist, filenames.length);

for (const idx of order) {
  console.log(filenames[idx]);
}
