# Notes

## Approach
1. **Frame features (`src/features.js`):** Each PNG is decoded with `sharp`, standardized to sRGB (no alpha), resized to a `64×64` thumbnail, and lightly blurred (`0.8`) to reduce compression noise and single-pixel jitter.
   - To handle exposure/lighting changes, we subtract each frame's overall mean brightness (`centerBrightness`) and also compute a simple horizontal/vertical edge map (`computeEdgeMap`).
2. **Pairwise distance (`src/distance.js`):** We build an `N × N` symmetric distance matrix blending `0.5 × L1(centered)` + `0.5 × L1(edges)`.
3. **Ordering (`src/tsp.js`):** We treat frame ordering as an open-loop Traveling Salesperson Problem: multi-start greedy Nearest-Neighbor followed by 2-opt segment-reversal refinement.

## What I tried & observed
- **Raw pixel L1 baseline:** Scored 100% on smooth continuous motion, but dropped to 13.8% neighbor accuracy when overall scene brightness pulsed.
- **Adding brightness-centering + edge maps:** Improved the brightness-pulsing benchmark from 13.8% to 100.0% neighbor accuracy while keeping smooth motion at 100.0% and ordering `examples/digits` (`1 → 2 → 3 → 4 → 5`).

## Where it still goes wrong
- **Forward vs. reverse direction:** Pairwise similarity is symmetric, so `1 → N` and `N → 1` have the exact same path cost. Without motion/physics cues (e.g., gravity or dispersion), the global direction is effectively a coin flip.
- **Oscillating / periodic motion:** When an object moves back and forth through the same positions (e.g., bouncing), frames from the outbound and return trips look nearly identical, causing the chain to jump between trips (~21% neighbor accuracy in our bouncing benchmark). A second-order velocity/momentum term would help here.
- **Hard scene cuts & static frames:** Multi-shot videos or long runs of identical frames can be interleaved or arbitrarily ordered within static segments.
- **Large frame counts:** Pairwise comparison is `O(N²)`, which is fast for hundreds of frames on CPU but would slow down for tens of thousands of frames without approximate nearest neighbors.
