-- A haiku for each series, written by Claude Haiku the first time the series is on display at the
-- counter, then kept, so a series' poem never changes and each one is only paid for once.
CREATE TABLE IF NOT EXISTS series_haiku (
  recipe_id TEXT PRIMARY KEY,
  haiku TEXT NOT NULL,
  created_at TEXT NOT NULL
);
