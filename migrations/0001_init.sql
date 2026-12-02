PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS draws (
  id TEXT PRIMARY KEY,
  organizer_token_hash TEXT NOT NULL UNIQUE,
  idempotency_key_hash TEXT NOT NULL UNIQUE,
  idempotency_organizer_token_enc TEXT,
  event_title_enc TEXT,
  participant_count INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_draws_expires_at ON draws(expires_at);
CREATE INDEX IF NOT EXISTS idx_draws_idem_scrub ON draws(created_at) WHERE idempotency_organizer_token_enc IS NOT NULL;

CREATE TABLE IF NOT EXISTS participants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  draw_id TEXT NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_enc TEXT NOT NULL,
  giver_name_enc TEXT NOT NULL,
  receiver_name_enc TEXT NOT NULL,
  revealed_once INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_participants_draw_order ON participants(draw_id, display_order);

CREATE TABLE IF NOT EXISTS daily_metrics (
  metric_date TEXT PRIMARY KEY,
  draws_created INTEGER NOT NULL DEFAULT 0,
  participants_total INTEGER NOT NULL DEFAULT 0,
  reveals_count INTEGER NOT NULL DEFAULT 0,
  recoveries_count INTEGER NOT NULL DEFAULT 0,
  deletes_count INTEGER NOT NULL DEFAULT 0
);
