// Copied verbatim from LoomSeed (src/techniques/flow.ts). Keep in step with LoomSeed so originals match.
// Ported from the Procgen Technique Lab.
import { mulberry32, makeNoise, fbm } from './shared';
import type { Params, Technique } from './types';

// Every dial added after the first release sits here at the value that draws
// exactly what the first release drew. Recipes saved before these existed
// fall back to these values, so they still look the same.
const NEUTRAL = {
  shape: 'noise', symmetry: 'none', style: 'solid',
  lean: 0, eddies: 0, jitter: 0, weight: 1
};

// Flow field: thousands of specks drift along invisible currents and leave ink behind.
function generate(P: Params, W: number, H: number, seed: number) {
  const rng = mulberry32(seed), noise = makeNoise(mulberry32(seed + 7)), warpN = makeNoise(mulberry32(seed + 13));
  // New features draw from their own random streams, so the original stream
  // (and every old recipe) is untouched when they're off.
  const eddyRng = mulberry32(seed + 21), jitRng = mulberry32(seed + 29);
  const dens = new Float32Array(W * H), dir = new Float32Array(W * H);
  const unit = W / 160, step = P.step * unit, len = Math.round(P.trail);
  const cx = W / 2, cy = H / 2;
  const shape = P.shape ?? NEUTRAL.shape, style = P.style ?? NEUTRAL.style;
  const lean = ((P.lean ?? 0) * Math.PI) / 180, jitter = P.jitter ?? 0;
  const weight = Math.round(P.weight ?? 1);

  // Eddies: little whirlpools scattered over the card, each spinning its own way.
  const eddies: { x: number; y: number; r: number; s: number }[] = [];
  for (let e = 0; e < Math.round(P.eddies ?? 0); e++) {
    eddies.push({ x: eddyRng() * W, y: eddyRng() * H, r: W * (0.06 + eddyRng() * 0.12), s: eddyRng() < 0.5 ? -1 : 1 });
  }

  // Strand weight: a small round brush instead of a single pixel.
  const brush: [number, number][] = [];
  const br = (weight - 1) * 0.5 * unit, R = Math.ceil(br);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= br * br + 0.5) brush.push([dx, dy]);

  // Dashes and dots: how many steps of ink, then how many of gap.
  const gapUnit = Math.max(2, Math.round((3 * unit) / Math.max(step, 1e-6)));
  const inkOn = (s: number) =>
    style === 'dashes' ? Math.floor(s / (gapUnit * 2)) % 2 === 0 :
    style === 'dots' ? s % gapUnit === 0 : true;

  const ages = P.colorBy === 'age' ? new Float32Array(W * H) : null;
  let cols = 0, rows = 0;
  if (P.source === 'grid') { cols = Math.max(1, Math.round(Math.sqrt((P.particles * W) / H))); rows = Math.ceil(P.particles / cols); }

  for (let p = 0; p < P.particles; p++) {
    let x, y, inX = 0, inY = 0, back = false;
    if (P.source === 'left') { x = rng() * W * 0.05; y = rng() * H; }
    else if (P.source === 'center') { const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * Math.min(W, H) * 0.22; x = cx + Math.cos(a) * r; y = cy + Math.sin(a) * r; }
    else if (P.source === 'grid') { x = ((p % cols) + 0.5 + (rng() - 0.5) * 0.3) * (W / cols); y = (Math.floor(p / cols) + 0.5 + (rng() - 0.5) * 0.3) * (H / rows); }
    else if (P.source === 'edges') {
      const t = rng() * 2 * (W + H), o = rng() * 2;
      if (t < W) { x = t; y = o; inY = 1; } else if (t < 2 * W) { x = t - W; y = H - 1 - o; inY = -1; }
      else if (t < 2 * W + H) { x = o; y = t - 2 * W; inX = 1; } else { x = W - 1 - o; y = t - 2 * W - H; inX = -1; }
    }
    else if (P.source === 'ring') { const a = rng() * Math.PI * 2, r = Math.min(W, H) * 0.38 * (1 + (rng() - 0.5) * 0.08); x = cx + Math.cos(a) * r; y = cy + Math.sin(a) * r; }
    else { x = rng() * W; y = rng() * H; }
    for (let s = 0; s < len; s++) {
      let nx = x / W * P.scale, ny = y / W * P.scale;
      if (P.warp > 0) { const ox = warpN(nx * 0.7, ny * 0.7), oy = warpN(nx * 0.7 + 31.4, ny * 0.7 + 7.7); nx += P.warp * ox; ny += P.warp * oy; }
      let a: number;
      if (shape === 'curl') {
        // Curl noise: follow the contour lines of the noise, so currents never bunch up or dry out.
        const e = 0.01, n0 = fbm(noise, nx, ny, P.octaves);
        const gx = (fbm(noise, nx + e, ny, P.octaves) - n0) / e, gy = (fbm(noise, nx, ny + e, P.octaves) - n0) / e;
        a = Math.atan2(-gx, gy) + (P.curl - 1) * n0 * Math.PI;
      } else if (shape === 'waves') {
        // Waves: mostly sideways currents that rise and fall in bands, like marbled paper.
        a = 0.6 * P.curl * Math.sin(Math.PI * 2 * (ny + 0.35 * fbm(noise, nx, ny, P.octaves)));
      } else if (shape === 'rays') {
        // Rays: currents fan out from the middle, bent by the noise.
        a = Math.atan2(y - cy, x - cx) + fbm(noise, nx, ny, P.octaves) * Math.PI * 0.5 * P.curl;
      } else {
        a = fbm(noise, nx, ny, P.octaves) * Math.PI * 2 * P.curl;
      }
      if (lean !== 0) a += lean;
      let vx = Math.cos(a), vy = Math.sin(a);
      if (P.swirl !== 0) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) + 1e-6, sw = Math.max(-1, Math.min(1, P.swirl));
        const m = Math.abs(sw); vx = vx * (1 - m) + sw * (-dy / r); vy = vy * (1 - m) + sw * (dx / r);
        const vl = Math.hypot(vx, vy) + 1e-6; vx /= vl; vy /= vl;
      }
      if (eddies.length) {
        for (const ed of eddies) {
          const dx = x - ed.x, dy = y - ed.y, d2 = dx * dx + dy * dy, r = Math.sqrt(d2) + 1e-6;
          const f = 2.2 * Math.exp(-d2 / (ed.r * ed.r)) * ed.s;
          vx += f * (-dy / r); vy += f * (dx / r);
        }
        const vl = Math.hypot(vx, vy) + 1e-6; vx /= vl; vy /= vl;
      }
      if (P.source === 'center') { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) + 1e-6; vx += 0.8 * dx / r; vy += 0.8 * dy / r; const vl = Math.hypot(vx, vy) + 1e-6; vx /= vl; vy /= vl; }
      if (jitter > 0) { const j = (jitRng() - 0.5) * jitter * Math.PI, c = Math.cos(j), sn = Math.sin(j); const tx = vx * c - vy * sn; vy = vx * sn + vy * c; vx = tx; }
      // Specks that start on an edge walk the current backwards if it points off the card.
      if (s === 0 && (inX || inY) && vx * inX + vy * inY < 0) back = true;
      if (back) { vx = -vx; vy = -vy; }
      x += vx * step; y += vy * step;
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      if (!inkOn(s)) continue;
      const taper = P.taper ? Math.sin(Math.PI * (s + 0.5) / len) : 1, d = Math.atan2(vy, vx);
      if (weight <= 1) {
        const i = (y | 0) * W + (x | 0);
        dens[i] += taper; dir[i] = d; if (ages) ages[i] += taper * (s / len);
      } else {
        const px = x | 0, py = y | 0;
        for (const [bx, by] of brush) {
          const qx = px + bx, qy = py + by;
          if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          const i = qy * W + qx; dens[i] += taper; dir[i] = d; if (ages) ages[i] += taper * (s / len);
        }
      }
    }
  }
  let field = new Float32Array(W * H);
  const k = P.ink * 0.45;
  for (let i = 0; i < W * H; i++) {
    const v = 1 - Math.exp(-dens[i] * k);
    if (P.colorBy === 'direction') field[i] = v > 0.12 ? 0.15 + 0.85 * ((dir[i] / (Math.PI * 2) + 1) % 1) : 0;
    else if (ages) field[i] = v > 0.12 ? 0.15 + 0.85 * (ages[i] / (dens[i] + 1e-6)) : 0;
    else field[i] = v;
  }
  const sym = P.symmetry ?? NEUTRAL.symmetry;
  if (sym !== 'none') field = fold(field, W, H, sym);
  return { field, note: '' };
}

// Mirrors the finished pattern: left onto right, into four quarters, or six
// kaleidoscope wedges around the middle.
function fold(src: Float32Array, W: number, H: number, sym: string) {
  const out = new Float32Array(W * H), cx = (W - 1) / 2, cy = (H - 1) / 2;
  const wedge = Math.PI / 6, fit = (W / 2 - 1) / Math.hypot(W / 2, H / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sx = x, sy = y;
    if (sym === 'mirror' || sym === 'quad') { if (x > cx) sx = W - 1 - x; }
    if (sym === 'quad') { if (y > cy) sy = H - 1 - y; }
    if (sym === 'kaleido') {
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) * fit;
      let a = Math.atan2(dy, dx) % (2 * wedge); if (a < 0) a += 2 * wedge;
      if (a > wedge) a = 2 * wedge - a;
      a -= wedge / 2;
      sx = Math.round(cx + Math.cos(a) * r); sy = Math.round(cy + Math.sin(a) * r);
    }
    out[y * W + x] = sx >= 0 && sy >= 0 && sx < W && sy < H ? src[sy * W + sx] : 0;
  }
  return out;
}

const pre = (v: Params) => ({ ...NEUTRAL, ...v });

export const technique: Technique = {
  id: 'flow', num: 4, title: 'Flow fields', heavy: true, seed: 1414,
  blurb: 'An invisible current made from noise covers the card, and thousands of specks drift along it, leaving ink where they pass. Smooth currents give hair and silk; twisty ones give smoke and seahorse curls. The wispiest of the four.',
  palette: 'Indigo Dusk',
  px: { def: 200, min: 96, max: 320, step: 8 },
  presets: [
    { label: 'Silk', v: pre({ scale: 1.2, curl: 0.8, octaves: 1, warp: 0, swirl: 0, particles: 1800, trail: 120, step: 0.6, ink: 0.7, source: 'anywhere', taper: true }) },
    { label: 'Smoke', v: pre({ scale: 2.6, curl: 1.4, octaves: 3, warp: 0.8, swirl: 0, particles: 2600, trail: 90, step: 0.5, ink: 0.5, source: 'anywhere', taper: true }) },
    { label: 'Seahorse curls', v: pre({ scale: 3.2, curl: 2.4, octaves: 2, warp: 0.4, swirl: 0, particles: 1500, trail: 140, step: 0.45, ink: 0.8, source: 'anywhere', taper: true }) },
    { label: 'Whirlpool', v: pre({ scale: 1.8, curl: 1, octaves: 2, warp: 0.3, swirl: 0.65, particles: 2200, trail: 160, step: 0.5, ink: 0.6, source: 'anywhere', taper: true }) },
    { label: 'Windswept', v: pre({ scale: 1.6, curl: 0.35, octaves: 2, warp: 0.5, swirl: 0, particles: 1000, trail: 260, step: 0.7, ink: 0.35, source: 'left', taper: true }) },
    { label: 'Bloom', v: pre({ scale: 2.2, curl: 1.4, octaves: 2, warp: 0.6, swirl: 0.2, particles: 900, trail: 200, step: 0.5, ink: 0.14, source: 'center', taper: true }) },
    { label: 'Marbled', v: pre({ shape: 'waves', scale: 1.6, curl: 1.2, octaves: 3, warp: 0.9, swirl: 0, particles: 2400, trail: 220, step: 0.5, ink: 0.4, source: 'anywhere', taper: true }) },
    { label: 'Eddies', v: pre({ shape: 'curl', eddies: 6, scale: 1.4, curl: 1, octaves: 2, warp: 0.3, swirl: 0, particles: 2200, trail: 180, step: 0.5, ink: 0.5, source: 'grid', taper: true }) },
    { label: 'Stitched', v: pre({ style: 'dashes', weight: 2, scale: 1.3, curl: 0.9, octaves: 2, warp: 0.4, swirl: 0, particles: 1400, trail: 260, step: 0.6, ink: 0.9, source: 'edges', taper: false }) },
    { label: 'Kaleidoscope', v: pre({ symmetry: 'kaleido', shape: 'rays', scale: 2.4, curl: 1.6, octaves: 2, warp: 0.5, swirl: 0.25, particles: 1600, trail: 150, step: 0.5, ink: 0.5, source: 'center', taper: true }) }
  ],
  choices: [
    { key: 'shape', label: 'Current shape', def: 'noise', opts: [['noise', 'Noise'], ['curl', 'Curl noise'], ['waves', 'Waves'], ['rays', 'Rays']] },
    { key: 'source', label: 'Specks start', def: 'anywhere', opts: [['anywhere', 'Anywhere'], ['left', 'Left edge'], ['center', 'Center'], ['grid', 'Even grid'], ['edges', 'All edges'], ['ring', 'Ring']] },
    { key: 'style', label: 'Strand style', def: 'solid', opts: [['solid', 'Solid'], ['dashes', 'Dashes'], ['dots', 'Dots']] },
    { key: 'symmetry', label: 'Symmetry', def: 'none', opts: [['none', 'None'], ['mirror', 'Mirror'], ['quad', 'Four-way'], ['kaleido', 'Kaleidoscope']] },
    { key: 'colorBy', label: 'Color climbs by', def: 'ink', opts: [['ink', 'Ink buildup'], ['direction', 'Direction of travel'], ['age', 'Along the strand']] }
  ],
  toggles: [{ key: 'taper', label: 'Tapered strands', def: true }],
  dials: [
    { key: 'scale', label: 'Current size', min: 0.4, max: 6, step: 0.05, def: 2.6, fmt: (n: number) => n.toFixed(2) },
    { key: 'curl', label: 'Twistiness', min: 0.1, max: 4, step: 0.05, def: 1.4, fmt: (n: number) => n.toFixed(2) },
    { key: 'octaves', label: 'Detail layers', min: 1, max: 5, step: 1, def: 3, fmt: (n: number) => String(n) },
    { key: 'warp', label: 'Domain warp', min: 0, max: 2.5, step: 0.05, def: 0.8, fmt: (n: number) => n.toFixed(2) },
    { key: 'swirl', label: 'Swirl around center', min: -1, max: 1, step: 0.05, def: 0, fmt: (n: number) => n.toFixed(2) },
    { key: 'lean', label: 'Lean', min: -180, max: 180, step: 5, def: 0, fmt: (n: number) => n + '°' },
    { key: 'eddies', label: 'Eddies', min: 0, max: 10, step: 1, def: 0, fmt: (n: number) => String(n) },
    { key: 'jitter', label: 'Jitter', min: 0, max: 1, step: 0.05, def: 0, fmt: (n: number) => n.toFixed(2) },
    { key: 'particles', label: 'Specks', min: 100, max: 6000, step: 100, def: 2600, fmt: (n: number) => String(n) },
    { key: 'trail', label: 'Trail length', min: 10, max: 400, step: 5, def: 90, fmt: (n: number) => n + ' steps' },
    { key: 'step', label: 'Step size', min: 0.2, max: 2, step: 0.05, def: 0.5, fmt: (n: number) => n.toFixed(2) },
    { key: 'weight', label: 'Strand weight', min: 1, max: 5, step: 1, def: 1, fmt: (n: number) => String(n) },
    { key: 'ink', label: 'Ink', min: 0.1, max: 3, step: 0.05, def: 0.5, fmt: (n: number) => n.toFixed(2) }
  ],
  generate
};
