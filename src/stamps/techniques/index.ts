// LoomSeed's four techniques, plus the default-filling LoomSeed uses when it regrows a saved recipe.
import { technique as julia } from './julia';
import { technique as voronoi } from './voronoi';
import { technique as rd } from './rd';
import { technique as flow } from './flow';
import type { BoardId, Params, Technique } from './types';

export const BY_ID: Record<BoardId, Technique> = { julia, voronoi, rd, flow };

// Older recipes may miss dials added later; LoomSeed fills them with today's defaults, and so do we.
export const fullParams = (board: BoardId, saved: Params): Params => {
  const t = BY_ID[board];
  const p: Params = {};
  t.dials.forEach((d) => { p[d.key] = d.def; });
  t.choices.forEach((c) => { p[c.key] = c.def; });
  t.toggles.forEach((g) => { p[g.key] = g.def; });
  p.px = t.px.def;
  p.dither = true;
  return { ...p, ...saved };
};

export type { BoardId, Params } from './types';
