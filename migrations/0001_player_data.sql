-- Player data. Stamps are stored as (recipe id, number, count) only: the art is
-- drawn in the browser from LoomSeed's recipe plus a fixed seed, never stored.

-- One row per signed-up player. Packs on hand and sort-the-mail progress live
-- here because each is a single value per player.
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  packs INTEGER NOT NULL DEFAULT 0 CHECK (packs >= 0),
  rounds_won INTEGER NOT NULL DEFAULT 0 CHECK (rounds_won >= 0),
  lookalikes_unlocked INTEGER NOT NULL DEFAULT 0 CHECK (lookalikes_unlocked IN (0, 1)),
  created_at TEXT NOT NULL
);

-- Sign-in sessions. The cookie holds a random token; only its SHA-256 is
-- stored, so a database leak doesn't hand out live cookies.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_player ON sessions (player_id);

-- Stamps a player owns. number 1 is the original, 2 to 6 the printings,
-- 0 the misprint. count above 1 means spares.
CREATE TABLE IF NOT EXISTS stamps (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL,
  number INTEGER NOT NULL CHECK (number BETWEEN 0 AND 6),
  count INTEGER NOT NULL CHECK (count >= 0),
  PRIMARY KEY (player_id, recipe_id, number)
);

-- Series bonus packs already paid out, so each series pays once per player.
CREATE TABLE IF NOT EXISTS bonuses (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL,
  claimed_at TEXT NOT NULL,
  PRIMARY KEY (player_id, recipe_id)
);
