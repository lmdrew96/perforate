// What each catalogue number means, and the fixed seed that prints it.
// These numbers are the contract that makes stamps identical for everyone:
// changing an offset reprints every stamp in every album. Don't.
import type { Series } from '../../shared/series';
import type { Tell } from '../../shared/sort';
import { fullParams, type Params } from './techniques';

/** 1 is the original, 2 to 6 the printings, 0 the misprint. */
export type StampNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const NUMBERS: StampNumber[] = [1, 2, 3, 4, 5, 6];
export const MISPRINT: StampNumber = 0;

const PRINTING_OFFSET = 7919;   // a prime, so neighbouring printings never share a seed
const MISPRINT_OFFSET = 31337;

export const seedFor = (s: Series, n: StampNumber): number => {
  if (n === 1) return s.seed;
  if (n === MISPRINT) return (s.seed + MISPRINT_OFFSET) >>> 0;
  return (s.seed + (n - 1) * PRINTING_OFFSET) >>> 0;
};

export interface PrintJob {
  key: string;
  board: Series['board'];
  P: Params;
  W: number;
  H: number;
  seed: number;
  colors: string[];
  dither: boolean;
  misprint: boolean;
}

// A palette forgery's inks: every colour's hue swung halfway round the wheel, so warm art prints
// cold and cold art prints warm. Near-grey colours have no hue to swing, so their lightness flips.
const forgedInk = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let l = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 180 + 360) % 360;
  if (sat < 0.15) l = 1 - l;
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number): string => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return ('#' + to(r1) + to(g1) + to(b1)).toUpperCase();
};

// LoomSeed grows every recipe 3:2 at its saved pixel width, so the stamp art does too.
// A palette forgery is printed in forged inks (see above).
export const printJob = (s: Series, n: StampNumber, forgery?: Tell): PrintJob => {
  const P = fullParams(s.board, s.params);
  const W = Math.round(P.px);
  const shifted = forgery === 'palette';
  return {
    key: s.id + ':' + n + (shifted ? ':palette' : ''),
    board: s.board,
    P,
    W,
    H: Math.round((W * 2) / 3),
    seed: seedFor(s, n),
    colors: shifted ? s.colors.map(forgedInk) : s.colors,
    dither: !!P.dither,
    misprint: n === MISPRINT,
  };
};

export const stampLabel = (s: Series, n: StampNumber): string =>
  n === MISPRINT ? `${s.name} misprint` : `${s.name} No. ${n}${n === 1 ? ', the original' : ''}`;
