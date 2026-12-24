# Update 11: Smoother flow and layout (mostly for phones)

No database migration and no new settings are needed.

## Why
I opened every main page of the site in a phone-sized and a computer-sized browser (with sample data) and measured it.
Nothing was broken, but a few things made the site harder to use than it needed to be, mostly on phones.

## What changed

**1. Phone menu.** On a phone the top menu was a sideways-scrolling strip with its scrollbar hidden, so students saw about
three and a half tabs ("Polls" cut in half) and never found Officers, Leaderboard or Profile. Now:
- A bar at the bottom of the screen has the four main pages (Hub, Assessments, Resources, Polls) and **More**.
- **More** opens a sheet with Officers & Elections, Leaderboard, Suggestion box, Help & FAQ and Profile (Admin or Log in when relevant).
- The top bar shows the logo and a **Profile** button (or **Log in**).
- The page you are on stays highlighted, including its sub-pages (Resources stays lit while you read one subject). This also fixes the
  computer menu, which only highlighted exact matches.
- Computers keep the menu they had.

**2. Home page for students, in a better order.** It used to put a large banner, a long "Since your last visit" list and six big
tiles above the things students use every day. Now:
- The banner is a short greeting ("Welcome back, Ana!"). Visitors who are not logged in still see the full banner.
- "Since your last visit" shows 5 items with **Show N more**.
- Order: greeting, what's new, next exam, announcements, **To-Do and calendar**, recently added, page tiles, social, leaderboard.
  On a phone the To-Do list is now reached after about 1.5 screens instead of about 3.5. The home page is about 18% shorter.
- On phones the page tiles are a compact two-column grid (the bottom bar already does the navigating).
- Banners on every page are a little smaller on phones, so content starts higher.

**3. Admin on a phone.** The 14 tab buttons wrapped into six rows. On phones they are now one **Section** dropdown.

**4. Smaller fixes**
- Polls: for polls where results show after you vote, the note no longer says they appear "when the poll closes".
- "1 items" is now "1 item" (home page, quiz list, admin quiz list, quiz screens).
- Login: a **Show / Hide** button for the password.
- Every page now has exactly one main heading, and heading levels no longer skip (login, forgot-password, resources, materials,
  profile, notifications).
- The two password boxes on the Profile page now have proper labels (screen readers could not tell them apart).
- Bigger tap areas: footer and login links, the to-do tick boxes (same look, larger touch area), the quiz copy-link button,
  small buttons and filter chips on touch screens. Phone pages with undersized tap targets dropped from 73 to 17, and what is
  left is mostly radio buttons and checkboxes whose whole row is already tappable.

## Files
New: `lib/text.js`.
Changed: `components/Nav.jsx`, `app/page.js`, `components/SinceLastVisit.jsx`, `app/globals.css`, `app/admin/page.js`,
`app/polls/page.js`, `app/login/page.js`, `app/forgot-password/page.js`, `app/profile/page.js`, `app/resources/page.js`,
`app/resources/[subject]/page.js`, `components/MaterialCard.jsx`, `components/PushToggle.jsx`, `components/Quiz.jsx`,
`components/QuizCard.jsx`, `components/admin/QuizzesPanel.jsx`.

## Tested
The code builds. 17 phone-sized pages were checked in headless Chrome at 390 px wide (with sample students, resources,
quizzes, polls and to-do items): no sideways scrolling, no console errors, one main heading each, no unlabeled fields.
The menu (active page, More sheet, Escape and tap-outside to close, Profile / Log in / Admin variations), the "Show more"
list and the password toggle were tested in a simulated browser, and every earlier automated test (database queries, push
prompt, suggestion box, Facebook viewer, reminders) was re-run and still passes.
Not tried: a real phone, and your real Inter font and Google Calendar (the sandbox cannot load them).
