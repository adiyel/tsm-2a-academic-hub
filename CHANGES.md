# December 2026 update

## Deploy in this order
1. **Run `db/migrations/2026-12-update.sql`** in your database's SQL editor (safe to run twice).
   It adds the new user columns and the `login_attempts` table, marks official materials as verified,
   and repairs older quizzes whose questions had different `exam_id`s.
2. Deploy the code. `AUTH_SECRET` and `ADMIN_PASSWORD` must be set (as before).
3. Optional: in the migration file, remove the `--` in front of the last `UPDATE users ...` line to make
   every existing student choose a new password at their next login.

## Bug fixes
- Students can delete their own uploads, and admin controls no longer need a student login (`/api/auth/me` returns `userId`; the admin session is checked separately).
- `schema.sql` now matches the code (`last_seen_at`, `must_change_password`, `reset_requested_at`, `login_attempts`). The unused events code was removed instead of adding an `events` table.
- Materials only accept Midterm / Finals (what the database allows). Upload errors no longer expose database messages.
- Community uploads are labelled **Unverified** until you verify them; official uploads are verified automatically.
- All dates use one Philippine-time formatter (`lib/datetime.js`), including the countdown, quiz cards and the admin date field.
- "Since your last visit" stays until the student presses **Mark as seen**, only shows the newest items, and looks back at most 14 days.
- Quiz links on the home page use the exam id, and the Admin tile only shows for admins.

## Clean-up
- Fisher–Yates shuffle (`lib/shuffle.js`), tracking the correct answer by position.
- No more `alert()`, `console.log` or leftover "Fixed:" comments; the admin forms show inline messages.

## Accounts
- **Rate limiting:** 5 wrong passwords per email (20 per IP) every 15 minutes; admin login 5 per IP.
- **Forced password change:** new accounts and admin resets must pick a new password (min. 8 characters) at login.
- **Forgot password:** students request a reset on `/forgot-password`; you see it in **Admin → Students** and press **Reset password** to get a one-time temporary password to send them. No email service needed.
- The admin form no longer pre-fills a starting password; use **Generate**.

## New features
- **Quiz editor** (Admin → Quizzes & Exams): create, edit, reorder, duplicate and delete quizzes without writing JSON. JSON import is still there under "Advanced".
- **Installable app (PWA):** manifest, icons, offline page, service worker and an install banner (Install button on Android/Chrome, "Share → Add to Home Screen" hint on iPhone/iPad). Installing only works on the live HTTPS site, not on localhost.

## Not tested here
This was checked for syntax and its logic was tested in isolation, but I couldn't run `next build` or a real database in the sandbox. After deploying, try: a wrong-password lockout, a forgot-password request and reset, creating and editing a quiz, and Add to Home Screen on a phone.
