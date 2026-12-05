// Names for LoomSeed recipes that still carry LoomSeed's default name ("Flow fields 13",
// "Kaleidoscope 5"). Picked from the word banks in name-banks.json by the recipe's own seed,
// so the same recipe always rolls the same name. The server saves each name the first time,
// so it never changes, even when the banks grow or are swapped for another language.
import data from './name-banks.json';

type Slot = 'modifier' | 'noun' | 'final';
type Bank = Record<Slot, string[]>;
const BANKS = data.banks as Record<string, Bank>;
const TECHNIQUE_SHARE = 0.6;   // how often a slot uses the technique's own bank rather than the shared one

const mulberry32 = (a: number) => (): number => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const hashText = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when a name is LoomSeed's default: the technique or preset name, maybe with a number ("Eddies 4"). */
export const isDefaultName = (name: string, defaults: string[]): boolean =>
  new RegExp(`^(${defaults.map(escape).join('|')})( \\d+)?$`, 'i').test(name.trim());

// One roll: modifier + noun + final (2 in 5), modifier + final, or noun + final.
const roll = (rand: () => number, board: string): string[] => {
  const own = BANKS[board];
  const pick = (slot: Slot): string => {
    const bank = own && rand() < TECHNIQUE_SHARE ? own : BANKS.shared;
    return bank[slot][Math.floor(rand() * bank[slot].length)];
  };
  const shape = rand();
  if (shape < 0.4) return [pick('modifier'), pick('noun'), pick('final')];
  if (shape < 0.7) return [pick('modifier'), pick('final')];
  return [pick('noun'), pick('final')];
};

/**
 * The name for a recipe's seed and technique that isn't already in `taken` (lower-case names).
 * A clash, or a name repeating a word ("Coral Coral"), advances to the next roll.
 */
export const generateName = (seed: number, board: string, taken: Set<string>): string => {
  const base = (seed ^ hashText(board)) >>> 0;
  for (let attempt = 0; attempt < 10_000; attempt++) {
    const words = roll(mulberry32((base + attempt * 0x9e3779b9) >>> 0), board);
    const lower = words.map((w) => w.toLowerCase());
    const name = words.join(' ');
    if (new Set(lower).size === lower.length && !taken.has(name.toLowerCase())) return name;
  }
  throw new Error('Ran out of names to try');
};
