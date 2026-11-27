import path from 'node:path';
import sharp from 'sharp';

const THUMB_SIZE = 64;
const CHANNELS = 3;

/**
 * Subtract overall mean brightness so global exposure/brightness shifts cancel out,
 * while preserving relative color differences (e.g., red vs. green).
 *
 * @param {Uint8Array} raw
 * @returns {Float32Array}
 */
export function centerBrightness(raw) {
  let sum = 0;
  for (let i = 0; i < raw.length; i++) {
    sum += raw[i];
  }
  const mean = sum / raw.length;
  const centered = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    centered[i] = raw[i] - mean;
  }
  return centered;
}

/**
 * Compute simple horizontal + vertical edge magnitudes on a THUMB_SIZE x THUMB_SIZE RGB buffer.
 * Edges are insensitive to uniform lighting changes and highlight object boundaries.
 *
 * @param {Uint8Array} raw
 * @param {number} [size=THUMB_SIZE]
 * @returns {Float32Array}
 */
export function computeEdgeMap(raw, size = THUMB_SIZE) {
  const edges = new Float32Array(size * size);
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const idx = (y * size + x) * CHANNELS;
      const right = idx + CHANNELS;
      const down = idx + size * CHANNELS;

      let grad = 0;
      for (let c = 0; c < CHANNELS; c++) {
        grad += Math.abs(raw[right + c] - raw[idx + c]);
        grad += Math.abs(raw[down + c] - raw[idx + c]);
      }
      edges[y * size + x] = grad / CHANNELS;
    }
  }
  return edges;
}

/**
 * Decode a PNG frame and extract brightness-centered colors + an edge map.
 *
 * @param {string} filePath
 * @returns {Promise<{ centered: Float32Array, edges: Float32Array }>}
 */
export async function extractFrameFeatures(filePath) {
  const { data } = await sharp(filePath)
    .removeAlpha()
    .toColorspace('srgb')
    .resize(THUMB_SIZE, THUMB_SIZE, { fit: 'fill' })
    .blur(0.8)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const raw = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  return {
    centered: centerBrightness(raw),
    edges: computeEdgeMap(raw, THUMB_SIZE),
  };
}

/**
 * Load features for all PNG filenames in `dir` with bounded concurrency.
 *
 * @param {string} dir
 * @param {string[]} filenames
 * @param {number} [concurrency=8]
 * @returns {Promise<Array<{ centered: Float32Array, edges: Float32Array }>>}
 */
export async function loadAllFeatures(dir, filenames, concurrency = 8) {
  const features = new Array(filenames.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < filenames.length) {
      const idx = nextIdx++;
      features[idx] = await extractFrameFeatures(path.join(dir, filenames[idx]));
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, filenames.length) },
    () => worker()
  );
  await Promise.all(workers);
  return features;
}
