// A signed-in player's album in D1: packs on hand, owned stamps, and the pack being opened.
// Each change is one guarded statement or one batch (a transaction), so double clicks
// and two open tabs can't spend a pack twice or file it twice.
import { drawPack, parseStampKey, stampKey, type StampRef } from '../shared/draw';
import type { Album } from '../shared/player';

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
  const [player, stamps] = await db.batch([
    db.prepare('SELECT packs, opening FROM players WHERE id = ?1').bind(playerId),
    db.prepare('SELECT recipe_id, number, count FROM stamps WHERE player_id = ?1 AND count > 0').bind(playerId),
  ]);
  const p = (player.results as { packs: number; opening: string | null }[])[0];
  if (!p) throw new Error('Player not found');
  const owned: Record<string, number> = {};
  for (const s of stamps.results as { recipe_id: string; number: number; count: number }[]) {
    owned[stampKey({ recipeId: s.recipe_id, number: s.number })] = s.count;
  }
  return { packs: p.packs, owned, opening: parseOpening(p.opening) };
};

/** Spends a pack and draws it. False when there's no pack on hand or one is already open. */
export const openPack = async (db: D1Database, playerId: string, recipeIds: string[]): Promise<boolean> => {
  const res = await db
    .prepare('UPDATE players SET packs = packs - 1, opening = ?2 WHERE id = ?1 AND packs > 0 AND opening IS NULL')
    .bind(playerId, JSON.stringify(drawPack(recipeIds)))
    .run();
  return res.meta.changes === 1;
};

/** Moves the opened pack into owned stamps. The second statement empties it, so filing twice adds nothing. */
export const filePack = async (db: D1Database, playerId: string): Promise<void> => {
  await db.batch([
    db.prepare(
      `INSERT INTO stamps (player_id, recipe_id, number, count)
       SELECT ?1, json_extract(j.value, '$.recipeId'), json_extract(j.value, '$.number'), count(*)
       FROM players p, json_each(p.opening) j
       WHERE p.id = ?1 AND p.opening IS NOT NULL
       GROUP BY 2, 3
       ON CONFLICT (player_id, recipe_id, number) DO UPDATE SET count = count + excluded.count`,
    ).bind(playerId),
    db.prepare('UPDATE players SET opening = NULL WHERE id = ?1').bind(playerId),
  ]);
};
