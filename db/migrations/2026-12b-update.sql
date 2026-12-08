-- TSM 2A Academic Hub: migration for the second December 2026 update
-- Safe to run more than once. Run it BEFORE deploying the new code.

BEGIN;

-- "Helpful" votes on reviewers (one per student per material)
CREATE TABLE IF NOT EXISTS material_votes (
  material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (material_id, user_id)
);

-- "Report this link" (one report per student per material)
CREATE TABLE IF NOT EXISTS material_reports (
  id BIGSERIAL PRIMARY KEY,
  material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (material_id, user_id)
);
CREATE INDEX IF NOT EXISTS material_reports_material_idx ON material_reports (material_id);

-- Phones/browsers that turned on push notifications
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);

COMMIT;
