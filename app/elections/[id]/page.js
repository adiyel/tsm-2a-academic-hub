'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import Countdown from '@/components/Countdown';
import { formatDateTime } from '@/lib/datetime';

function Candidate({ c, children }) {
  return (
    <div className="candidate" style={{ flex: 1, minWidth: 0 }}>
      <Avatar photoId={c.photoId} name={c.fullName} size={52} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700 }}>{c.fullName}</div>
        {c.platform && (
          <details style={{ marginTop: 2 }}>
            <summary className="note" style={{ cursor: 'pointer' }}>Platform</summary>
            <p className="note" style={{ margin: '4px 0 0', whiteSpace: 'pre-line' }}>{c.platform}</p>
          </details>
        )}
        {children}
      </div>
    </div>
  );
}

function Ballot({ position, electionId, canVote, onVoted }) {
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const voted = position.myVoteCandidateId;
  const myCandidate = position.candidates.find((c) => c.id === voted);

  async function submit() {
    const candidate = position.candidates.find((c) => c.id === choice);
    if (!confirm(`Vote for ${candidate.fullName} as ${position.title}? Your vote is final and cannot be changed.`)) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/elections/${electionId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positionId: position.id, candidateId: choice }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || 'Could not record your vote.');
      await onVoted();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" style={{ marginBottom: 14 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--navy)' }}>{position.title}</h2>
      {error && <div className="error" role="alert">{error}</div>}

      {voted ? (
        <>
          <div className="success" role="status">✓ You voted for <strong>{myCandidate?.fullName}</strong>. Votes are final.</div>
          {position.candidates.map((c) => (
            <div key={c.id} className={`option-row${c.id === voted ? ' mine' : ''}`} style={{ cursor: 'default' }}>
              <Candidate c={c} />
              {c.id === voted && <span className="tag on">Your vote</span>}
            </div>
          ))}
        </>
      ) : (
        <>
          <div role="radiogroup" aria-label={position.title}>
            {position.candidates.map((c) => (
              <label key={c.id} className={`option-row${choice === c.id ? ' selected' : ''}`} style={{ cursor: canVote ? 'pointer' : 'default' }}>
                {canVote && <input type="radio" name={`pos-${position.id}`} checked={choice === c.id} onChange={() => setChoice(c.id)} />}
                <Candidate c={c} />
              </label>
            ))}
          </div>
          {canVote && (
            <button className="btn btn-primary" onClick={submit} disabled={busy || choice === null}>
              {busy ? 'Saving…' : `Vote for ${position.title}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Results({ position, finalized }) {
  const leaders = new Set(position.leaderIds);
  return (
    <section className="card" style={{ marginBottom: 14 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--navy)' }}>{position.title}</h2>
      {position.totalVotes === 0 ? <p className="note">Nobody voted for this position.</p> : (
        <>
          {position.candidates.map((c) => {
            const isWinner = position.winnerCandidateId === c.id;
            const isLeader = leaders.has(c.id);
            return (
              <div key={c.id} className={`result-bar${isWinner || (!finalized && isLeader && !position.tie) ? ' leader' : ''}`}>
                <div className="fill" style={{ width: `${c.percent}%` }} />
                <div className="row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <Avatar photoId={c.photoId} name={c.fullName} size={34} />
                    <span style={{ fontWeight: 700 }}>{c.fullName}</span>
                    {isWinner && <span className="tag on">Elected</span>}
                    {!finalized && isLeader && <span className="tag off">{position.tie ? 'Tied' : 'Leading'}</span>}
                    {position.myVoteCandidateId === c.id && <span className="note">· your vote</span>}
                  </span>
                  <strong>{c.percent}% <span className="note">({c.votes})</span></strong>
                </div>
              </div>
            );
          })}
          <p className="note">{position.totalVotes} vote{position.totalVotes === 1 ? '' : 's'}{position.tie && !finalized ? ' · tie: your admin will decide' : ''}</p>
        </>
      )}
    </section>
  );
}

export default function ElectionPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/elections/${id}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(res.status === 404 ? 'This election was not found.' : body.error || 'Could not load the election.');
        return;
      }
      setError('');
      setData(body);
    } catch {
      setError('Network error. Check your connection and try again.');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (error && !data) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
        <p className="note" style={{ marginBottom: 12 }}>{error}</p>
        <Link href="/officers" className="btn btn-primary">Back to elections</Link>
      </div>
    );
  }
  if (!data) return <div className="card" style={{ maxWidth: 520, margin: '40px auto' }}><p className="note">Loading…</p></div>;

  const { election, status, positions, loggedIn } = data;
  const finalized = Boolean(election.finalizedAt);
  const votedAll = positions.length > 0 && positions.every((p) => p.myVoteCandidateId);

  return (
    <div style={{ maxWidth: 720, margin: '24px auto' }}>
      <p style={{ margin: '0 0 10px' }}><Link href="/officers" style={{ color: 'var(--blue)', fontWeight: 700 }}>← Class officers &amp; elections</Link></p>

      <header className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.4rem', color: 'var(--navy)' }}>{election.title}</h1>
            <p className="note" style={{ margin: '4px 0 0' }}>{election.termLabel}</p>
          </div>
          <span className={`badge-status ${status.toLowerCase()}`}>{status}</span>
        </div>
        <p className="note" style={{ margin: '10px 0 0' }}>
          Voting: {formatDateTime(election.startsAt)} to {formatDateTime(election.endsAt)}
        </p>
        {status === 'Upcoming' && (
          <p style={{ margin: '10px 0 0', fontWeight: 800, fontSize: '1.1rem', color: 'var(--navy)' }}>
            Voting starts in <Countdown to={election.startsAt} onDone={load} />
          </p>
        )}
        {status === 'Ongoing' && (
          <p style={{ margin: '10px 0 0', fontWeight: 800, color: 'var(--navy)' }}>
            Voting closes in <Countdown to={election.endsAt} onDone={load} />
          </p>
        )}
      </header>

      {status === 'Upcoming' && (
        <>
          <p className="note" style={{ marginBottom: 12 }}>Get to know the candidates. You can vote once voting opens. One vote per position, and votes are final.</p>
          {positions.map((p) => (
            <Ballot key={p.id} position={p} electionId={election.id} canVote={false} onVoted={load} />
          ))}
        </>
      )}

      {status === 'Ongoing' && (
        <>
          {!loggedIn && (
            <div className="card" style={{ marginBottom: 14, textAlign: 'center' }}>
              <p className="note" style={{ marginBottom: 12 }}>Log in with your class account to vote.</p>
              <Link href="/login" className="btn btn-primary">Log in</Link>
            </div>
          )}
          {votedAll && <div className="success" role="status">🎉 You have voted in every position. Thank you! Results will be shown when voting ends.</div>}
          {positions.map((p) => (
            <Ballot key={p.id} position={p} electionId={election.id} canVote={loggedIn} onVoted={load} />
          ))}
        </>
      )}

      {status === 'Completed' && (
        <>
          <div className="card" style={{ marginBottom: 14 }}>
            <strong style={{ color: 'var(--navy)' }}>Voting has ended.</strong>
            <p className="note" style={{ margin: '4px 0 0' }}>
              {data.turnout} of {data.studentCount} student{data.studentCount === 1 ? '' : 's'} voted
              {data.studentCount > 0 ? ` (${Math.round((data.turnout / data.studentCount) * 100)}%)` : ''}.{' '}
              {finalized
                ? 'The results were confirmed and the Current Class Officers list was updated.'
                : 'These are the results. The officers list updates once your class admin confirms them.'}
            </p>
          </div>
          {positions.map((p) => <Results key={p.id} position={p} finalized={finalized} />)}
        </>
      )}
    </div>
  );
}
