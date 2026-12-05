// Drawing stamps for a pack. Shared so a guest's device and the server draw by the same rules.

export const PACK_SIZE = 5;
export const MISPRINT_ODDS = 1 / 40;
export const ORIGINAL_ODDS = 1 / 8;

/** A stamp in an album: the series (recipe id) and its number (1 original, 2-6 printings, 0 misprint). */
export interface StampRef {
  recipeId: string;
  number: number;
}

export const stampKey = (s: StampRef): string => `${s.recipeId}:${s.number}`;

export const parseStampKey = (key: string): StampRef | null => {
  const i = key.lastIndexOf(':');
  const number = Number(key.slice(i + 1));
  if (i < 1 || !Number.isInteger(number) || number < 0 || number > 6) return null;
  return { recipeId: key.slice(0, i), number };
};

/** A uniform random number in [0, 1) from the platform's secure generator. */
export const secureRandom = (): number => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 4294967296;
};

// One pull: any series, evenly. Then about 1 in 40 a misprint, about 1 in 8 the original,
// otherwise one of the five printings, evenly.
export const drawStamp = (recipeIds: string[], rand: () => number = secureRandom): StampRef => {
  const recipeId = recipeIds[Math.floor(rand() * recipeIds.length)];
  const r = rand();
  if (r < MISPRINT_ODDS) return { recipeId, number: 0 };
  if (r < MISPRINT_ODDS + ORIGINAL_ODDS) return { recipeId, number: 1 };
  return { recipeId, number: 2 + Math.floor(rand() * 5) };
};

export const drawPack = (recipeIds: string[], rand: () => number = secureRandom): StampRef[] => {
  if (recipeIds.length === 0) throw new Error('There are no series to draw from');
  return Array.from({ length: PACK_SIZE }, () => drawStamp(recipeIds, rand));
};

export const TRADE_SIZE = 3;

/**
 * Checks a trade-in of spares against an album: exactly 3 picks, each a stamp you own at least
 * twice, never handing in your last copy. Returns how many of each stamp go, or null if it isn't valid.
 */
export const tradeNeeds = (owned: Record<string, number>, picks: unknown): Map<string, number> | null => {
  if (!Array.isArray(picks) || picks.length !== TRADE_SIZE) return null;
  const need = new Map<string, number>();
  for (const k of picks) {
    if (typeof k !== 'string' || !parseStampKey(k)) return null;
    need.set(k, (need.get(k) ?? 0) + 1);
  }
  for (const [k, n] of need) if ((owned[k] ?? 0) - n < 1) return null;
  return need;
};

/** Series (recipe ids) whose numbers 1 to 6 are all in the album; the misprint isn't needed. */
export const completedSeries = (owned: Record<string, number>): string[] => {
  const have = new Map<string, Set<number>>();
  for (const [key, n] of Object.entries(owned)) {
    const ref = parseStampKey(key);
    if (!ref || n < 1 || ref.number === 0) continue;
    if (!have.has(ref.recipeId)) have.set(ref.recipeId, new Set());
    have.get(ref.recipeId)!.add(ref.number);
  }
  return [...have].filter(([, nums]) => nums.size === 6).map(([id]) => id);
};
