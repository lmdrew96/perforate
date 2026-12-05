// Copied verbatim from LoomSeed (src/techniques/rd.ts). Keep in step with LoomSeed so originals match.
// Ported from the Procgen Technique Lab.
import { mulberry32 } from './shared';
import type { Params, Technique } from './types';

// Gray-Scott reaction-diffusion: two chemicals, one feeding, one eating it.
function generate(P: Params, W: number, H: number, seed: number) {
  const rng = mulberry32(seed), n = W * H;
  let A = new Float32Array(n).fill(1), B = new Float32Array(n);
  let A2 = new Float32Array(n), B2 = new Float32Array(n);
  const put = (cx: number, cy: number, r: number) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue;
      const i = ((y + H) % H) * W + ((x + W) % W); B[i] = 1; A[i] = 0.5;
    }
  };
  const r = P.seedSize;
  if (P.start === 'ring') {
    const R = Math.min(W, H) * 0.3;
    for (let k = 0; k < P.seeds; k++) { const a = k / P.seeds * Math.PI * 2; put(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R, r); }
  } else if (P.start === 'line') {
    for (let k = 0; k < P.seeds; k++) put((k + 0.5) / P.seeds * W, H / 2 + (rng() - 0.5) * H * 0.1, r);
  } else {
    for (let k = 0; k < P.seeds; k++) put(rng() * W, rng() * H, r * (0.6 + rng() * 0.8));
  }
  for (let i = 0; i < n; i++) if (rng() < 0.002) B[i] = 1;
  const L = new Int32Array(W), R = new Int32Array(W), U = new Int32Array(H), D = new Int32Array(H);
  for (let x = 0; x < W; x++) { L[x] = (x - 1 + W) % W; R[x] = (x + 1) % W; }
  for (let y = 0; y < H; y++) { U[y] = ((y - 1 + H) % H) * W; D[y] = ((y + 1) % H) * W; }
  const s = P.stretch, wh = 0.2 * (1 + s), wv = 0.2 * (1 - s), wd = 0.05;
  const F = P.feed, K = P.kill, Db = P.db;
  for (let it = 0; it < P.steps; it++) {
    for (let y = 0; y < H; y++) {
      const row = y * W, up = U[y], dn = D[y];
      for (let x = 0; x < W; x++) {
        const i = row + x, l = L[x], rr = R[x];
        const a = A[i], b = B[i];
        const la = -a + wh * (A[row + l] + A[row + rr]) + wv * (A[up + x] + A[dn + x]) + wd * (A[up + l] + A[up + rr] + A[dn + l] + A[dn + rr]);
        const lb = -b + wh * (B[row + l] + B[row + rr]) + wv * (B[up + x] + B[dn + x]) + wd * (B[up + l] + B[up + rr] + B[dn + l] + B[dn + rr]);
        const abb = a * b * b;
        A2[i] = a + la - abb + F * (1 - a);
        B2[i] = b + Db * lb + abb - (K + F) * b;
      }
    }
    let t = A; A = A2; A2 = t; t = B; B = B2; B2 = t;
  }
  let mx = 0; for (let i = 0; i < n; i++) if (B[i] > mx) mx = B[i];
  const field = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = mx > 0 ? B[i] / mx : 0;
    if (P.invert) v = 1 - v;
    field[i] = Math.pow(Math.max(0, v), P.contrast);
  }
  return { field, note: mx < 0.05 ? 'It died out. Try more seeds, or nudge feed or kill.' : '' };
}
export const technique: Technique = {
  id: 'rd', num: 3, title: 'Reaction-diffusion', heavy: true, seed: 3141,
  blurb: 'Two make-believe chemicals spread across the card. One is fed in everywhere, the other eats it to make more of itself and slowly dies off. Two numbers, feed and kill, decide whether you get coral, fingerprints, spots that split like cells, or worms.',
  palette: 'Aegean Rush',
  px: { def: 150, min: 72, max: 220, step: 6 },
  presets: [
    { label: 'Coral', v: { feed: 0.0545, kill: 0.062, steps: 4000, start: 'scatter', seeds: 10, stretch: 0 } },
    { label: 'Fingerprint', v: { feed: 0.037, kill: 0.06, steps: 5000, start: 'scatter', seeds: 14, stretch: 0 } },
    { label: 'Cell division', v: { feed: 0.0367, kill: 0.0649, steps: 5000, start: 'scatter', seeds: 8, stretch: 0 } },
    { label: 'Maze', v: { feed: 0.029, kill: 0.057, steps: 5000, start: 'scatter', seeds: 12, stretch: 0 } },
    { label: 'Worms', v: { feed: 0.078, kill: 0.061, steps: 4000, start: 'scatter', seeds: 16, stretch: 0 } },
    { label: 'Bubbles', v: { feed: 0.098, kill: 0.0555, steps: 3000, start: 'scatter', seeds: 12, stretch: 0 } },
    { label: 'Wood grain', v: { feed: 0.037, kill: 0.06, steps: 5000, start: 'scatter', seeds: 14, stretch: 0.6 } }
  ],
  choices: [
    { key: 'start', label: 'Start from', def: 'scatter', opts: [['scatter', 'Scattered drops'], ['ring', 'A ring'], ['line', 'A line']] }
  ],
  toggles: [{ key: 'invert', label: 'Invert', def: false }],
  dials: [
    { key: 'feed', label: 'Feed', min: 0.01, max: 0.1, step: 0.0005, def: 0.0545, fmt: (n: number) => n.toFixed(4) },
    { key: 'kill', label: 'Kill', min: 0.045, max: 0.07, step: 0.0005, def: 0.062, fmt: (n: number) => n.toFixed(4) },
    { key: 'steps', label: 'Growing time', min: 200, max: 9000, step: 100, def: 4000, fmt: (n: number) => n + ' steps' },
    { key: 'seeds', label: 'Starting drops', min: 1, max: 40, step: 1, def: 10, fmt: (n: number) => String(n) },
    { key: 'seedSize', label: 'Drop size', min: 1, max: 12, step: 0.5, def: 3, fmt: (n: number) => n + ' px' },
    { key: 'stretch', label: 'Stretch sideways', min: -0.8, max: 0.8, step: 0.05, def: 0, fmt: (n: number) => n.toFixed(2) },
    { key: 'db', label: 'Spread of the eater', min: 0.3, max: 0.6, step: 0.01, def: 0.5, fmt: (n: number) => n.toFixed(2) },
    { key: 'contrast', label: 'Edge softness', min: 0.3, max: 3, step: 0.05, def: 1, fmt: (n: number) => n.toFixed(2) }
  ],
  generate
};
