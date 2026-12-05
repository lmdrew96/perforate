// Sort the mail: deal a round of letters and grade it. Shared so a guest's device and
// the server deal and grade by the same rules.
import { secureRandom, type StampRef } from './draw';

export const LETTERS = 8;
export const CUBBIES = 5;
export const WIN_SCORE = 6;

export interface SortRound {
  cubbies: string[];     // recipe ids, one cubby each
  letters: StampRef[];   // the stamp on each letter, in the order they're dealt
}

const shuffle = <T,>(list: T[], rand: () => number): T[] => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Five series get a cubby; each letter carries one of their printings or the original.
export const dealRound = (recipeIds: string[], rand: () => number = secureRandom): SortRound => {
  if (recipeIds.length < 2) throw new Error('Sorting needs at least two series');
  const cubbies = shuffle(recipeIds, rand).slice(0, CUBBIES);
  // Every cubby gets at least one letter, so none is a pure decoy.
  const owners = shuffle([...cubbies, ...Array.from({ length: LETTERS - cubbies.length }, () => cubbies[Math.floor(rand() * cubbies.length)])], rand);
  const letters = owners.map((recipeId) => ({ recipeId, number: 1 + Math.floor(rand() * 6) }));
  return { cubbies, letters };
};

/** One point per letter dropped in its own series' cubby. */
export const gradeRound = (round: SortRound, answers: unknown): number => {
  if (!Array.isArray(answers)) return 0;
  return round.letters.reduce((score, letter, i) => score + (answers[i] === letter.recipeId ? 1 : 0), 0);
};

export const isSortRound = (v: unknown): v is SortRound => {
  const r = v as SortRound;
  return !!r && Array.isArray(r.cubbies) && Array.isArray(r.letters) && r.letters.length === LETTERS &&
    r.cubbies.every((c) => typeof c === 'string') &&
    r.letters.every((l) => l && typeof l.recipeId === 'string' && Number.isInteger(l.number));
};
