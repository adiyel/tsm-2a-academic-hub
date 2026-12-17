# Update 7: Quick Alerts, class To-Do list, poll results on the choices, Facebook posts carousel

## Deploy in this order
1. **Run `db/migrations/2026-12e-update.sql`** in your database's SQL editor (safe to run twice). It adds the
   `class_alerts`, `todos` and `todo_checks` tables. Run it before the code goes live.
2. Deploy the code. No new environment variables are needed.
3. Optional, for Facebook posts: connect Facebook in **Admin → Social** (steps below).

## 1. Quick Alerts (Admin → Quick Alerts)
One tap sends a push notification to the class. Pick a kind, fill the blanks, edit the wording if you like, send.

| Button | Needs a subject | What it says (example) |
|---|---|---|
| 🚫 No classes | yes | "No class: TSM 101" / "Today · Instructor is away" |
| 📍 Change of room | yes | "Room change: TSM 101" / "Now in Room 305 (was Room 201)" |
| 🕒 Change of schedule | yes | "Schedule change: TSM 101" / "New schedule: Thu 1 PM (was Tue 9 AM)" |
| 🔁 Make-up class | yes | "Make-up class: TSM 101" / "Sat, Dec 19, 9 AM · Room 305" |
| 💻 Online class | yes | "Online class: TSM 101" / "Today, 1 PM · via Google Meet" |
| ⏰ Deadline | optional | "Group output is due Friday 5 PM" |
| 🎒 Bring / prepare | optional | "Bring: Laptop and charger" |
| 📣 Custom message | optional | whatever you write |

- **Linked to the resources subjects:** the subject list is your Subjects & Resources list. Tapping the notification opens
  that subject's resources page. With no subject it opens the home page.
- **Editable:** the title and message are filled in from the blanks, and you can rewrite both before sending.
  Once you edit the wording by hand it stops following the blanks (there is a "Reset to template" link).
- **Safety:** sending takes two taps ("Send to class", then "Tap again to send to N devices"). Sending the exact same
  notice twice within 2 minutes is blocked.
- **Also post on the home page** (optional tick) adds the notice as an announcement too, for students who have not enabled notifications.
- **Important** keeps the notification on screen until tapped (it is ticked by default for no class, room, schedule, make-up and online).
- **Recently sent** lists the last 10, with how many devices each reached and a "Send again" button.
- Students get a new switch in Profile → Notifications called **Class updates** (on by default).

## 2. Class To-Do list (Admin → To-Do, shown on the home page)
**Decision made:** the admin writes the list, and **each student ticks items off for themselves**. Ticks are private
(nobody sees anyone else's), saved to the student's account, and shown as "2 of 5 done" with a progress bar.
Visitors who are not logged in can read the list but cannot tick.
- Each item has a title, optional details, an optional subject (shown as a coloured tag) and an optional due date/time.
- Students see due labels ("Due tomorrow, 5:00 PM", "Overdue") and open items sorted by due date. Finished items drop
  under "Show completed".
- Admin sees "X of N done" on every item, can **Edit**, **Archive** (hides it from students but keeps it and the ticks;
  **Restore** brings it back) or **Delete**.
- Optional "send a notification" tick when adding an item (students get a new **To-do list** switch in Profile → Notifications).
- On a computer the To-Do card sits beside the calendar; on a phone it appears above it.

## 3. Polls: results on the choices
The separate "Results so far" list is gone. Once results are visible, the same answer choices fill like bars and show
the percent and number of votes, with "Your vote" on yours. This works the same whether results show right after voting
or only when the poll closes (until then the choices simply stay plain). I kept the **Submit vote** step so one accidental
tap cannot use up a vote change.

## 4. Social: Facebook posts and the swipeable carousel
- Facebook and Instagram posts now share **one carousel**: swipe left and right on a phone, use the arrows or the
  keyboard arrow keys on a computer. When both networks have posts, "All / Facebook / Instagram" buttons filter it.
- **Why Facebook showed nothing before:** the old version used Facebook's embedded "Page plugin" box. Facebook often
  leaves that box empty (age or country restrictions on the Page, tracking protection or ad blockers, in-app browsers),
  and an embedded box cannot be turned into a carousel. Facebook posts are now read through the Graph API, like Instagram.
- **To connect Facebook** (Admin → Social):
  1. Open Meta's Graph API Explorer and pick the same Meta app you use for Instagram.
  2. Generate a user token with `pages_show_list` and `pages_read_engagement`. You must be an admin of the Page, and
     (while the app is in Development mode) have a role on the app. No app review is needed for that.
  3. Call `me/accounts`. For the TSM 2A Page, copy its `id` (the Page ID) and its `access_token`.
     Page tokens made from a long-lived user token normally do not expire; a short-lived one stops working after a few hours.
  4. Paste the token (and the Page ID if the page link is not enough) in Admin → Social, press **Save**, then **Test connections**.
  - If you leave the Facebook token empty, the Instagram token is tried for Facebook too (this only works if that token can read the Page).
- Until Facebook is connected, the Facebook button still works; there is just no empty box any more.
- The home page remembers posts for 15 minutes (2 minutes after a failed attempt, so a fixed token shows up quickly).

## 5. Follow-up fix: Facebook posts open from Facebook's own link
- Each Facebook post opens the `permalink_url` that the Graph API returned for it, exactly as returned. Nothing is built
  from post IDs any more. Before, a post that came back without a `permalink_url` got a link made from its ID
  (`facebook.com/<page id>_<post id>`), which often lands on the wrong page on phones.
- A post with no usable `permalink_url` (missing, not https, or not a Facebook address) is left out of the carousel
  instead of getting a guessed link.
- On phones, taps now always go to the card's link (the picture inside no longer catches the tap or the long-press menu).
- Changed files for this fix: `lib/social.js`, `app/globals.css`.

### Follow-up 2: "This content isn't available" in the Facebook app on phones
Facebook's own documentation confirms `permalink_url` is the right link, and it works on a computer, so the refusal comes
from the Facebook app. That usually means the post is not visible to everyone (hidden, unpublished, expired, or limited
to certain countries or ages) or the account signed in to the app cannot see it. So:
- **Posts Facebook marks as not public are left out of the carousel** (hidden, not published, expired, timeline-hidden,
  or limited by country or age 18+). If Facebook refuses to give those extra fields, the basic fields are used instead.
- **On a phone, tapping a Facebook post opens a viewer on the site first:** the picture, the full text and an
  "Open on Facebook" button. The button uses the post's `permalink_url`, unchanged. If the Facebook app still refuses it,
  the post can be read in the viewer. On a computer (and for Instagram) a card still goes straight to the post.
- Changed files: `lib/social.js`, `components/SocialSection.jsx`, `app/api/social/route.js`, `app/globals.css`.
- **How to check the cause:** open one of the failing post links in a private/incognito window on a computer. If it also
  says unavailable there, the post or Page is restricted on Facebook (check the Page's country/age restrictions, that the
  Page is published, and the post's audience is Public). If it opens, the problem is the account signed in to the phone's
  Facebook app.

## Files
New: `db/migrations/2026-12e-update.sql`, `lib/class-alerts.js`, `lib/todos.js`, `lib/db-classwork.js`,
`components/TodoList.jsx`, `components/admin/QuickAlertsPanel.jsx`, `components/admin/TodosPanel.jsx`,
`app/api/admin/alerts/route.js`, `app/api/admin/todos/route.js`, `app/api/admin/todos/[id]/route.js`,
`app/api/todos/route.js`, `app/api/todos/[id]/check/route.js`.
Changed: `app/page.js`, `app/admin/page.js`, `app/polls/page.js`, `app/globals.css`, `components/SocialSection.jsx`,
`components/admin/SocialPanel.jsx`, `app/api/social/route.js`, `app/api/admin/social/route.js`, `lib/social.js`,
`lib/push.js`, `lib/notif-categories.js`, `db/schema.sql`.

## Not tested here
The code compiles (`next build` passes) and the logic was tested in isolation, including Facebook post loading against a
simulated Graph API. I could not run a real database, real push notifications or a real Facebook account in the sandbox.
After deploying, try: send a Quick Alert to your own phone, add a to-do item and tick it from a student account, vote in
a poll, and press **Test connections** in Admin → Social.
