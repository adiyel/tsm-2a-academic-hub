-- TSM 2A Academic Hub — migration for the December 2026 update
-- Safe to run more than once. Run it in your database's SQL editor BEFORE deploying the new code.

BEGIN;

-- 1. New columns on users
--    last_seen_at         -> "Since your last visit" card
--    must_change_password -> forced password change after account creation / admin reset
--    reset_requested_at   -> "Forgot password" requests shown in the admin Students tab
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_requested_at TIMESTAMPTZ;

-- 2. Failed-login counter used for rate limiting
CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGSERIAL PRIMARY KEY,
  key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS login_attempts_key_idx ON login_attempts (key, created_at);

-- 3. Official materials are trusted from the start
UPDATE materials SET verified = TRUE WHERE type = 'official' AND verified IS NOT TRUE;

-- 4. Repair older quizzes whose questions each got their own random exam_id.
--    (Adding the exam_id column gave every existing row a different UUID, so an older quiz
--    could open with a single question.) Only quizzes that are split up are touched: all
--    questions with the same title, subject, type and date get one shared exam_id.
WITH split AS MATERIALIZED (
  SELECT quiz_title, topic, exam_type, exam_date, gen_random_uuid() AS new_exam_id
  FROM questions
  GROUP BY quiz_title, topic, exam_type, exam_date
  HAVING COUNT(DISTINCT exam_id) > 1 OR bool_or(exam_id IS NULL)
)
UPDATE questions q
SET exam_id = s.new_exam_id
FROM split s
WHERE q.quiz_title IS NOT DISTINCT FROM s.quiz_title
  AND q.topic      IS NOT DISTINCT FROM s.topic
  AND q.exam_type  IS NOT DISTINCT FROM s.exam_type
  AND q.exam_date  IS NOT DISTINCT FROM s.exam_date;

-- 5. OPTIONAL: make every existing student choose a new password at their next login.
--    Recommended if they are all still on the shared starting password. Remove the leading -- to run it.
-- UPDATE users SET must_change_password = TRUE;

COMMIT;
