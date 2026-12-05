// Sort the mail: deal a round of letters and grade it. Shared so a guest's device and
// the server deal and grade by the same rules.
//
// Two kinds of round:
// - series: five series get a cubby each; a letter goes in its series' cubby.
// - lookalike (unlocked after 3 won rounds): one series, a cubby per number 1-6;
//   a letter goes in the cubby for its exact number, so Drift No. 3 vs Drift No. 5.
// Every round also slips in 1 or 2 forgeries: printed from the same recipe with one thing loudly off
// (wrong colours, chunky perforations, or art printed crooked), so a close look always catches them.
// They belong in Return to sender; sorting one into a cubby costs a point.
import { secureRandom, stampKey, type StampRef } from './draw';

export const LETTERS = 8;
export const SERIES_CUBBIES = 5;
export const WIN_SCORE = 6;
export const LOOKALIKE_UNLOCK = 3;   // won rounds

export type RoundKind = 'series' | 'lookalike';

/** What's off about a forgery: wrong colours, a coarse perforator, or the art printed crooked.
 *  'mirror' is no longer dealt (symmetric art hid it); a round saved with it draws it as 'offcenter'. */
export type Tell = 'palette' | 'offcenter' | 'perf' | 'mirror';
// Every tell shows on any art, so every kind of round can deal all three.
const DEALT_TELLS: Tell[] = ['palette', 'offcenter', 'perf'];

export const RETURN_TO_SENDER = 'return';

export interface Letter extends StampRef {
  forgery?: Tell;
}

export interface SortRound {
  kind: RoundKind;
  cubbies: string[];     // series round: recipe ids; lookalike round: stamp keys (recipe:number)
  letters: Letter[];     // the stamp on each letter, in the order they're dealt
}

/** Where a letter belongs: its cubby, or Return to sender for a forgery. */
export const answerFor = (kind: RoundKind, letter: Letter): string =>
  letter.forgery ? RETURN_TO_SENDER : kind === 'series' ? letter.recipeId : stampKey(letter);

const shuffle = <T,>(list: T[], rand: () => number): T[] => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Every cubby gets at least one letter, so none is a pure decoy; the rest fall anywhere.
const spread = <T,>(cubbies: T[], rand: () => number): T[] =>
  shuffle([...cubbies, ...Array.from({ length: LETTERS - cubbies.length }, () => cubbies[Math.floor(rand() * cubbies.length)])], rand);

// Turns 1 or 2 letters into forgeries, each with a tell that can be spotted in this kind of round.
const forge = (round: SortRound, rand: () => number): SortRound => {
  const count = 1 + Math.floor(rand() * 2);
  const picks = shuffle(round.letters.map((_, i) => i), rand).slice(0, count);
  const tells = DEALT_TELLS;
  const letters = round.letters.map((l, i) => (picks.includes(i) ? { ...l, forgery: tells[Math.floor(rand() * tells.length)] } : l));
  return { ...round, letters };
};

const dealGenuine = (recipeIds: string[], kind: RoundKind, rand: () => number): SortRound => {
  if (kind === 'lookalike') {
    if (recipeIds.length < 1) throw new Error('Sorting needs a series');
    const recipeId = recipeIds[Math.floor(rand() * recipeIds.length)];
    const numbers = [1, 2, 3, 4, 5, 6];
    return {
      kind,
      cubbies: numbers.map((number) => stampKey({ recipeId, number })),
      letters: spread(numbers, rand).map((number) => ({ recipeId, number })),
    };
  }
  if (recipeIds.length < 2) throw new Error('Sorting needs at least two series');
  const cubbies = shuffle(recipeIds, rand).slice(0, SERIES_CUBBIES);
  return { kind, cubbies, letters: spread(cubbies, rand).map((recipeId) => ({ recipeId, number: 1 + Math.floor(rand() * 6) })) };
};

export const dealRound = (recipeIds: string[], kind: RoundKind = 'series', rand: () => number = secureRandom): SortRound =>
  forge(dealGenuine(recipeIds, kind, rand), rand);

/** One point per letter in its right place; a forgery sorted into a cubby costs a point. Never below 0. */
export const gradeRound = (round: SortRound, answers: unknown): number => {
  if (!Array.isArray(answers)) return 0;
  const raw = round.letters.reduce((score, letter, i) => {
    if (answers[i] === answerFor(round.kind, letter)) return score + 1;
    return letter.forgery && typeof answers[i] === 'string' ? score - 1 : score;
  }, 0);
  return Math.max(0, raw);
};

export const isSortRound = (v: unknown): v is SortRound => {
  const r = v as SortRound;
  return !!r && (r.kind === 'series' || r.kind === 'lookalike') && Array.isArray(r.cubbies) && Array.isArray(r.letters) &&
    r.letters.length === LETTERS && r.cubbies.every((c) => typeof c === 'string') &&
    r.letters.every((l) => l && typeof l.recipeId === 'string' && Number.isInteger(l.number) &&
      (l.forgery === undefined || l.forgery === 'palette' || l.forgery === 'offcenter' || l.forgery === 'perf' || l.forgery === 'mirror'));
};
