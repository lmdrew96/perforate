// Reads Nae's saved recipes from LoomSeed's database. READ-ONLY: Perforate never
// writes to LoomSeed. D1 can't make a binding read-only, so every LoomSeed query
// lives in this file and each one is a SELECT. Keep it that way.
//
// Recipes still carrying LoomSeed's default name get a generated one, saved in
// Perforate's own database (recipe_names) the first time, so it stays put.
import { generateName, isDefaultName } from '../shared/names';
import { KIND, type BoardId, type Series } from '../shared/series';
import { BY_ID } from '../src/stamps/techniques';

interface RecipeRow {
  id: string;
  board: string;
  name: string;
  params: string;
  seed: number;
  colors: string;
  created_at: string;
}

const isBoard = (b: string): b is BoardId => b in KIND;

// LoomSeed names a new recipe after its technique or preset, numbered when it repeats.
const defaultsFor = (board: BoardId): string[] => [BY_ID[board].title, ...BY_ID[board].presets.map((p) => p.label)];

const toSeries = (r: RecipeRow): Series | null => {
  if (!isBoard(r.board)) return null;
  try {
    const params = JSON.parse(r.params);
    const colors = JSON.parse(r.colors);
    if (!params || typeof params !== 'object' || !Array.isArray(colors)) return null;
    return { id: r.id, name: r.name, board: r.board, params, seed: r.seed, colors, createdAt: r.created_at };
  } catch {
    return null;
  }
};

// Gives every default-named series its saved name, rolling and saving one for any that don't have one yet.
const nameSeries = async (db: D1Database, series: Series[]): Promise<Series[]> => {
  const generic = new Set(series.filter((s) => isDefaultName(s.name, defaultsFor(s.board))).map((s) => s.id));
  if (generic.size === 0) return series;

  const { results } = await db.prepare('SELECT recipe_id, name FROM recipe_names').all<{ recipe_id: string; name: string }>();
  const saved = new Map(results.map((r) => [r.recipe_id, r.name]));
  // Names in use: the ones Nae chose herself, plus every saved generated name.
  const taken = new Set([...series.filter((s) => !generic.has(s.id)).map((s) => s.name), ...saved.values()].map((n) => n.toLowerCase()));

  const fresh: { id: string; name: string }[] = [];
  for (const s of series) {
    if (!generic.has(s.id) || saved.has(s.id)) continue;
    const name = generateName(s.seed, s.board, taken);
    taken.add(name.toLowerCase());
    saved.set(s.id, name);
    fresh.push({ id: s.id, name });
  }
  if (fresh.length) {
    const now = new Date().toISOString();
    // OR IGNORE: if another request saved a name first, its name wins and we read it next time.
    await db.batch(fresh.map((f) => db.prepare('INSERT OR IGNORE INTO recipe_names (recipe_id, name, created_at) VALUES (?1, ?2, ?3)').bind(f.id, f.name, now)));
  }
  return series.map((s) => (generic.has(s.id) ? { ...s, name: saved.get(s.id) ?? s.name } : s));
};

// Every saved recipe, oldest first, so a new recipe becomes the newest series at the end of the album.
export const listSeries = async (loomseed: D1Database, db: D1Database): Promise<Series[]> => {
  const { results } = await loomseed
    .prepare('SELECT id, board, name, params, seed, colors, created_at FROM recipes ORDER BY created_at ASC')
    .all<RecipeRow>();
  const series: Series[] = [];
  for (const row of results) {
    const s = toSeries(row);
    if (s) series.push(s);
    else console.warn('Skipped a LoomSeed recipe Perforate could not read', row.id);
  }
  return nameSeries(db, series);
};
