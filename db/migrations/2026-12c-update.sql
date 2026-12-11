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
