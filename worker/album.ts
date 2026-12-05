// A signed-in player's album in D1: packs on hand, owned stamps, and the pack being opened.
// Each change is one guarded statement or one batch (a transaction), so double clicks
// and two open tabs can't spend a pack twice or file it twice.
import { completedSeries, drawPack, parseStampKey, stampKey, tradeNeeds, type StampRef } from '../shared/draw';
import type { Album } from '../shared/player';
import { dealRound, gradeRound, isSortRound, LOOKALIKE_UNLOCK, WIN_SCORE, type RoundKind, type SortRound } from '../shared/sort';

const parseOpening = (raw: string | null): StampRef[] | null => {
  if (!raw) return null;
  try {
    const list = JSON.parse(raw) as StampRef[];
    const refs = list.map((s) => parseStampKey(stampKey(s))).filter((s): s is StampRef => !!s);
    return refs.length ? refs : null;
  } catch {
    return null;
  }
};

export const readAlbum = async (db: D1Database, playerId: string): Promise<Album> => {
  const [player, stamps, bonuses] = await db.batch([
    db.prepare('SELECT packs, opening, rounds_won, lookalikes_unlocked FROM players WHERE id = ?1').bind(playerId),
    db.prepare('SELECT recipe_id, number, count FROM stamps WHERE player_id = ?1 AND count > 0').bind(playerId),
    db.prepare('SELECT recipe_id FROM bonuses WHERE player_id = ?1').bind(playerId),
  ]);
  const p = (player.results as { packs: number; opening: string | null; rounds_won: number; lookalikes_unlocked: number }[])[0];
  if (!p) throw new Error('Player not found');
  const owned: Record<string, number> = {};
  for (const s of stamps.results as { recipe_id: string; number: number; count: number }[]) {
    owned[stampKey({ recipeId: s.recipe_id, number: s.number })] = s.count;
  }
  const claimed = (bonuses.results as { recipe_id: string }[]).map((b) => b.recipe_id);
  return { packs: p.packs, owned, opening: parseOpening(p.opening), claimed, roundsWon: p.rounds_won, lookalikes: p.lookalikes_unlocked === 1 };
};

/** Spends a pack and draws it. False when there's no pack on hand or one is already open. */
export const openPack = async (db: D1Database, playerId: string, recipeIds: string[]): Promise<boolean> => {
  const res = await db
    .prepare('UPDATE players SET packs = packs - 1, opening = ?2 WHERE id = ?1 AND packs > 0 AND opening IS NULL')
    .bind(playerId, JSON.stringify(drawPack(recipeIds)))
    .run();
  return res.meta.changes === 1;
};

/**
 * Moves the opened pack into owned stamps, then pays a bonus pack for each series it completed.
 * Emptying the pack means filing twice adds nothing; the bonuses table's key means a series pays once,
 * and changes() pays exactly as many packs as bonus rows were just added.
 * Returns the recipe ids whose bonus this filing paid.
 */
export const filePack = async (db: D1Database, playerId: string): Promise<string[]> => {
  const now = new Date().toISOString();
  const results = await db.batch([
    db.prepare(
      `INSERT INTO stamps (player_id, recipe_id, number, count)
       SELECT ?1, json_extract(j.value, '$.recipeId'), json_extract(j.value, '$.number'), count(*)
       FROM players p, json_each(p.opening) j
       WHERE p.id = ?1 AND p.opening IS NOT NULL
       GROUP BY 2, 3
       ON CONFLICT (player_id, recipe_id, number) DO UPDATE SET count = count + excluded.count`,
    ).bind(playerId),
    db.prepare('UPDATE players SET opening = NULL WHERE id = ?1').bind(playerId),
    db.prepare(
      `INSERT INTO bonuses (player_id, recipe_id, claimed_at)
       SELECT ?1, recipe_id, ?2 FROM stamps
       WHERE player_id = ?1 AND number BETWEEN 1 AND 6 AND count > 0
       GROUP BY recipe_id HAVING count(DISTINCT number) = 6
       ON CONFLICT DO NOTHING`,
    ).bind(playerId, now),
    db.prepare('UPDATE players SET packs = packs + changes() WHERE id = ?1').bind(playerId),
    db.prepare('SELECT recipe_id FROM bonuses WHERE player_id = ?1 AND claimed_at = ?2').bind(playerId, now),
  ]);
  return (results[4].results as { recipe_id: string }[]).map((r) => r.recipe_id);
};

// A guest's album comes from their browser, so it can't be verified; these caps just keep
// nonsense out. Players don't trade with each other, so an inflated album only affects its owner.
const MAX_GUEST_PACKS = 50;
const MAX_GUEST_COUNT = 99;
const MAX_GUEST_ROUNDS = 10_000;

/** Moves a guest's album into a brand-new account. Anything malformed or unknown is dropped. */
export const importGuestAlbum = async (db: D1Database, playerId: string, raw: unknown, recipeIds: string[]): Promise<void> => {
  if (!raw || typeof raw !== 'object') return;
  const g = raw as { packs?: unknown; owned?: unknown; opening?: unknown; roundsWon?: unknown; lookalikes?: unknown };
  const known = new Set(recipeIds);
  const owned = new Map<string, number>();
  const add = (key: string, n: number): void => {
    const ref = parseStampKey(key);
    if (!ref || !known.has(ref.recipeId) || !Number.isInteger(n) || n < 1) return;
    owned.set(key, Math.min(MAX_GUEST_COUNT, (owned.get(key) ?? 0) + n));
  };
  if (g.owned && typeof g.owned === 'object') for (const [k, n] of Object.entries(g.owned)) add(k, Number(n));
  // A pack the guest drew but hadn't filed comes along as filed.
  if (Array.isArray(g.opening)) for (const s of g.opening.slice(0, 5)) if (s && typeof s.recipeId === 'string') add(stampKey(s), 1);
  const packs = Number.isInteger(g.packs) ? Math.max(0, Math.min(MAX_GUEST_PACKS, g.packs as number)) : 0;
  const roundsWon = Number.isInteger(g.roundsWon) ? Math.max(0, Math.min(MAX_GUEST_ROUNDS, g.roundsWon as number)) : 0;
  const lookalikes = g.lookalikes === true || roundsWon >= LOOKALIKE_UNLOCK ? 1 : 0;

  const stmts = [
    db.prepare('UPDATE players SET packs = ?2, rounds_won = ?3, lookalikes_unlocked = ?4 WHERE id = ?1').bind(playerId, packs, roundsWon, lookalikes),
  ];
  for (const [key, count] of owned) {
    const ref = parseStampKey(key)!;
    stmts.push(db.prepare('INSERT INTO stamps (player_id, recipe_id, number, count) VALUES (?1, ?2, ?3, ?4)').bind(playerId, ref.recipeId, ref.number, count));
  }
  // The guest already got the bonus pack for any series they finished on the device.
  const done = completedSeries(Object.fromEntries(owned));
  const now = new Date().toISOString();
  for (const id of done) stmts.push(db.prepare('INSERT INTO bonuses (player_id, recipe_id, claimed_at) VALUES (?1, ?2, ?3)').bind(playerId, id, now));
  await db.batch(stmts);
};

/** Deals a new Sort the mail round, replacing any unfinished one. Null if lookalikes aren't unlocked yet. */
export const dealSort = async (db: D1Database, playerId: string, recipeIds: string[], kind: RoundKind): Promise<SortRound | null> => {
  if (kind === 'lookalike' && !(await readAlbum(db, playerId)).lookalikes) return null;
  const round = dealRound(recipeIds, kind);
  await db.prepare('UPDATE players SET sort_round = ?2 WHERE id = ?1').bind(playerId, JSON.stringify(round)).run();
  return round;
};

/**
 * Grades the player's round and pays a pack for 6 of 8 or better. Clearing the round only
 * if it's still the one we read means a round can't be graded (or paid) twice.
 */
export const finishSort = async (db: D1Database, playerId: string, answers: unknown): Promise<{ score: number; earned: boolean } | null> => {
  const row = await db.prepare('SELECT sort_round FROM players WHERE id = ?1').bind(playerId).first<{ sort_round: string | null }>();
  if (!row?.sort_round) return null;
  let round: unknown;
  try { round = JSON.parse(row.sort_round); } catch { round = null; }
  if (!isSortRound(round)) return null;
  const score = gradeRound(round, answers);
  const earned = score >= WIN_SCORE;
  const res = await db
    .prepare(`UPDATE players SET sort_round = NULL,
      packs = packs + ?3, rounds_won = rounds_won + ?3,
      lookalikes_unlocked = CASE WHEN rounds_won + ?3 >= ?4 THEN 1 ELSE lookalikes_unlocked END
      WHERE id = ?1 AND sort_round = ?2`)
    .bind(playerId, row.sort_round, earned ? 1 : 0, LOOKALIKE_UNLOCK)
    .run();
  return res.meta.changes === 1 ? { score, earned } : null;
};

/**
 * Hands in 3 spares for a pack. A count that would drop below 1 becomes NULL, which breaks the
 * NOT NULL rule and rolls the whole batch back, so a trade either fully happens or not at all.
 */
export const tradeIn = async (db: D1Database, playerId: string, picks: unknown): Promise<boolean> => {
  const need = tradeNeeds((await readAlbum(db, playerId)).owned, picks);
  if (!need) return false;
  const stmts = [...need].map(([key, n]) => {
    const ref = parseStampKey(key)!;
    return db
      .prepare('UPDATE stamps SET count = CASE WHEN count - ?4 >= 1 THEN count - ?4 ELSE NULL END WHERE player_id = ?1 AND recipe_id = ?2 AND number = ?3')
      .bind(playerId, ref.recipeId, ref.number, n);
  });
  stmts.push(db.prepare('UPDATE players SET packs = packs + 1 WHERE id = ?1').bind(playerId));
  try {
    await db.batch(stmts);
    return true;
  } catch (err) {
    if (String(err).includes('NOT NULL')) return false; // spares ran out in the meantime
    throw err;
  }
};
