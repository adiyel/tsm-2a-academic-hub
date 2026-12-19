-- TSM 2A Academic Hub: migration for update 10 (suggestion box)
-- Safe to run more than once. Run it BEFORE deploying the new code.
-- (The backup download needs no database change.)

BEGIN;

-- Messages students send to the class admin. user_id stays empty for messages sent without a name,
-- so nothing in this table can say who wrote them.
CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS suggestions_status_idx ON suggestions (status, created_at DESC);

COMMIT;
