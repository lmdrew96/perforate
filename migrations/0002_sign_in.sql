-- Wrong-password tries, per IP (hashed, never raw), so password guessing gets locked out.
CREATE TABLE IF NOT EXISTS sign_in_failures (
  ip_hash TEXT NOT NULL,
  failed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sign_in_failures_ip ON sign_in_failures (ip_hash, failed_at);

-- A pack drawn but not yet filed, as JSON [{recipeId, number}, ...]; NULL when none.
-- Kept on the player so a reload mid-opening can't redraw the pack.
ALTER TABLE players ADD COLUMN opening TEXT;
