-- RUN THIS ONE FILE if you are updating from update 4 straight to update 6. It contains the migrations for update 5 and update 6 (safe to run twice).

-- TSM 2A Academic Hub: migration for update 5 (first-login guide, Activity tab)
-- Safe to run more than once. Run it BEFORE deploying the new code.

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_done_at TIMESTAMPTZ;

COMMIT;

-- OPTIONAL: every existing student will see the short first-login guide once at their next login.
-- If you would rather only show it to students who are created from now on, run this too:
-- UPDATE users SET welcome_done_at = NOW();


-- TSM 2A Academic Hub: migration for update 6 (polls, officers and elections, social links, notification choices)
-- Safe to run more than once. Run it BEFORE deploying the new code.

BEGIN;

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

COMMIT;
