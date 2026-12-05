// What each catalogue number means, and the fixed seed that prints it.
// These numbers are the contract that makes stamps identical for everyone:
// changing an offset reprints every stamp in every album. Don't.
import type { Series } from '../../shared/series';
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

// LoomSeed grows every recipe 3:2 at its saved pixel width, so the stamp art does too.
export const printJob = (s: Series, n: StampNumber): PrintJob => {
  const P = fullParams(s.board, s.params);
  const W = Math.round(P.px);
  return {
    key: s.id + ':' + n,
    board: s.board,
    P,
    W,
    H: Math.round((W * 2) / 3),
    seed: seedFor(s, n),
    colors: s.colors,
    dither: !!P.dither,
    misprint: n === MISPRINT,
  };
};

export const stampLabel = (s: Series, n: StampNumber): string =>
  n === MISPRINT ? `${s.name} misprint` : `${s.name} No. ${n}${n === 1 ? ', the original' : ''}`;
