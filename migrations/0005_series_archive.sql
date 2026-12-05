-- Perforate's own copy of every LoomSeed recipe it has served as a series. When a recipe is
-- deleted in LoomSeed, this copy keeps its stamps printable: the series is shown as retired.
-- name is the name players saw (Nae's own, or the generated one).
CREATE TABLE IF NOT EXISTS series_archive (
  recipe_id TEXT PRIMARY KEY,
  board TEXT NOT NULL,
  name TEXT NOT NULL,
  params TEXT NOT NULL,
  seed INTEGER NOT NULL,
  colors TEXT NOT NULL,
  created_at TEXT NOT NULL
);
