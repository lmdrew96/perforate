// Copied verbatim from LoomSeed (src/techniques/julia.ts). Keep in step with LoomSeed so originals match.
// Julia sets: every pixel is a starting point z, and z → zⁿ + c runs until it
// flies off or the detail budget runs out. c picks the shape.
import { mulberry32 } from './shared';
import type { Params, Technique } from './types';

const BAIL = 256; // escape radius squared; a big one keeps the bands smooth

function generate(P: Params, W: number, H: number, seed: number) {
  // A Julia set has no randomness of its own; the seed nudges c by up to Drift.
  const rng = mulberry32(seed);
  const cr = P.cr + (rng() * 2 - 1) * P.drift, ci = P.ci + (rng() * 2 - 1) * P.drift;
  const n = Math.round(P.power), iter = Math.round(P.iter);
  const span = 3 / P.zoom, step = span / H; // complex units per pixel
  const rot = P.rot * Math.PI / 180, cos = Math.cos(rot), sin = Math.sin(rot);
  const logN = Math.log(n), trap = P.trap, N = W * H;
  // Pass 1 takes a raw value for each pixel; pass 2 turns them into threads.
  const raw = new Float32Array(N), isIn = new Uint8Array(N);
  let inside = 0, lo = Infinity, hi = -Infinity;

  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const sx = (px - W / 2 + 0.5) * step, sy = (py - H / 2 + 0.5) * step;
    let zr = sx * cos - sy * sin, zi = sx * sin + sy * cos;
    let k = 0, r2 = zr * zr + zi * zi, near = Infinity;
    for (; k < iter && r2 < BAIL; k++) {
      // zⁿ by repeated multiplication (n is 2–5)
      let ar = zr, ai = zi;
      for (let p = 1; p < n; p++) { const t = ar * zr - ai * zi; ai = ar * zi + ai * zr; ar = t; }
      zr = ar + cr; zi = ai + ci;
      r2 = zr * zr + zi * zi;
      if (r2 < near) near = r2;
    }
    const i = py * W + px, escaped = r2 >= BAIL;
    if (!escaped) { isIn[i] = 1; inside++; }
    if (P.colorBy === 'trap') {
      // How close the orbit ever came to 0: petals and rings, inside and out.
      raw[i] = Math.max(0, 1 - Math.sqrt(near) / trap);
    } else if (escaped && P.colorBy === 'angle') {
      // Which way z was heading when it left: splits the bands into tiles.
      raw[i] = (Math.atan2(zi, zr) + Math.PI) / (2 * Math.PI);
    } else if (escaped) {
      // Smooth escape time on a log scale, so the set's edge gets the most threads.
      const l = Math.log(1 + Math.max(0, k + 1 - Math.log(Math.log(r2) / 2) / logN));
      raw[i] = l; if (l < lo) lo = l; if (l > hi) hi = l;
    }
  }

  // Escape speed is stretched to this frame: the fastest-leaving point gets
  // the background thread, the slowest the top one.
  const range = Math.max(1e-6, hi - lo);
  const field = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (isIn[i] && (P.colorBy !== 'trap' || P.inside === 'background')) { field[i] = P.inside === 'fill' ? 1 : -1; continue; }
    let v = P.colorBy === 'escape' ? (raw[i] - lo) / range : raw[i];
    if (v > 0) {
      v = Math.pow(Math.min(1, v), P.spread);
      if (P.repeat > 1) v = (v * P.repeat) % 1;
      v = Math.max(0.001, v);
    }
    field[i] = v;
  }
  return { field, note: inside === N ? 'Every point stays inside here. Zoom out or move c.' : '' };
}

export const technique: Technique = {
  id: 'julia', num: 1, title: 'Julia sets', heavy: false, seed: 1918,
  blurb: 'Every pixel is a starting point. Square it, add c, repeat: some points spiral off, some never leave. c sets the shape, from rabbits to lightning to dust; Drift lets the seed nudge c so each re-roll is a cousin of the last.',
  palette: 'Sapphire Spark',
  px: { def: 210, min: 72, max: 360, step: 6 },
  presets: [
    { label: 'Douady rabbit', v: { cr: -0.123, ci: 0.745, power: 2, zoom: 1.1, colorBy: 'escape', inside: 'fill', repeat: 1 } },
    { label: 'Dendrite', v: { cr: 0, ci: 1, power: 2, zoom: 1.1, colorBy: 'escape', inside: 'background', repeat: 1 } },
    { label: 'San Marco', v: { cr: -0.75, ci: 0.0, power: 2, zoom: 1.2, colorBy: 'escape', inside: 'fill', repeat: 2 } },
    { label: 'Siegel disk', v: { cr: -0.3905, ci: -0.5868, power: 2, zoom: 1.1, colorBy: 'trap', inside: 'fill', trap: 0.6 } },
    { label: 'Dragon', v: { cr: -0.8, ci: 0.156, power: 2, zoom: 1.2, colorBy: 'escape', inside: 'background', repeat: 3 } },
    { label: 'Spiral galaxy', v: { cr: 0.285, ci: 0.01, power: 2, zoom: 1.3, colorBy: 'escape', inside: 'background', repeat: 1 } },
    { label: 'Three-fold', v: { cr: 0.4, ci: 0.0, power: 3, zoom: 1.1, colorBy: 'angle', inside: 'background', repeat: 1 } },
    { label: 'Dust', v: { cr: 0.36, ci: 0.1, power: 2, zoom: 1.0, colorBy: 'escape', inside: 'background', repeat: 2 } }
  ],
  choices: [
    { key: 'colorBy', label: 'Color climbs by', def: 'escape', opts: [['escape', 'Escape speed'], ['trap', 'Orbit trap'], ['angle', 'Escape angle']] },
    { key: 'inside', label: 'Inside the set', def: 'fill', opts: [['fill', 'Top thread'], ['background', 'Background']] }
  ],
  toggles: [],
  dials: [
    { key: 'cr', label: 'c, real part', min: -1.6, max: 1.6, step: 0.001, def: -0.123, fmt: (n: number) => n.toFixed(3) },
    { key: 'ci', label: 'c, imaginary part', min: -1.6, max: 1.6, step: 0.001, def: 0.745, fmt: (n: number) => n.toFixed(3) + 'i' },
    { key: 'power', label: 'Power', min: 2, max: 5, step: 1, def: 2, fmt: (n: number) => 'z' + ['', '', '²', '³', '⁴', '⁵'][n] },
    { key: 'drift', label: 'Drift', min: 0, max: 0.1, step: 0.001, def: 0.005, fmt: (n: number) => '±' + n.toFixed(3) },
    { key: 'zoom', label: 'Zoom', min: 0.5, max: 8, step: 0.05, def: 1.1, fmt: (n: number) => '×' + n.toFixed(2) },
    { key: 'rot', label: 'Rotation', min: 0, max: 360, step: 1, def: 0, fmt: (n: number) => n + '°' },
    { key: 'iter', label: 'Detail', min: 16, max: 400, step: 4, def: 120, fmt: (n: number) => n + ' rounds' },
    { key: 'spread', label: 'Band spread', min: 0.2, max: 3, step: 0.05, def: 1, fmt: (n: number) => '^' + n.toFixed(2) },
    { key: 'repeat', label: 'Repeat bands', min: 1, max: 8, step: 1, def: 1, fmt: (n: number) => '×' + n },
    { key: 'trap', label: 'Trap size', min: 0.1, max: 2, step: 0.05, def: 0.8, fmt: (n: number) => n.toFixed(2) }
  ],
  generate
};
