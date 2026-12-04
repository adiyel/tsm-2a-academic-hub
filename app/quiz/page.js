import Link from 'next/link';
import { listQuizzes } from '@/lib/db';
import QuizCard from '@/components/QuizCard';
import { formatLongDate, manilaDayKey, daysUntil } from '@/lib/datetime';

export const dynamic = 'force-dynamic';

export default async function QuizMenuPage() {
  const quizzes = await listQuizzes();
  const now = new Date();

  // Sort chronologically
  const sorted = quizzes.sort((a, b) => {
    if (!a.date && !b.date) return a.title.localeCompare(b.title);
    if (!a.date) return 1;
    if (!b.date) return -1;
    return new Date(a.date) - new Date(b.date);
  });

  // Group by category
  const upcoming = sorted.filter(q => q.date && new Date(q.date) >= now);
  const practice = sorted.filter(q => !q.date);
  const archived = sorted.filter(q => q.date && new Date(q.date) < now);

  // Group upcoming by calendar day in Philippine time (e.g., "Tuesday, November 24")
  const groupedByDate = {};
  upcoming.forEach(q => {
    const dateStr = formatLongDate(q.date);
    if (!groupedByDate[dateStr]) groupedByDate[dateStr] = [];
    groupedByDate[dateStr].push(q);
  });

  // Countdown logic: find the nearest day, then get all exams on that day
  const nearestDay = upcoming[0] ? manilaDayKey(upcoming[0].date) : null;
  const nextExams = upcoming.filter(q => manilaDayKey(q.date) === nearestDay);
  const daysLeft = upcoming[0] ? daysUntil(upcoming[0].date, now) : null;

  return (
    <>
      <header className="hero" style={{ marginBottom: 18 }}>
        <div className="eyebrow">TSM 2A Assessments</div>
        <h1>Quizzes & Mock Exams</h1>
        <p>Prepare for upcoming scheduled exams or practice anytime with general quizzes.</p>
      </header>

      {/* COUNTDOWN WIDGET (Shows ALL exams on the nearest day) */}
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
        </div>
      )}

      {/* SCHEDULED ASSESSMENTS (Grouped by Date Folders) */}
      {upcoming.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: '1.2rem', color: 'var(--navy)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            📅 Scheduled Assessments
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {Object.entries(groupedByDate).map(([dateStr, exams]) => (
              <details key={dateStr} open style={{ background: 'var(--paper)', borderRadius: 12, border: '1px solid var(--line)', overflow: 'hidden' }}>
                <summary style={{ padding: '14px 16px', cursor: 'pointer', fontWeight: 800, color: 'var(--navy)', background: 'var(--bg)', borderBottom: '1px solid var(--line)' }}>
                  📁 {dateStr}
                </summary>
                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {exams.map(q => (
                    <QuizCard key={q.examId || q.title} quiz={q} />
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* UNSCHEDULED PRACTICE */}
      {practice.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: '1.2rem', color: 'var(--navy)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            📝 General Practice Quizzes
          </h2>
          <div className="grid">
            {practice.map(q => (
              <QuizCard key={q.examId || q.title} quiz={q} isPractice />
            ))}
          </div>
        </section>
      )}

      {/* ARCHIVED (Past Dates) */}
      {archived.length > 0 && (
        <section>
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 800, color: 'var(--muted)', marginBottom: 12, fontSize: '1.1rem' }}>
              🗄️ Archived Assessments (Past)
            </summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12, opacity: 0.7 }}>
              {archived.map(q => (
                <QuizCard key={q.examId || q.title} quiz={q} />
              ))}
            </div>
          </details>
        </section>
      )}

      {quizzes.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: '2rem', marginBottom: 10 }}>📭</div>
          <h3 style={{ margin: 0, color: 'var(--navy)' }}>No assessments yet</h3>
          <p className="note">Check back later when your instructor uploads exams or practice quizzes.</p>
        </div>
      )}
    </>
  );
}
