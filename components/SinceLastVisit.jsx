'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatShortDate } from '@/lib/datetime';

// items: [{ key, icon, label, date (ISO string), href? }]
export default function SinceLastVisit({ items }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const LIMIT = 5;
  const shown = showAll ? items : items.slice(0, LIMIT);

  async function markSeen() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/me/seen', { method: 'POST' });
      if (!res.ok) throw new Error('failed');
      router.refresh();
    } catch {
      setError('Could not clear this list. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" style={{ marginBottom: 18, borderLeft: '4px solid var(--gold)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, color: 'var(--navy)', fontSize: '1.1rem' }}>🆕 Since your last visit</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={markSeen} disabled={busy}>
          {busy ? 'Clearing…' : 'Mark as seen'}
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {shown.map((item) => (
          <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span>
              {item.icon}{' '}
              {item.href ? (
                <Link href={item.href}><strong>{item.label}</strong></Link>
              ) : (
                <strong>{item.label}</strong>
              )}
            </span>
            <span className="note" style={{ whiteSpace: 'nowrap' }}>{formatShortDate(item.date)}</span>
          </div>
        ))}
      </div>
      {items.length > LIMIT && (
        <button type="button" className="link-btn" style={{ marginTop: 12 }} aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show ${items.length - LIMIT} more`}
        </button>
      )}
    </section>
  );
}
