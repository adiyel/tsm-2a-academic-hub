# Update 5 (Round 1)

Run `db/migrations/2026-12c-update.sql` in your database's SQL editor first, then deploy.

- **First-login guide (`/welcome`):** after the password change, new students pick a display name, add the app to their home screen and turn on notifications. It is skippable and can be re-run from Profile or Help. Existing students see it once at their next login (to skip that, run the optional `UPDATE` at the bottom of the migration).
- **Help & FAQ (`/help`):** linked from the footer, the login page and Profile. It also tells students what the site stores and that admins can see when they were last active.
- **Edit announcements:** Admin → Announcements now has Edit, Pin / Unpin and Delete. Editing never re-sends a notification.
- **Edit subjects:** Admin → Subjects & Resources now has Edit (name, code, color). Renaming a subject also renames the quizzes that use the old name, so the "study these next" reviewers keep matching.
- **Activity tab:** Admin → Activity shows who is online now (active in the last 5 minutes), active today / this week, each student's last active time and last login, with filters and search. It refreshes every 30 seconds. Only "last active" is stored: no pages, no answers. Tracking starts when you deploy, so everyone shows "No activity yet" until they next open the site.
