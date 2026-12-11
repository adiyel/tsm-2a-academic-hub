# Update 6

Run `db/migrations/2026-12d-update.sql` in your database's SQL editor first, then deploy.

## Social media (Admin → Social, home page "Follow our class")
- Facebook: the latest posts show automatically from your public page (needs only the page link).
- Instagram: links to your account; the latest posts show if you paste an access token (see the note in Admin → Social). Needs a Professional (Business or Creator) account.
- Discord: invite button, plus "N online" if you give the server ID and switch on Server Settings → Widget.

## Class polls (Polls, Admin → Polls)
- Draft, publish, close, delete. One vote per student per poll, votes are private (admins see totals only).
- Each poll sets how many times a student may change or undo a vote (0–5, default 2) and when results appear (right after voting, or only after closing). Closed polls are final.

## Officers and elections (Officers, Admin → Elections & Officers)
- Current Class Officers with photo, full name and position. Admins upload or replace photos (they are shrunk to a square in the browser and stored in the database).
- Create an election per semester: positions, candidates (photo and platform), voting start and end. Status is Upcoming, Ongoing or Completed, with countdowns.
- One vote per student per position, enforced by the database. Votes are final. Results show after voting ends.
- After an election ends, **Review and confirm results** lets the admin pick the winners (ties must be decided). Confirming replaces the matching current officers; earlier officers move to "Past officers".
- Elections and results stay visible as a record. Finalized elections cannot be deleted.

## Notifications
- New: poll published, election published, "voting opens soon" (within 24 hours of the start), "voting is open".
- Students choose what they receive in Profile → Notifications (announcements, new quizzes, exam reminders, new reviewers, polls, elections).
- Timing: "voting is open" is sent by whichever happens first: a student's app pinging the site, someone opening the Officers page, the daily reminder job, or an optional outside timer calling `/api/cron/elections` every 5 minutes with the header `Authorization: Bearer <CRON_SECRET>`. Admins can also press **Announce voting is open** in Admin → Elections.
