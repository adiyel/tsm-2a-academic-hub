'use client';

import { useEffect } from 'react';
import Link from 'next/link';

// Shown when something crashes while a page is loading or running.
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error('Page error:', error);
  }, [error]);

  return (
    <div className="card" role="alert" style={{ maxWidth: 480, margin: '48px auto', textAlign: 'center' }}>
      <div style={{ fontSize: '2.4rem', marginBottom: 8 }} aria-hidden="true">⚠️</div>
      <h2 style={{ margin: '0 0 8px', color: 'var(--navy)' }}>Something went wrong</h2>
      <p className="note" style={{ marginBottom: 16 }}>
        We couldn't load this page. Check your connection and try again. If it keeps happening, tell your class mayor.
      </p>
      {error?.digest && <p className="note" style={{ marginBottom: 16 }}>Error code: {error.digest}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
        <Link href="/" className="btn btn-ghost">Back to home</Link>
      </div>
    </div>
  );
}
