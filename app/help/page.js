import Link from 'next/link';

export const metadata = { title: 'Help & FAQ · TSM 2A Academic Hub' };

const SECTIONS = [
  {
    title: 'Getting started',
    items: [
      ['How do I log in?',
        'Use the email your class mayor registered and the starting password you were given. The first time, you will be asked to choose your own password (at least 8 characters), then a short setup guide.'],
      ['I forgot my password',
        'On the login page tap “Forgot your password?” and enter your email. Your class admin will see the request and send you a temporary password. After you log in with it you choose a new one.'],
      ['It says “Too many attempts”',
        'After several wrong passwords in a row the site makes you wait 15 minutes before trying again. This protects everyone’s account.'],
      ['What is a display name?',
        'It is the name your classmates see on shared reviewers. It must be 2–10 characters and nobody else can use the same name. Until you pick one, classmates may see the first part of your email.'],
    ],
  },
  {
    title: 'Quizzes',
    items: [
      ['How do quizzes work?',
        'Open Assessments, pick a quiz, and answer. Questions and choices are shuffled every time, and you get an explanation after each answer. If you miss items, the results screen suggests reviewers for that subject.'],
      ['A question or answer looks wrong',
        'Tell your class mayor, with the quiz name and the question, so it can be fixed.'],
    ],
  },
  {
    title: 'Study resources',
    items: [
      ['How do I add a reviewer?',
        'Open Resources, choose a subject and term, and use “Add” to paste a link (Google Drive, Docs, YouTube and so on). Reviewers from classmates show as Unverified until the admin checks them.'],
      ['Helpful votes and reports',
        'Tap 👍 Helpful on a reviewer that helped you. If a link is broken, wrong or inappropriate, tap ⚑ Report so the admin can fix it.'],
    ],
  },
  {
    title: 'Polls, officers and elections',
    items: [
      ['How do class polls work?',
        'Open Polls to see what the class is deciding. You get one vote per poll. You can change or undo your vote a limited number of times while the poll is open, and the page tells you how many changes you have left. When a poll closes, votes are final.'],
      ['How do I vote in an election?',
        'Open Officers, choose the election and wait for the countdown to reach zero. When voting is open you can vote once for each position. Votes in elections are final and cannot be changed. Results appear when voting ends.'],
      ['Can anyone see how I voted?',
        'No. The site never shows anyone how you voted in a poll or an election. Admins only see totals.'],
      ['How does the Officers list get updated?',
        'After an election ends, the class admin reviews the results and confirms the winners. Confirming updates the Current Class Officers on the Officers page.'],
    ],
  },
  {
    title: 'Install the app and notifications',
    items: [
      ['How do I install the app?',
        'Android (Chrome): tap the ⋮ menu, then Install app or Add to Home screen. iPhone or iPad (Safari): tap Share, then Add to Home Screen. Open the Hub from your home screen afterwards.'],
      ['How do I turn on notifications?',
        'Go to Profile → Notifications → Turn on. On iPhone, the app must be added to your home screen first and opened from there. You will get announcements, new quizzes and reviewers, exam reminders, polls and election updates. You can turn them off anytime.'],
      ['Can I choose which notifications I get?',
        'Yes. Once notifications are on, Profile → Notifications shows a checkbox for each kind: announcements, new quizzes and exams, exam reminders, new reviewers, class polls and class elections. Untick the ones you don\'t want.'],
    ],
  },
  {
    title: 'Privacy',
    items: [
      ['What does the Hub store about me?',
        'Your email, display name, quiz scores, when you were last active on the site, and, if you turn on notifications, an address for your device. It does not store your phone number or what you answer on each question.'],
      ['Who can see it?',
        'Classmates see only your display name. Class admins can see your email, your scores and when you were last online, so they can help with accounts and password resets.'],
    ],
  },
];

export default function HelpPage() {
  return (
    <div style={{ maxWidth: 720, margin: '24px auto' }}>
      <header style={{ marginBottom: 18 }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>Help &amp; FAQ</h1>
        <p className="note">Quick answers for using the TSM 2A Academic Hub.</p>
      </header>

      {SECTIONS.map((section) => (
        <section className="card faq" key={section.title} style={{ marginBottom: 14 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.05rem', color: 'var(--navy)' }}>{section.title}</h2>
          {section.items.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      ))}

      <section className="card" style={{ textAlign: 'center' }}>
        <p className="note" style={{ marginBottom: 12 }}>Still stuck? Message your class mayor.</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/welcome" className="btn btn-ghost">Run the setup guide</Link>
          <Link href="/" className="btn btn-primary">Back to home</Link>
        </div>
      </section>
    </div>
  );
}
