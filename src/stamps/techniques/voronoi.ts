// Copied verbatim from LoomSeed (src/techniques/voronoi.ts). Keep in step with LoomSeed so originals match.
// Voronoi cells: scatter some points, then every pixel belongs to the point
// it's nearest. Change what "nearest" means, or how the cells are shaded, and
// the same points make stained glass, dried mud, scales or crystals.
import { makeNoise, mulberry32 } from './shared';
import type { Params, Technique } from './types';

type Pt = [number, number];

function place(P: Params, W: number, H: number, rng: () => number): Pt[] {
  const N = Math.round(P.cells), pts: Pt[] = [];
  if (P.layout === 'grid') {
    // A jittered grid, alternate rows shifted half a cell, so it leans hexagonal.
    const cols = Math.max(1, Math.round(Math.sqrt(N * W / H))), rows = Math.max(1, Math.round(N / cols));
    const cw = W / cols, ch = H / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = (c + 0.5 + (r % 2) * 0.5) * cw + (rng() - 0.5) * cw * 0.35;
      pts.push([((x % W) + W) % W, (r + 0.5) * ch + (rng() - 0.5) * ch * 0.35]);
    }
  } else if (P.layout === 'clusters') {
    const k = Math.max(2, Math.round(N / 12)), centers: Pt[] = [];
    for (let i = 0; i < k; i++) centers.push([rng() * W, rng() * H]);
    const spread = Math.min(W, H) * 0.12;
    for (let i = 0; i < N; i++) {
      const [cx, cy] = centers[i % k];
      // Box-Muller: a soft heap around each center
      const a = rng() * Math.PI * 2, d = Math.sqrt(-2 * Math.log(1 - rng())) * spread;
      pts.push([Math.min(W - 1, Math.max(0, cx + Math.cos(a) * d)), Math.min(H - 1, Math.max(0, cy + Math.sin(a) * d))]);
    }
  } else if (P.layout === 'sunflower') {
    // Golden-angle spiral, like seeds in a sunflower head; the seed turns it.
    const R = Math.hypot(W, H) / 2, turn = rng() * Math.PI * 2, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt((i + 0.5) / N) * R, a = i * golden + turn;
      pts.push([W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r]);
    }
  } else {
    for (let i = 0; i < N; i++) pts.push([rng() * W, rng() * H]);
  }
  return pts;
}

function generate(P: Params, W: number, H: number, seed: number) {
  const rng = mulberry32(seed);
  let pts = place(P, W, H, rng);
  const N = pts.length, M = W * H;
  const shades = pts.map(() => 0.15 + 0.85 * rng());
  const noise = makeNoise(mulberry32(seed * 7 + 3));
  const cellSize = Math.sqrt(M / N); // typical cell width in pixels
  const metric = P.metric as 'round' | 'diamond' | 'square';
  const sx = 1 + Math.max(0, P.stretch), sy = 1 - Math.min(0, P.stretch); // stretch cells sideways (+) or tall (−)

  // Where each pixel "really" sits once the warp has pushed it around.
  const wx = new Float32Array(M), wy = new Float32Array(M);
  const f = 1.6 / cellSize, amp = P.warp * cellSize;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    wx[i] = x + (amp ? noise(x * f, y * f) * amp : 0);
    wy[i] = y + (amp ? noise(x * f + 31.7, y * f - 12.9) * amp : 0);
  }

  const dist = (dx: number, dy: number) => {
    dx = Math.abs(dx) / sx; dy = Math.abs(dy) / sy;
    return metric === 'diamond' ? dx + dy : metric === 'square' ? Math.max(dx, dy) : Math.hypot(dx, dy);
  };
  const own = new Int32Array(M), d1s = new Float32Array(M), edge = new Float32Array(M);
  const assign = (withEdges: boolean) => {
    for (let i = 0; i < M; i++) {
      const x = wx[i], y = wy[i];
      let a = 0, b = 0, d1 = Infinity, d2 = Infinity;
      for (let k = 0; k < N; k++) {
        const d = dist(x - pts[k][0], y - pts[k][1]);
        if (d < d1) { d2 = d1; b = a; d1 = d; a = k; } else if (d < d2) { d2 = d; b = k; }
      }
      own[i] = a; d1s[i] = d1;
      if (!withEdges) continue;
      if (metric === 'round' && N > 1) {
        // Exact distance to the line halfway between the two nearest points.
        const gx = (pts[b][0] - pts[a][0]) / sx, gy = (pts[b][1] - pts[a][1]) / sy;
        edge[i] = (d2 * d2 - d1 * d1) / (2 * Math.max(1e-6, Math.hypot(gx, gy)));
      } else edge[i] = N > 1 ? (d2 - d1) / 2 : Infinity;
    }
  };

  // Relaxing: move each point to the middle of its cell, so cells even out.
  for (let r = 0; r < Math.round(P.relax); r++) {
    assign(false);
    const sum = new Float64Array(N * 3);
    for (let i = 0; i < M; i++) { const k = own[i] * 3; sum[k] += i % W; sum[k + 1] += Math.floor(i / W); sum[k + 2]++; }
    pts = pts.map((p, k) => (sum[k * 3 + 2] ? [sum[k * 3] / sum[k * 3 + 2], sum[k * 3 + 1] / sum[k * 3 + 2]] as Pt : p));
  }
  assign(true);

  const field = new Float32Array(M), grout = P.grout, shade = P.shade;
  for (let i = 0; i < M; i++) {
    const near = Math.min(1, d1s[i] / (cellSize * 0.75)); // 0 at the point, ~1 at the rim
    let v: number;
    if (P.colorBy === 'edges') {
      // Bright cracks along the borders, fading into the cells.
      v = 1 - edge[i] / Math.max(0.75, grout);
    } else {
      if (edge[i] < grout / 2) { field[i] = -1; continue; } // grout between cells
      v = P.colorBy === 'distance' ? 1 - near : shades[own[i]];
      v *= 1 - shade * near;
    }
    field[i] = v > 0 ? Math.max(0.001, Math.min(1, v)) : -1;
  }
  return { field, note: '' };
}

export const technique: Technique = {
  id: 'voronoi', num: 2, title: 'Voronoi cells', heavy: false, seed: 1908,
  blurb: 'Scatter some points; every pixel joins the point it is nearest. Relax the points and the cells even out, warp the space and they turn organic, measure distance in diamonds or squares and they turn to crystal.',
  palette: 'Basil Wash',
  px: { def: 210, min: 72, max: 360, step: 6 },
  presets: [
    { label: 'Stained glass', v: { layout: 'scatter', metric: 'round', colorBy: 'cell', cells: 40, relax: 2, warp: 0, grout: 2, shade: 0.35, stretch: 0 } },
    { label: 'Dried mud', v: { layout: 'scatter', metric: 'round', colorBy: 'edges', cells: 60, relax: 1, warp: 0.35, grout: 1.5, shade: 0, stretch: 0 } },
    { label: 'Giraffe', v: { layout: 'grid', metric: 'round', colorBy: 'cell', cells: 34, relax: 3, warp: 0.45, grout: 4, shade: 0, stretch: 0 } },
    { label: 'Honeycomb', v: { layout: 'grid', metric: 'round', colorBy: 'distance', cells: 70, relax: 4, warp: 0, grout: 1.5, shade: 0, stretch: 0 } },
    { label: 'Crystals', v: { layout: 'scatter', metric: 'square', colorBy: 'cell', cells: 50, relax: 0, warp: 0, grout: 1, shade: 0.6, stretch: 0 } },
    { label: 'Sunflower', v: { layout: 'sunflower', metric: 'round', colorBy: 'distance', cells: 160, relax: 0, warp: 0, grout: 1, shade: 0, stretch: 0 } },
    { label: 'Pebbles', v: { layout: 'clusters', metric: 'round', colorBy: 'distance', cells: 90, relax: 1, warp: 0.2, grout: 3, shade: 0.2, stretch: 0 } },
    { label: 'Bark', v: { layout: 'scatter', metric: 'diamond', colorBy: 'edges', cells: 70, relax: 1, warp: 0.25, grout: 2, shade: 0, stretch: -0.7 } }
  ],
  choices: [
    { key: 'layout', label: 'Points', def: 'scatter', opts: [['scatter', 'Scattered'], ['grid', 'Grid'], ['clusters', 'Clusters'], ['sunflower', 'Sunflower']] },
    { key: 'metric', label: 'Distance', def: 'round', opts: [['round', 'Round'], ['diamond', 'Diamond'], ['square', 'Square']] },
    { key: 'colorBy', label: 'Color climbs by', def: 'cell', opts: [['cell', 'Each cell'], ['distance', 'Distance to center'], ['edges', 'Cracks']] }
  ],
  toggles: [],
  dials: [
    { key: 'cells', label: 'Cells', min: 3, max: 240, step: 1, def: 40, fmt: (n: number) => String(n) },
    { key: 'relax', label: 'Evenness', min: 0, max: 6, step: 1, def: 2, fmt: (n: number) => n + (n === 1 ? ' round' : ' rounds') },
    { key: 'warp', label: 'Warp', min: 0, max: 1.2, step: 0.01, def: 0, fmt: (n: number) => n.toFixed(2) },
    { key: 'grout', label: 'Grout / crack width', min: 0, max: 8, step: 0.25, def: 2, fmt: (n: number) => n + ' px' },
    { key: 'shade', label: 'Rim shading', min: 0, max: 1, step: 0.01, def: 0.35, fmt: (n: number) => Math.round(n * 100) + '%' },
    { key: 'stretch', label: 'Stretch', min: -0.9, max: 1.5, step: 0.05, def: 0, fmt: (n: number) => (n > 0 ? 'wide ' : n < 0 ? 'tall ' : '') + Math.abs(n).toFixed(2) }
  ],
  generate
};
