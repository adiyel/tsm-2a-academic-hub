# Update 10: Suggestion box and backup download

## Deploy in this order
1. **Run `db/migrations/2026-12f-update.sql`** in your database's SQL editor (safe to run twice). It adds one table, `suggestions`.
   The backup needs no database change.
2. Deploy the code. No new environment variables are needed.

## 1. Suggestion box
**For students:** a "Suggestion box" link in the footer (and on the Profile page) opens `/suggest`. They pick what it is about
(💡 Idea, 🛠️ Problem or bug, ❓ Question, 💬 Something else), write 10 to 1000 characters, and send. Students must be logged in.
- **Send without my name:** when ticked, the message is saved with no name at all, so even you cannot tell who wrote it
  (and cannot reply). When it is not ticked, you see the student's display name.
- **Limit:** up to 5 messages per student per day. The counter only counts how many were sent, never what they said, so it
  works the same for nameless messages.
- Students see "Thank you!" after sending, with buttons to send another or go back to the hub.

**For you (Admin → Suggestions):** the list shows new messages first, with the type, the sender (or "Anonymous") and how long
ago. Filter by **New / Done / All**, use **Mark done** (or **Reopen**), and **Delete**.
Nothing is sent to your phone when a message arrives, so open the tab now and then.

## 2. Backup (Admin → Backup)
**Download backup** saves one `.json` file named like `tsm2a-backup-2026-12-18.json`. It is a read-only, readable copy of
every table: students (names, emails, settings), subjects, resources, quizzes and scores, announcements, polls, elections and
officers, to-do items, alerts and suggestions. The panel remembers when you last downloaded one on that device.
- **Left out on purpose:** password hashes, access tokens (Facebook and Instagram connections show as `[hidden]`), each phone's
  notification address, login-attempt counters, and uploaded photos (officer, candidate and similar images are binary files, so
  re-upload them if they are ever lost).
- The file contains student emails, so keep it private (for example in your own drive).
- **To restore** from it you would need a small import script, which is not included. Think of the file as a safety copy you can
  read. Your database provider may also keep automatic backups, which is worth checking.
- If the data ever grows past about 4 MB, the download says so instead of failing halfway.

## Files
New: `db/migrations/2026-12f-update.sql`, `lib/suggestions.js`, `lib/backup.js`, `app/suggest/page.js`,
`app/api/suggestions/route.js`, `app/api/admin/suggestions/route.js`, `app/api/admin/suggestions/[id]/route.js`,
`app/api/admin/backup/route.js`, `components/admin/SuggestionsPanel.jsx`, `components/admin/BackupPanel.jsx`.
Changed: `lib/db-classwork.js`, `db/schema.sql`, `app/admin/page.js`, `app/layout.js`, `app/profile/page.js`.

## Tested
The code builds. The suggestion routes and the backup route were run against a real PostgreSQL 16 database loaded with your
schema: logged-out and non-admin requests are refused, nameless messages are stored with no user, the 5-a-day limit works per
student, mark done and delete work, and the backup file has every table but contains no password hashes, no tokens and no notification
addresses. The student page and the admin panel were tried in a simulated browser. Downloading the file in a real browser
and receiving real messages were not tried in the sandbox.
