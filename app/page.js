import Link from 'next/link';
import { isAdmin } from '@/lib/auth';
import { getStudentFromCookies } from '@/lib/student-auth';
import { listAnnouncements, listScores, listQuestions, listQuizzes, getLastSeen, getRecentActivity, getUserById } from '@/lib/db';
import { formatLongDate, formatPostedAt, manilaDayKey, daysUntil } from '@/lib/datetime';
import SinceLastVisit from '@/components/SinceLastVisit';
import AnnouncementBody from '@/components/AnnouncementBody';
import SocialSection from '@/components/SocialSection';
import TodoList from '@/components/TodoList';
import PushPrompt from '@/components/PushPrompt';
import { plural } from '@/lib/text';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let questions = [];
  let announcements = [];
  let top = [];
  let quizzes = [];
  let recentActivity = { announcements: [], exams: [], materials: [] };

  // 1. Who is looking? (students see "since your last visit", admins see the Admin tile)
  const student = await getStudentFromCookies();
  const userId = student?.userId ?? null;
  const admin = await isAdmin();
  const me = userId ? await getUserById(userId).catch(() => null) : null;

  // 2. Fetch data
  try {
    [questions, announcements, top, quizzes] = await Promise.all([
      listQuestions(),
      listAnnouncements(),
      listScores(5),
      listQuizzes(),
    ]);

  } catch (err) {
    console.error('Home data error:', err);
  }

  // The "since your last visit" card stays until the student dismisses it,
  // so refreshing the page doesn't make it vanish.
  if (userId) {
    try {
      recentActivity = await getRecentActivity(await getLastSeen(userId));
    } catch (err) {
      console.error('Recent activity error:', err);
    }
  }

  const now = new Date();
  const upcomingQuizzes = quizzes
    .filter(q => q.date && new Date(q.date) >= now)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  
  const nearestDay = upcomingQuizzes[0] ? manilaDayKey(upcomingQuizzes[0].date) : null;

  const nextExams = upcomingQuizzes.filter(q => manilaDayKey(q.date) === nearestDay);

  // Calendar days in Philippine time, so "1 day left" flips at midnight in Manila.
  const daysLeft = upcomingQuizzes[0] ? daysUntil(upcomingQuizzes[0].date, now) : null;

  const recentlyAdded = quizzes
    .sort((a, b) => {
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .slice(0, 3);

  // Flatten the recent activity into a simple list for the card.
  const activityItems = [
    ...recentActivity.announcements.map((a) => ({
      key: `a-${a.id}`, icon: '📢', label: a.title, date: new Date(a.created_at).toISOString(),
    })),
    ...recentActivity.exams.map((e) => ({
      key: `e-${e.exam_id}`, icon: '📝', label: e.title, date: new Date(e.created_at).toISOString(),
      href: `/quiz/${e.exam_id}`,
    })),
    ...recentActivity.materials.map((m) => ({
      key: `m-${m.id}`, icon: '📚', label: `${m.title} (${m.term})`, date: new Date(m.created_at).toISOString(),
      href: '/resources',
    })),
  ];

  return (
    <>
      {userId ? (
        <header className="hero hero-compact" style={{ marginBottom: '18px' }}>
          <div className="eyebrow">TSM 2A · Academic Hub</div>
          <h1>{me?.name ? `Welcome back, ${me.name}! 👋` : 'Welcome back! 👋'}</h1>
          <p>Here is what is new in your class.</p>
        </header>
      ) : (
        <header className="hero" style={{ marginBottom: '18px' }}>
          <div className="eyebrow">TSM 2A · Academic Hub</div>
          <h1>Study together. Track your progress. Top the leaderboard.</h1>
          <p>
            Practice the items, review every explanation, then post your
            first-try score and see how you rank against the class.
          </p>
          <div className="pills">
            <span className="pill">{questions.length} Practice Items</span>
            <span className="pill">Instant Explanations</span>
            <span className="pill">Class Leaderboard</span>
          </div>
        </header>
      )}

      {userId && activityItems.length > 0 && <SinceLastVisit items={activityItems} />}

      {/* A gentle nudge for students who have not turned notifications on */}
      {userId && <PushPrompt />}

      {/* EXAM COUNTDOWN BANNER */}
      {nextExams.length > 0 && daysLeft !== null && daysLeft >= 0 && (
        <div className="card" style={{ background: 'var(--navy)', color: 'white', marginBottom: 24, textAlign: 'center', border: '1px solid #246b91' }}>
          <div className="eyebrow" style={{ color: '#b8d9e9' }}>Next Scheduled Event{daysLeft === 0 ? ' (TODAY)' : ''}</div>
          
          <div style={{ margin: '12px 0' }}>
            {nextExams.map(ex => (
              <h2 key={ex.title} style={{ margin: '8px 0', fontSize: '1.4rem' }}>{ex.title}</h2>
            ))}
          </div>

          <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--gold)', letterSpacing: '-1px' }}>
            {daysLeft === 0 ? 'TODAY' : `${daysLeft} Day${daysLeft === 1 ? '' : 's'} Left`}
          </div>
          <p style={{ margin: 0, opacity: 0.8, fontWeight: 'bold' }}>
            {formatLongDate(nextExams[0].date)}
          </p>
          <Link href="/quiz" className="btn btn-ghost btn-sm" style={{ marginTop: 12, background: 'white', color: 'var(--navy)' }}>
            Review Material →
          </Link>
        </div>
      )}

      {/* ANNOUNCEMENTS */}
      <section className="card" style={{ marginBottom: '18px', borderLeft: '4px solid var(--blue)' }}>
        <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          📢 Announcements
        </h2>
        {announcements.length === 0 ? (
          <p className="note">No announcements yet.</p>
        ) : (
          announcements.slice(0, 4).map((a) => (
            <div key={a.id} style={{ padding: '12px 0', borderBottom: '1px solid #eef4f7' }}>
              <div style={{ fontWeight: 800, color: 'var(--navy)', fontSize: '1.1rem' }}>
                {a.pinned ? '📌 ' : ''}
                {a.title}
              </div>
              <AnnouncementBody text={a.body} />
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '.8rem', color: 'var(--muted)' }}>
                <span style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--navy)' }}>
                  MAYOR
                </span>
                <span>·</span>
                <span>
                  {formatPostedAt(a.createdAt)}
                </span>
              </div>
            </div>
          ))
        )}
      </section>

      {/* TO-DO + CALENDAR: side by side on a computer, to-do first on a phone */}
      <div className="home-split">
        <TodoList />

        <section className="card calendar-card">
          <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            📅 Class Calendar
          </h2>
          <p className="note" style={{ marginBottom: 12 }}>
            Click any event to add it to your personal Google Calendar.
          </p>

          <div className="calendar-frame">
            <iframe
              title="Class calendar"
              src="https://calendar.google.com/calendar/embed?src=d535dd740ddf118bb1660917e12d89f74df895bf96e8bd1c5fcffe6c2fc68a5a%40group.calendar.google.com&ctz=Asia%2FManila"
              frameBorder="0"
              scrolling="no"
            ></iframe>
          </div>
        </section>
      </div>

      {/* RECENTLY ADDED */}
      {recentlyAdded.length > 0 && (
        <section className="card" style={{ marginBottom: '18px' }}>
          <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem' }}>✨ Recently Added Assessments</h2>
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 10 }}>
            {recentlyAdded.map(q => (
              <Link href={q.examId ? `/quiz/${q.examId}` : `/quiz/${encodeURIComponent(q.title)}`} key={q.examId || q.title} style={{ 
                minWidth: 220, padding: 12, border: '1px solid var(--line)', borderRadius: 8, textDecoration: 'none', color: 'inherit', background: 'var(--bg)'
              }}>
                <div className="tag" style={{ fontSize: '.7rem', marginBottom: 6 }}>{q.type || 'Mock Quiz'}</div>
                <div style={{ fontWeight: 800, fontSize: '.95rem', color: 'var(--navy)', lineHeight: 1.2, marginBottom: 4 }}>
                  {q.title}
                </div>
                <div className="note" style={{ fontSize: '.8rem' }}>{q.topic} · {plural(q.count, 'item')}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* NAVIGATION TILES */}
      <div className="grid grid-compact">
        <Link href="/quiz" className="tile">
          <div className="icon">📝</div>
          <h3>Mock Assessments</h3>
          <p>Take practice quizzes and mock exams on specific topics.</p>
        </Link>
        <Link href="/resources" className="tile">
          <div className="icon">📚</div>
          <h3>Study Resources</h3>
          <p>Reviewers and materials shared by the class.</p>
        </Link>
        <Link href="/polls" className="tile">
          <div className="icon">📊</div>
          <h3>Class Polls</h3>
          <p>Have your say when the class needs to decide something.</p>
        </Link>
        <Link href="/officers" className="tile">
          <div className="icon">🏛️</div>
          <h3>Officers &amp; Elections</h3>
          <p>Meet your class officers and vote in the semester elections.</p>
        </Link>
        {admin && (
          <Link href="/admin" className="tile">
            <div className="icon">🔐</div>
            <h3>Admin</h3>
            <p>Manage exams, materials, announcements, and students.</p>
          </Link>
        )}
      </div>

      {/* TOP 5 LEADERBOARD */}
      <section className="card">
        <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem' }}>
          Top 5 this term
        </h2>
        {top.length === 0 ? (
          <p className="note">No scores submitted yet — be the first.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Score</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>
                {top.map((s, i) => (
                  <tr key={s.id}>
                    <td><span className={`rank g${i + 1}`}>{i + 1}</span></td>
                    <td style={{ fontWeight: 700 }}>
                      {s.isAnonymous ? 'Anonymous Student' : s.name}
                    </td>
                    <td>{s.score}/{s.total}</td>
                    <td style={{ fontWeight: 800, color: 'var(--navy)' }}>{s.percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ marginTop: 14 }}>
          <Link href="/leaderboard" className="btn btn-ghost btn-sm">View full leaderboard →</Link>
        </div>
      </section>

      {/* OFFICIAL PAGES: Facebook, Instagram and Discord (hidden until the admin fills them in) */}
      <div style={{ marginTop: 18 }}>
        <SocialSection />
      </div>
    </>
  );
}
