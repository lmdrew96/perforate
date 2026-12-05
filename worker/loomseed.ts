// Reads Nae's saved recipes from LoomSeed's database. READ-ONLY: Perforate never
// writes to LoomSeed. D1 can't make a binding read-only, so every LoomSeed query
// lives in this file and each one is a SELECT. Keep it that way.
import { KIND, type BoardId, type Series } from '../shared/series';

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

// Every saved recipe, oldest first, so a new recipe becomes the newest series at the end of the album.
export const listSeries = async (db: D1Database): Promise<Series[]> => {
  const { results } = await db
    .prepare('SELECT id, board, name, params, seed, colors, created_at FROM recipes ORDER BY created_at ASC')
    .all<RecipeRow>();
  const series: Series[] = [];
  for (const row of results) {
    const s = toSeries(row);
    if (s) series.push(s);
    else console.warn('Skipped a LoomSeed recipe Perforate could not read', row.id);
  }
  return series;
};
