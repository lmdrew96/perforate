// The album at the counter, and who's holding it.
// - A guest's album lives in this browser's localStorage. The very first visit (nothing saved
//   here yet) starts with one free pack. Guests draw their packs on the device.
// - A signed-in player's album lives on the server; packs are drawn and filed there.
import { useSyncExternalStore } from 'react';
import { completedSeries, drawPack, parseStampKey, stampKey, tradeNeeds, type StampRef } from '../shared/draw';
import type { Album } from '../shared/player';
import type { Series } from '../shared/series';
import { dealRound, gradeRound, LOOKALIKE_UNLOCK, WIN_SCORE, type RoundKind, type SortRound } from '../shared/sort';

export type { Album } from '../shared/player';

export interface Account { status: 'checking' | 'guest' | 'player'; username: string | null }
interface Snapshot { account: Account; album: Album }

const KEY = 'perforate:guest-album';
const EMPTY: Album = { packs: 0, owned: {}, opening: null, claimed: [], roundsWon: 0, lookalikes: false };
const FIRST_VISIT: Album = { ...EMPTY, packs: 1 };

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

// Anything malformed in storage is dropped rather than trusted.
const readGuest = (): Album => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return FIRST_VISIT;
    const v = JSON.parse(raw) as Partial<Album>;
    const owned: Record<string, number> = {};
    for (const [k, n] of Object.entries(v.owned ?? {})) if (parseStampKey(k) && isCount(n) && n > 0) owned[k] = n;
    const opening = Array.isArray(v.opening)
      ? v.opening
        .map((s) => (s && typeof s.recipeId === 'string' ? parseStampKey(stampKey(s)) : null))
        .filter((s): s is StampRef => !!s)
      : null;
    const claimed = Array.isArray(v.claimed) ? v.claimed.filter((c): c is string => typeof c === 'string') : [];
    const roundsWon = isCount(v.roundsWon) ? v.roundsWon : 0;
    return {
      packs: isCount(v.packs) ? v.packs : 0, owned, opening: opening && opening.length ? opening : null, claimed,
      roundsWon, lookalikes: v.lookalikes === true || roundsWon >= LOOKALIKE_UNLOCK,
    };
  } catch (err) {
    console.error('Could not read the guest album; starting fresh', err);
    return EMPTY;
  }
};

const writeGuest = (a: Album): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch (err) {
    console.error('Could not save the guest album', err);
  }
};

let guest = readGuest();
// Saving right away marks the free pack as given, so later visits don't get another.
try {
  if (!localStorage.getItem(KEY)) writeGuest(guest);
} catch (err) {
  console.error('This browser blocks storage; the guest album will not be kept', err);
}

let account: Account = { status: 'checking', username: null };
let player: Album | null = null;
let snap: Snapshot = { account, album: guest };
const listeners = new Set<() => void>();

const emit = (): void => {
  snap = { account, album: account.status === 'player' && player ? player : guest };
  listeners.forEach((l) => l());
};

const saveGuest = (next: Album): void => {
  guest = next;
  writeGuest(guest);
  emit();
};

// Another tab changed the guest album: pick it up.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  guest = readGuest();
  emit();
});

type ServerReply = {
  player: { username: string } | null; album?: Album; error?: string;
  round?: SortRound; score?: number; earned?: boolean; bonuses?: string[];
};

const call = async (path: string, body?: unknown): Promise<ServerReply> => {
  const res = await fetch(path, {
    method: body === undefined && path === '/api/me' ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as ServerReply;
  if (!res.ok) throw new Error(data.error || `The counter didn't answer (${res.status}).`);
  return data;
};

const take = (r: ServerReply): void => {
  if (r.player && r.album) {
    account = { status: 'player', username: r.player.username };
    player = r.album;
  } else {
    account = { status: 'guest', username: null };
    player = null;
  }
  emit();
};

// Who's here? Until the server answers, screens wait rather than flash the guest album.
call('/api/me').then(take, (err: unknown) => {
  console.error('Could not check the sign-in; carrying on as a guest', err);
  account = { status: 'guest', username: null };
  emit();
});

const subscribe = (l: () => void): (() => void) => { listeners.add(l); return () => listeners.delete(l); };
const useSnapshot = (): Snapshot => useSyncExternalStore(subscribe, () => snap);

export const useAlbum = (): Album => useSnapshot().album;
export const useAccount = (): Account => useSnapshot().account;

/** Uses a pack on hand and draws its stamps. They join the album when filed. */
export const openPack = async (recipeIds: string[]): Promise<void> => {
  if (account.status === 'player') return take(await call('/api/packs/open', {}));
  if (guest.opening) return; // finish the pack you're holding first
  if (guest.packs < 1) throw new Error('No packs on hand.');
  saveGuest({ ...guest, packs: guest.packs - 1, opening: drawPack(recipeIds) });
};

/**
 * Files the opened pack into the album; repeats raise the count. Any series it completes
 * pays its one-time bonus pack. Returns the recipe ids whose bonus was just paid.
 */
export const filePack = async (): Promise<string[]> => {
  if (account.status === 'player') {
    const r = await call('/api/packs/file', {});
    take(r);
    return r.bonuses ?? [];
  }
  if (!guest.opening) return [];
  const owned = { ...guest.owned };
  for (const s of guest.opening) owned[stampKey(s)] = (owned[stampKey(s)] ?? 0) + 1;
  const fresh = completedSeries(owned).filter((id) => !guest.claimed.includes(id));
  saveGuest({ ...guest, owned, opening: null, packs: guest.packs + fresh.length, claimed: [...guest.claimed, ...fresh] });
  return fresh;
};

/** Signing up takes the guest album along; this browser's guest album then starts empty (no second free pack). */
export const signUp = async (username: string, password: string): Promise<void> => {
  const reply = await call('/api/signup', { username, password, guestAlbum: guest });
  guest = EMPTY;
  writeGuest(guest);
  take(reply);
};

// The sign-up nudge shows once, after a guest files their first pack.
const NUDGE_KEY = 'perforate:nudge-seen';
export const shouldNudge = (): boolean => {
  if (account.status !== 'guest') return false;
  try {
    if (localStorage.getItem(NUDGE_KEY)) return false;
    localStorage.setItem(NUDGE_KEY, '1');
    return true;
  } catch (err) {
    console.error('Could not remember the sign-up nudge', err);
    return false;
  }
};
export const signIn = async (username: string, password: string): Promise<void> => take(await call('/api/signin', { username, password }));
export const signOut = async (): Promise<void> => take(await call('/api/signout', {}));

/** Hands in 3 spares (stamp keys; the same key twice means two of its spares) for a pack. */
export const tradeIn = async (picks: string[]): Promise<void> => {
  if (account.status === 'player') return take(await call('/api/trade', { picks }));
  const need = tradeNeeds(guest.owned, picks);
  if (!need) throw new Error('Pick 3 spares you still have.');
  const owned = { ...guest.owned };
  for (const [k, n] of need) owned[k] -= n;
  saveGuest({ ...guest, owned, packs: guest.packs + 1 });
};

// A guest's sorting round lives only in memory: reloading mid-round just means a new sack.
let guestRound: SortRound | null = null;

/** Deals a Sort the mail round: the server deals for players, the device for guests. */
export const dealSort = async (recipeIds: string[], kind: RoundKind): Promise<SortRound> => {
  if (account.status === 'player') {
    const r = await call('/api/sort/deal', { kind });
    if (!r.round) throw new Error("The postmaster didn't hand over a sack.");
    return r.round;
  }
  if (kind === 'lookalike' && !guest.lookalikes) throw new Error(`Win ${LOOKALIKE_UNLOCK} rounds to unlock lookalikes.`);
  guestRound = dealRound(recipeIds, kind);
  return guestRound;
};

/** Grades the round; 6 of 8 or better earns a pack. */
export const finishSort = async (answers: string[]): Promise<{ score: number; earned: boolean }> => {
  if (account.status === 'player') {
    const r = await call('/api/sort/finish', { answers });
    take(r);
    return { score: r.score ?? 0, earned: !!r.earned };
  }
  if (!guestRound) throw new Error('That round is already finished. Open a new mail sack.');
  const score = gradeRound(guestRound, answers);
  guestRound = null;
  const earned = score >= WIN_SCORE;
  if (earned) {
    const roundsWon = guest.roundsWon + 1;
    saveGuest({ ...guest, packs: guest.packs + 1, roundsWon, lookalikes: guest.lookalikes || roundsWon >= LOOKALIKE_UNLOCK });
  }
  return { score, earned };
};

/** How many of a series' six numbers (not the misprint) the album holds. */
export const numbersOwned = (a: Album, recipeId: string): number =>
  [1, 2, 3, 4, 5, 6].filter((n) => (a.owned[`${recipeId}:${n}`] ?? 0) > 0).length;

export interface AlbumStats { total: number; kinds: number; ofKinds: number; done: number }

// Totals across every series, retired ones included; "of N kinds" counts only series still issued.
export const albumStats = (a: Album, series: Series[]): AlbumStats => {
  let total = 0, kinds = 0, done = 0;
  for (const s of series) {
    for (let n = 0; n <= 6; n++) {
      const c = a.owned[`${s.id}:${n}`] ?? 0;
      total += c;
      if (c > 0) kinds += 1;
    }
    if (numbersOwned(a, s.id) === 6) done += 1;
  }
  return { total, kinds, ofKinds: series.filter((s) => !s.retired).length * 7, done };
};
