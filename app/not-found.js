import Link from 'next/link';

export const metadata = { title: 'Page not found · TSM 2A Academic Hub' };

// Shown for a bad link or a page that no longer exists.
export default function NotFound() {
  return (
    <div className="card" style={{ maxWidth: 480, margin: '48px auto', textAlign: 'center' }}>
      <div style={{ fontSize: '2.4rem', marginBottom: 8 }} aria-hidden="true">🔎</div>
      <h2 style={{ margin: '0 0 8px', color: 'var(--navy)' }}>Page not found</h2>
      <p className="note" style={{ marginBottom: 16 }}>
        This link may be old or mistyped. Head back and pick up where you left off.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link href="/" className="btn btn-primary">Back to home</Link>
        <Link href="/quiz" className="btn btn-ghost">Browse quizzes</Link>
        <Link href="/resources" className="btn btn-ghost">Study resources</Link>
      </div>
    </div>
  );
}
