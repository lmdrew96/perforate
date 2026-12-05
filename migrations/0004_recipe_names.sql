-- Generated names for LoomSeed recipes that still have LoomSeed's default name.
-- Saved the first time a recipe is seen, so a name never changes even if the word banks do.
-- Lives in Perforate's database: LoomSeed itself is never written to.
CREATE TABLE IF NOT EXISTS recipe_names (
  recipe_id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL
);
