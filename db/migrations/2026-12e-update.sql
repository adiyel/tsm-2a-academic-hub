-- TSM 2A Academic Hub: migration for update 7 (quick alerts, class to-do list)
-- Safe to run more than once. Run it BEFORE deploying the new code.
-- (The Facebook posts carousel needs no database change: its settings are saved in site_settings.)

BEGIN;

-- Quick alerts: a history of every class notice sent from Admin → Quick Alerts
CREATE TABLE IF NOT EXISTS class_alerts (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  subject_name TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '/',
  important BOOLEAN NOT NULL DEFAULT FALSE,
  sent_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS class_alerts_created_idx ON class_alerts (created_at DESC);

-- Class to-do list (added by the admin, shown on the home page)
CREATE TABLE IF NOT EXISTS todos (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  details TEXT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  due_at TIMESTAMPTZ,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One row per student per item they ticked off. Each student's ticks are their own.
CREATE TABLE IF NOT EXISTS todo_checks (
  todo_id INTEGER NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (todo_id, user_id)
);

COMMIT;
