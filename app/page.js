import Link from 'next/link';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { listAnnouncements, listScores, listQuestions, listQuizzes, getLastSeen, updateLastSeen, getRecentActivity } from '@/lib/db';

export const dynamic = 'force-dynamic';

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not set');
  return new TextEncoder().encode(secret);
}

export default async function HomePage() {
  let questions = [];
  let announcements = [];
  let top = [];
  let quizzes = [];
  let recentActivity = { announcements: [], exams: [], materials: [] };

  // 1. Get logged-in user
  let userId = null;
  const token = cookies().get('student_session')?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, getSecret());
      userId = payload.userId;
    } catch {}
  }

  // 2. Fetch data
  try {
    [questions, announcements, top, quizzes] = await Promise.all([
      listQuestions(),
      listAnnouncements(),
      listScores(5),
      listQuizzes(),
    ]);

    if (userId) {
      const lastSeen = await getLastSeen(userId);
      recentActivity = await getRecentActivity(lastSeen);
      // Update last seen *after* fetching
      await updateLastSeen(userId);
    }
  } catch (err) {
    console.error('Home data error:', err);
  }

  const now = new Date();
  const upcomingQuizzes = quizzes
    .filter(q => q.date && new Date(q.date) >= now)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  
  const nearestDateStr = upcomingQuizzes[0] 
    ? new Date(upcomingQuizzes[0].date).toDateString() 
    : null;
  
  const nextExams = upcomingQuizzes.filter(q => 
    new Date(q.date).toDateString() === nearestDateStr
  );
  
  const daysUntil = upcomingQuizzes[0] 
    ? Math.ceil((new Date(upcomingQuizzes[0].date) - now) / (1000 * 60 * 60 * 24))
    : null;

  const recentlyAdded = quizzes
    .sort((a, b) => {
      if (!a.date) return 1;
      if (!b.date) return -1;
      return new Date(b.date) - new Date(a.date);
    })
    .slice(0, 3);

  // Check if there are any new updates to show
  const hasUpdates = 
    recentActivity.announcements.length > 0 || 
    recentActivity.exams.length > 0 || 
    recentActivity.materials.length > 0;

  return (
    <>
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

      {/* 🆕 WHAT'S NEW CARD */}
      {hasUpdates && (
        <section className="card" style={{ marginBottom: 18, borderLeft: '4px solid var(--gold)' }}>
          <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            🆕 Since your last visit
          </h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentActivity.announcements.map(a => (
              <div key={`a-${a.id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>📢 <strong>{a.title}</strong></span>
                <span className="note">{new Date(a.created_at).toLocaleDateString()}</span>
              </div>
            ))}
            {recentActivity.exams.map(e => (
              <div key={`e-${e.exam_id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>📝 <strong>{e.title}</strong></span>
                <span className="note">{new Date(e.created_at).toLocaleDateString()}</span>
              </div>
            ))}
            {recentActivity.materials.map(m => (
              <div key={`m-${m.id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>📚 <strong>{m.title}</strong> ({m.term})</span>
                <span className="note">{new Date(m.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* EXAM COUNTDOWN BANNER */}
      {nextExams.length > 0 && daysUntil !== null && daysUntil >= 0 && (
        <div className="card" style={{ background: 'var(--navy)', color: 'white', marginBottom: 24, textAlign: 'center', border: '1px solid #246b91' }}>
          <div className="eyebrow" style={{ color: '#b8d9e9' }}>Next Scheduled Event{daysUntil === 0 ? ' (TODAY)' : ''}</div>
          
          <div style={{ margin: '12px 0' }}>
            {nextExams.map(ex => (
              <h2 key={ex.title} style={{ margin: '8px 0', fontSize: '1.4rem' }}>{ex.title}</h2>
            ))}
          </div>

          <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--gold)', letterSpacing: '-1px' }}>
            {daysUntil === 0 ? 'TODAY' : `${daysUntil} Day${daysUntil === 1 ? '' : 's'} Left`}
          </div>
          <p style={{ margin: 0, opacity: 0.8, fontWeight: 'bold' }}>
            {new Date(nextExams[0].date).toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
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
              <p style={{ margin: '4px 0', color: '#40576a', fontSize: '.95rem' }}>{a.body}</p>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '.8rem', color: 'var(--muted)' }}>
                <span style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--navy)' }}>
                  MAYOR
                </span>
                <span>·</span>
                <span>
                  {new Date(a.createdAt).toLocaleString('en-US', { month: 'long', day: 'numeric' })}{' '}
                  {new Date(a.createdAt).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))
        )}
      </section>

      {/* RECENTLY ADDED */}
      {recentlyAdded.length > 0 && (
        <section className="card" style={{ marginBottom: '18px' }}>
          <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem' }}>✨ Recently Added Assessments</h2>
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 10 }}>
            {recentlyAdded.map(q => (
              <Link href={`/quiz/${encodeURIComponent(q.title)}`} key={q.title} style={{ 
                minWidth: 220, padding: 12, border: '1px solid var(--line)', borderRadius: 8, textDecoration: 'none', color: 'inherit', background: 'var(--bg)'
              }}>
                <div className="tag" style={{ fontSize: '.7rem', marginBottom: 6 }}>{q.type || 'Mock Quiz'}</div>
                <div style={{ fontWeight: 800, fontSize: '.95rem', color: 'var(--navy)', lineHeight: 1.2, marginBottom: 4 }}>
                  {q.title}
                </div>
                <div className="note" style={{ fontSize: '.8rem' }}>{q.topic} · {q.count} items</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* NAVIGATION TILES */}
      <div className="grid">
        <Link href="/quiz" className="tile">
          <div className="icon">📝</div>
          <h3>Quizzes & Mock Exams</h3>
          <p>Take assessments on specific topics with instant explanations.</p>
        </Link>
        <Link href="/resources" className="tile">
          <div className="icon">📚</div>
          <h3>Study Resources</h3>
          <p>Reviewers and materials shared by the class.</p>
        </Link>
        <Link href="/leaderboard" className="tile">
          <div className="icon">🏆</div>
          <h3>Leaderboard</h3>
          <p>See the top first-try scores in TSM 2A and where you stand.</p>
        </Link>
      </div>

  {/* CALENDAR SECTION */}
      <section className="card" style={{ marginBottom: '18px' }}>
        <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          📅 Class Calendar
        </h2>
        <p className="note" style={{ marginBottom: 12 }}>
          Click any event to add it to your personal Google Calendar.
        </p>
        
        <div style={{ 
          position: 'relative', 
          paddingBottom: '75%', // Keeps the calendar square on mobile
          height: 0, 
          overflow: 'hidden',
          borderRadius: 12,
          border: '1px solid var(--line)'
        }}>
          <iframe
            // REPLACE THIS SRC WITH YOUR ACTUAL GOOGLE CALENDAR EMBED LINK
            src="https://calendar.google.com/calendar/embed?src=d535dd740ddf118bb1660917e12d89f74df895bf96e8bd1c5fcffe6c2fc68a5a%40group.calendar.google.com&ctz=Asia%2FManila"
            style={{ 
              position: 'absolute', 
              top: 0, 
              left: 0, 
              width: '100%', 
              height: '100%', 
              border: 0 
            }}
            frameBorder="0"
            scrolling="no"
          ></iframe>
        </div>
      </section>

      {/* TOP 5 LEADERBOARD */}
      <section className="card">
        <h2 style={{ margin: '0 0 12px', color: 'var(--navy)', fontSize: '1.1rem' }}>
          Top 5 this term
        </h2>
        {top.length === 0 ? (
          <p className="note">No scores submitted yet — be the first.</p>
        ) : (
          <div style={{ overflowX: 'auto', width: '100%' }}>
            <table className="table" style={{ minWidth: '500px' }}>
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
    </>
  );
}

    
