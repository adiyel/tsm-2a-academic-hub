-- TSM 2A Academic Hub — Complete Schema
-- Generated from live database information_schema
-- Run this to rebuild the database from scratch

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  display_name TEXT,
  always_anonymous BOOLEAN DEFAULT FALSE,
  last_seen_at TIMESTAMPTZ,                          -- "Since your last visit" card on the home page
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE, -- true for new accounts and after an admin reset
  reset_requested_at TIMESTAMPTZ,                     -- set by the "Forgot password" page
  last_active_at TIMESTAMPTZ,                         -- heartbeat while the app is open (Admin → Activity)
  last_login_at TIMESTAMPTZ,
  welcome_done_at TIMESTAMPTZ                         -- set when the first-login guide is finished or skipped
);

-- ============================================================
-- QUESTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS questions (
  id SERIAL PRIMARY KEY,
  topic TEXT NOT NULL,
  question TEXT NOT NULL,
  options JSONB NOT NULL,
  answer_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  quiz_title TEXT,
  exam_date TIMESTAMPTZ,
  exam_type TEXT DEFAULT 'Mock Quiz',
  exam_id UUID DEFAULT gen_random_uuid()
);

-- ============================================================
-- SCORES
-- ============================================================
CREATE TABLE IF NOT EXISTS scores (
  id SERIAL PRIMARY KEY,
  player_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  percent INTEGER NOT NULL,
  duration_seconds INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id INTEGER REFERENCES users(id),
  is_anonymous BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS scores_rank_idx
  ON scores (percent DESC, score DESC, duration_seconds ASC NULLS LAST, created_at ASC);

-- ============================================================
-- ANNOUNCEMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  code TEXT,
  color TEXT DEFAULT '#246b91',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS materials (
  id SERIAL PRIMARY KEY,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE CASCADE,
  term TEXT NOT NULL CHECK (term IN ('midterm', 'finals')),
  type TEXT NOT NULL CHECK (type IN ('official', 'community')),
  title TEXT NOT NULL,
  description TEXT,
  url TEXT NOT NULL,
  uploaded_by INTEGER REFERENCES users(id),
  uploaded_by_name TEXT,
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS materials_lookup_idx 
  ON materials (subject_id, term, type, created_at DESC);

-- ============================================================
-- LOGIN ATTEMPTS (rate limiting)
-- One row per failed attempt; rows older than a day are deleted automatically.
-- ============================================================
CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGSERIAL PRIMARY KEY,
  key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS login_attempts_key_idx
  ON login_attempts (key, created_at);

-- ============================================================
-- MATERIAL VOTES / REPORTS
-- ============================================================
CREATE TABLE IF NOT EXISTS material_votes (
  material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (material_id, user_id)
);

CREATE TABLE IF NOT EXISTS material_reports (
  id BIGSERIAL PRIMARY KEY,
  material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (material_id, user_id)
);
CREATE INDEX IF NOT EXISTS material_reports_material_idx ON material_reports (material_id);

-- ============================================================
-- PUSH NOTIFICATION SUBSCRIPTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);

-- ============================================================
-- UPDATE 6: polls, elections, officers, social links, photos, notification choices
-- ============================================================
-- Notification choices (which categories a student wants)
ALTER TABLE users ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Social links and the Instagram connection (Admin → Social)
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Uploaded photos (officers and candidates), stored as small JPEG/PNG/WebP files
CREATE TABLE IF NOT EXISTS images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type TEXT NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Class polls
CREATE TABLE IF NOT EXISTS polls (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  results_mode TEXT NOT NULL DEFAULT 'after_vote' CHECK (results_mode IN ('after_vote', 'after_close')),
  max_changes INTEGER NOT NULL DEFAULT 2 CHECK (max_changes BETWEEN 0 AND 5),
  closes_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS poll_options (
  id SERIAL PRIMARY KEY,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);

-- One row per student per poll. option_id is empty after the student undoes their vote.
CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_id INTEGER REFERENCES poll_options(id) ON DELETE CASCADE,
  changes_used INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (poll_id, user_id)
);
CREATE INDEX IF NOT EXISTS poll_votes_option_idx ON poll_votes (option_id);

-- Class elections
CREATE TABLE IF NOT EXISTS elections (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  term_label TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  finalized_at TIMESTAMPTZ,
  notified_created_at TIMESTAMPTZ,
  notified_upcoming_at TIMESTAMPTZ,
  notified_started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS election_positions (
  id SERIAL PRIMARY KEY,
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  winner_candidate_id INTEGER
);

CREATE TABLE IF NOT EXISTS election_candidates (
  id SERIAL PRIMARY KEY,
  position_id INTEGER NOT NULL REFERENCES election_positions(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  photo_id UUID REFERENCES images(id) ON DELETE SET NULL,
  platform TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- The primary key allows one vote per student per position, so duplicates are impossible.
CREATE TABLE IF NOT EXISTS election_votes (
  position_id INTEGER NOT NULL REFERENCES election_positions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES election_candidates(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (position_id, user_id)
);
CREATE INDEX IF NOT EXISTS election_votes_candidate_idx ON election_votes (candidate_id);

-- Class officers (current and earlier terms)
CREATE TABLE IF NOT EXISTS officers (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  position_title TEXT NOT NULL,
  photo_id UUID REFERENCES images(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  term_label TEXT NOT NULL DEFAULT 'Current term',
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  election_id INTEGER REFERENCES elections(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- QUICK ALERTS AND CLASS TO-DO LIST (update 7)
-- ============================================================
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

CREATE TABLE IF NOT EXISTS todos (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  details TEXT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  due_at TIMESTAMPTZ,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS todo_checks (
  todo_id INTEGER NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (todo_id, user_id)
);

-- ============================================================
-- SUGGESTION BOX (update 10)
-- ============================================================
CREATE TABLE IF NOT EXISTS suggestions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS suggestions_status_idx ON suggestions (status, created_at DESC);
