// The player's album: packs on hand, stamps owned, and a pack being opened.
// For now every player is a guest: the album lives in this browser's localStorage, and the
// very first visit (nothing saved here yet) starts with one free pack. Guests draw on the device.
import { useSyncExternalStore } from 'react';
import { drawPack, parseStampKey, stampKey, type StampRef } from '../shared/draw';

export interface Album {
  packs: number;
  owned: Record<string, number>;     // stampKey -> how many
  opening: StampRef[] | null;        // drawn but not yet filed; survives a reload
}

const KEY = 'perforate:guest-album';
const EMPTY: Album = { packs: 0, owned: {}, opening: null };
// A first visit (no album saved in this browser yet) starts with one free pack.
const FIRST_VISIT: Album = { packs: 1, owned: {}, opening: null };

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

// Anything malformed in storage is dropped rather than trusted.
const read = (): Album => {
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
    return { packs: isCount(v.packs) ? v.packs : 0, owned, opening: opening && opening.length ? opening : null };
  } catch (err) {
    console.error('Could not read the guest album; starting fresh', err);
    return EMPTY;
  }
};

const write = (a: Album): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch (err) {
    console.error('Could not save the guest album', err);
  }
};

let album: Album = read();
// Saving right away marks the free pack as given, so later visits don't get another.
try {
  if (!localStorage.getItem(KEY)) write(album);
} catch (err) {
  console.error('This browser blocks storage; the guest album will not be kept', err);
}
const listeners = new Set<() => void>();

const save = (next: Album): void => {
  album = next;
  write(album);
  listeners.forEach((l) => l());
};

// Another tab changed the album: pick it up.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  album = read();
  listeners.forEach((l) => l());
});

export const useAlbum = (): Album =>
  useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => album,
  );

export const countOf = (a: Album, s: StampRef): number => a.owned[stampKey(s)] ?? 0;

/** Uses a pack on hand and draws its stamps. They join the album when filed. */
export const openPack = (recipeIds: string[]): void => {
  if (album.opening) return; // finish the pack you're holding first
  if (album.packs < 1) throw new Error('No packs on hand');
  save({ ...album, packs: album.packs - 1, opening: drawPack(recipeIds) });
};

/** Files the opened pack into the album; repeats raise the count. */
export const filePack = (): void => {
  if (!album.opening) return;
  const owned = { ...album.owned };
  for (const s of album.opening) owned[stampKey(s)] = (owned[stampKey(s)] ?? 0) + 1;
  save({ ...album, owned, opening: null });
};

/** How many of a series' six numbers (not the misprint) the album holds. */
export const numbersOwned = (a: Album, recipeId: string): number =>
  [1, 2, 3, 4, 5, 6].filter((n) => (a.owned[`${recipeId}:${n}`] ?? 0) > 0).length;

export interface AlbumStats { total: number; kinds: number; ofKinds: number; done: number }

// Totals across series that still exist in LoomSeed.
export const albumStats = (a: Album, recipeIds: string[]): AlbumStats => {
  let total = 0, kinds = 0, done = 0;
  for (const id of recipeIds) {
    for (let n = 0; n <= 6; n++) {
      const c = a.owned[`${id}:${n}`] ?? 0;
      total += c;
      if (c > 0) kinds += 1;
    }
    if (numbersOwned(a, id) === 6) done += 1;
  }
  return { total, kinds, ofKinds: recipeIds.length * 7, done };
};
