// Sort the mail: deal a round of letters and grade it. Shared so a guest's device and
// the server deal and grade by the same rules.
//
// Two kinds of round:
// - series: five series get a cubby each; a letter goes in its series' cubby.
// - lookalike (unlocked after 3 won rounds): one series, a cubby per number 1-6;
//   a letter goes in the cubby for its exact number, so Drift No. 3 vs Drift No. 5.
import { secureRandom, stampKey, type StampRef } from './draw';

export const LETTERS = 8;
export const SERIES_CUBBIES = 5;
export const WIN_SCORE = 6;
export const LOOKALIKE_UNLOCK = 3;   // won rounds

export type RoundKind = 'series' | 'lookalike';

export interface SortRound {
  kind: RoundKind;
  cubbies: string[];     // series round: recipe ids; lookalike round: stamp keys (recipe:number)
  letters: StampRef[];   // the stamp on each letter, in the order they're dealt
}

/** The cubby a letter belongs in. */
export const answerFor = (kind: RoundKind, letter: StampRef): string => (kind === 'series' ? letter.recipeId : stampKey(letter));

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

export const dealRound = (recipeIds: string[], kind: RoundKind = 'series', rand: () => number = secureRandom): SortRound => {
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

/** One point per letter dropped in its own cubby. */
export const gradeRound = (round: SortRound, answers: unknown): number => {
  if (!Array.isArray(answers)) return 0;
  return round.letters.reduce((score, letter, i) => score + (answers[i] === answerFor(round.kind, letter) ? 1 : 0), 0);
};

export const isSortRound = (v: unknown): v is SortRound => {
  const r = v as SortRound;
  return !!r && (r.kind === 'series' || r.kind === 'lookalike') && Array.isArray(r.cubbies) && Array.isArray(r.letters) &&
    r.letters.length === LETTERS && r.cubbies.every((c) => typeof c === 'string') &&
    r.letters.every((l) => l && typeof l.recipeId === 'string' && Number.isInteger(l.number));
};
