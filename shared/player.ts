// What a player's album looks like over the wire, and the rules for usernames and passwords.
// Shared so the sign-up form and the server agree.
import type { StampRef } from './draw';

export interface Album {
  packs: number;
  owned: Record<string, number>;     // stampKey -> how many
  opening: StampRef[] | null;        // drawn but not yet filed
  claimed: string[];                 // recipe ids whose series bonus has been paid
  roundsWon: number;                 // Sort the mail rounds won
  lookalikes: boolean;               // lookalike rounds unlocked (after 3 wins); stays unlocked
}

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;
const USERNAME_OK = /^[A-Za-z0-9_-]+$/;

/** Null when fine, otherwise a friendly reason. */
export const usernameProblem = (u: string): string | null => {
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return `Usernames are ${USERNAME_MIN} to ${USERNAME_MAX} characters.`;
  if (!USERNAME_OK.test(u)) return 'Usernames can use letters, numbers, - and _.';
  return null;
};

export const passwordProblem = (p: string): string | null => {
  if (p.length < PASSWORD_MIN) return `Passwords need at least ${PASSWORD_MIN} characters.`;
  if (p.length > PASSWORD_MAX) return `Passwords can be up to ${PASSWORD_MAX} characters.`;
  return null;
};
