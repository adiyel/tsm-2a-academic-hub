# Update 9: Push adoption (who has notifications on, and a gentle reminder)

No database migration is needed for this update.

## Admin → Quick Alerts: how many students can be reached
A new line at the top shows, for example, "🔔 12 of 40 students have notifications on (30%). 11 of them will receive class
updates." (The second number leaves out students who turned off "Class updates".) Under it, **Who has not turned them on**
opens a list of names, so you can nudge those students in person. Students with no display name show their email.

## Home page: a gentle reminder for students without notifications
Logged-in students who have notifications on for **no device at all** see a small card at the top of the home page:
"🔔 Don't miss class updates" with the same one-tap **Turn on notifications** button as the Profile page.
- After they turn it on, it says "You're all set" and shows the "what do you want to hear about?" choices, then **Done** closes it.
- **Not now** hides it for two weeks on that device.
- A student who already has notifications on, on any device, never sees it, even from a computer.
- It shows nothing in a browser that cannot do notifications, or when push is not set up on the server.
- **iPhone and iPad:** notifications only work once the site is added to the Home Screen, so there the card shows
  Profile's "Share, then Add to Home Screen" instructions instead of a button.
- If notifications are blocked in the browser, the card shows how to allow them.
- Visitors who are not logged in, and the admin, never see it.

## Files
New: `components/PushPrompt.jsx`, `app/api/push/status/route.js`.
Changed: `app/page.js`, `components/admin/QuickAlertsPanel.jsx`, `app/api/admin/alerts/route.js`, `lib/db-classwork.js`.

## Tested
The code builds, the prompt was tried in a simulated browser in nine situations (visitor, one-tap turn-on, Not now and the
two-week snooze, already subscribed, push not set up, unsupported browser, iPhone in the browser, blocked), and **the database
queries for updates 7, 8 and 9 were run against a real PostgreSQL 16 loaded with your schema and migrations**: the alerts
history, to-do list and ticks, morning-reminder selection, and the notification counts. Real push delivery to phones could
not be tried in the sandbox.
