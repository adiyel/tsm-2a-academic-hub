# Update 2: what changed and how to set it up

## Do these in order
1. **Run `db/migrations/2026-12b-update.sql`** in your database's SQL editor (adds the votes, reports and push tables).
2. **Install the new package** (push notifications): `npm install` (it adds `web-push`, already listed in `package.json`).
3. Set these environment variables in Vercel (names are in `.env.example`):
   - `NEXT_PUBLIC_SITE_URL` – your live address, e.g. `https://tsm2a.vercel.app` (needed for link previews)
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` – create the keys once with `npx web-push generate-vapid-keys`
   - `CRON_SECRET` – any long random string (protects the reminder job)
4. Deploy. Without the VAPID keys everything else still works; the notification switch just says it isn't set up.

## What's new
- **Editor drafts:** the quiz editor autosaves on the device, offers to restore after a refresh, and warns before you leave with unsaved changes.
- **Draft / Published quizzes:** choose Draft or Published in the editor, or press Publish / Unpublish in the quiz list. Duplicates start as drafts.
- **Dark mode flash:** the theme is set before the page paints (`app/layout.js`).
- **Error pages:** `app/error.js`, `app/not-found.js`, `app/global-error.js`.
- **Display names:** 2–10 characters, letters/numbers/spaces/`. _ - '`, unique (ignoring case), and reserved words like "Admin" or "Mayor" are blocked. Admin → Students shows each name next to its email and has a **Reset name** button (sets e.g. `Stu12`). Existing longer names stay until the student edits them.
- **Link previews:** Open Graph and Twitter tags plus `public/og-image.png`. Messenger caches previews; refresh one with Facebook's Sharing Debugger.
- **Update prompt:** after a deploy, installed apps show "New version available · Refresh".
- **Quiz → resources:** when a student misses items, the results screen lists that subject's reviewers (official first). The quiz's subject must match a subject name from the Subjects tab; the editor suggests those names.
- **Resources:** search box, "verified only" filter, 👍 Helpful votes, and a Report button (broken link / wrong subject / inappropriate). Admin sees report counts and can dismiss them.
- **Announcements:** paragraphs, line breaks, bullet lists (`- item`), numbered lists (`1. item`), **bold** and clickable links; the admin form has a live preview.
- **Push notifications:** students turn them on in Profile → Notifications. They get new announcements (tick the box when posting) and exam reminders at 7 PM the evening before and 7 AM on the day (Philippine time).

## Push notifications: how it works
- The phone subscribes with the site's public key and the subscription is saved in `push_subscriptions`.
- `lib/push.js` sends messages with the `web-push` package; dead subscriptions are removed automatically.
- `vercel.json` runs `/api/cron/reminders` twice a day (11:00 and 23:00 UTC = 7 PM and 7 AM Manila). It looks for published exams on the target day and notifies everyone.
- iPhone/iPad only allow notifications for apps added to the home screen, and the student must open the installed app to switch them on.

## Not tested here
Syntax, imports and the logic (formatting, names, drafts, reminder windows) were tested; I couldn't run `next build`, a real database, or a real push in the sandbox. After deploying, press "Send a test" under Profile → Notifications.
