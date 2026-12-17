# Update 8: Morning to-do reminders

No database migration is needed for this update.

## What it does
Every morning at about **7:00 AM Philippine time**, each student gets **one** notification listing the to-do items that are
due **today or tomorrow** and that **they have not ticked off yet**.

- One item: "⏰ Due tomorrow: Database quiz review" with "FDS · 9:00 AM" underneath.
- Several items: "⏰ 1 due today, 2 due tomorrow" with the first three titles underneath and "+N more".
- Students who ticked everything get nothing. Students who turned the new **To-do reminders** switch off in
  Profile → Notifications get nothing. Items due earlier today (already past) and archived items are never included.
- Tapping the notification opens the home page, where the To-Do card is.
- It sends at most once per day, so a retried job never reminds anyone twice.

## Admin → To-Do → "Morning reminders"
- **Preview who would be reminded** counts students and devices and shows an example message. It sends nothing.
- **Send reminders now** (tap twice) sends them straight away. It also skips today's automatic run so nobody gets two.
  Use it to test on your own phone: add an item due today, leave it unticked, press Send now.

## How it is scheduled
It rides on the existing 7 AM job (`/api/cron/reminders?when=today`, 23:00 UTC), so **no extra cron job is needed**
(Vercel's free plan allows only two). If you ever want an outside timer instead, call `/api/cron/todo-reminders` with the
header `Authorization: Bearer <CRON_SECRET>`.

## Check this: where `vercel.json` lives
In the zip you uploaded, `vercel.json` was inside `public/`. Vercel only reads it from the **project root**, so the
scheduled jobs (exam reminders, election notices, and now to-do reminders) may never have been running.
This update adds `vercel.json` at the project root with the same two jobs. After deploying, open your Vercel project's
**Settings → Cron Jobs** page to see that both jobs are listed, and make sure the `CRON_SECRET` environment variable is set
(the jobs return "Unauthorized" without it). You can delete `public/vercel.json`; it does nothing there.
Vercel's free plan may run a daily job at any point within its hour, so the reminder arrives between 7:00 and 7:59 AM.

## Files
New: `lib/todo-reminders.js`, `app/api/cron/todo-reminders/route.js`, `app/api/admin/todos/reminders/route.js`, `vercel.json`.
Changed: `lib/db-classwork.js`, `lib/notif-categories.js`, `app/api/cron/reminders/route.js`, `components/admin/TodosPanel.jsx`.

## Not tested here
The code builds, and the reminder logic was tested with a fake database (who gets reminded, the wording, once-a-day, and
no reminder for students who ticked everything). Real push delivery and the Vercel schedule could not be tried in the sandbox.
