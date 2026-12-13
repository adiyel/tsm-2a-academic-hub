'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import Countdown from '@/components/Countdown';
import { formatDateTime } from '@/lib/datetime';
import PageLoading from '@/components/PageLoading';

function ElectionCard({ election, onTick }) {
  const upcoming = election.status === 'Upcoming';
  const ongoing = election.status === 'Ongoing';
  return (
    <Link href={`/elections/${election.id}`} className="card" style={{ display: 'block', textDecoration: 'none', color: 'inherit', marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0, color: 'var(--navy)' }}>{election.title}</h3>
          <p className="note" style={{ margin: '4px 0 0' }}>{election.termLabel} · {election.positionCount} position{election.positionCount === 1 ? '' : 's'}</p>
        </div>
        <span className={`badge-status ${election.status.toLowerCase()}`}>{election.status}</span>
      </div>
      <p className="note" style={{ margin: '8px 0 0' }}>
        Voting {formatDateTime(election.startsAt)} to {formatDateTime(election.endsAt)}
      </p>
      {(upcoming || ongoing) && (
        <p style={{ margin: '8px 0 0', fontWeight: 700, color: 'var(--navy)' }}>
          {upcoming ? 'Voting starts in ' : 'Voting closes in '}
          <Countdown to={upcoming ? election.startsAt : election.endsAt} onDone={onTick} />
        </p>
      )}
    </Link>
  );
}

export default function OfficersPage() {
  const [officers, setOfficers] = useState(null);
  const [elections, setElections] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, e] = await Promise.all([
        fetch('/api/officers', { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/elections', { cache: 'no-store' }).then((r) => r.json()),
      ]);
      setOfficers(o.error ? { current: [], past: [] } : o);
      setElections(e.elections || []);
      setError(o.error || e.error || '');
    } catch {
      setError('Could not load this page. Check your connection and try again.');
      setOfficers((v) => v || { current: [], past: [] });
      setElections((v) => v || []);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const ongoing = (elections || []).filter((e) => e.status === 'Ongoing');
  const upcoming = (elections || []).filter((e) => e.status === 'Upcoming');
  const completed = (elections || []).filter((e) => e.status === 'Completed');
  const term = officers?.current?.[0]?.termLabel;

  return (
    <>
      <header className="hero" style={{ marginBottom: 18 }}>
        <div className="eyebrow">TSM 2A · Student Leadership</div>
        <h1>Class Officers &amp; Elections</h1>
        <p>Meet your class officers and take part in the semester elections.</p>
      </header>
      {error && <div className="error" role="alert">{error}</div>}

      <section className="card" style={{ marginBottom: 18 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.1rem', color: 'var(--navy)' }}>Current Class Officers</h2>
        {term && <p className="note" style={{ marginBottom: 14 }}>{term}</p>}
        {officers === null ? <PageLoading label="Loading class officers…" compact /> : officers.current.length === 0 ? (
          <p className="note">The officers have not been added yet.</p>
        ) : (
          <div className="officer-grid" style={{ marginTop: term ? 0 : 12 }}>
            {officers.current.map((o) => (
              <div className="officer-card" key={o.id}>
                <Avatar photoId={o.photoId} name={o.fullName} size={96} />
                <div className="pos">{o.positionTitle}</div>
                <div className="nm">{o.fullName}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="elections" style={{ marginBottom: 18 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: '1.1rem', color: 'var(--navy)' }}>Elections</h2>
        {elections === null && <PageLoading label="Loading elections…" compact />}
        {elections !== null && elections.length === 0 && (
          <div className="card"><p className="note">No elections yet. You'll get a notification when your class admin opens one.</p></div>
        )}
        {ongoing.map((e) => <ElectionCard key={e.id} election={e} onTick={load} />)}
        {upcoming.map((e) => <ElectionCard key={e.id} election={e} onTick={load} />)}
        {completed.length > 0 && (
          <>
            <h3 style={{ margin: '18px 0 10px', fontSize: '.95rem', color: 'var(--muted)' }}>Previous elections</h3>
            {completed.map((e) => <ElectionCard key={e.id} election={e} onTick={load} />)}
          </>
        )}
      </section>

      {officers?.past?.length > 0 && (
        <section className="card faq">
          <h2 style={{ margin: '0 0 8px', fontSize: '1.05rem', color: 'var(--navy)' }}>Past officers</h2>
          {officers.past.map((group) => (
            <details key={group.termLabel}>
              <summary>{group.termLabel}</summary>
              <div className="officer-grid" style={{ marginTop: 12 }}>
                {group.officers.map((o) => (
                  <div className="officer-card" key={o.id}>
                    <Avatar photoId={o.photoId} name={o.fullName} size={72} />
                    <div className="pos">{o.positionTitle}</div>
                    <div className="nm">{o.fullName}</div>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </section>
      )}
    </>
  );
}
