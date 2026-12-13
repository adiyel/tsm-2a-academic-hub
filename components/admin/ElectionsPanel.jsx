'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import ElectionEditor from './ElectionEditor';
import { formatDateTime } from '@/lib/datetime';

import PageLoading from '@/components/PageLoading';
const pushNote = (push) =>
  !push ? '' : push.enabled
    ? ` Notified ${push.sent} device${push.sent === 1 ? '' : 's'}.`
    : ' Push notifications are not set up yet, so nobody was notified.';

// The admin reviews the results and confirms who becomes an officer.
function FinalizeView({ electionId, onDone, onCancel }) {
  const [data, setData] = useState(null);
  const [winners, setWinners] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/elections/${electionId}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) return setError(d.error);
        setData(d);
        // Pre-select a clear winner; ties have to be decided by the admin.
        const initial = {};
        d.positions.forEach((p) => { if (p.leaderIds.length === 1) initial[p.id] = p.leaderIds[0]; });
        setWinners(initial);
      })
      .catch(() => setError('Could not load the results.'));
  }, [electionId]);

  const needsChoice = data ? data.positions.filter((p) => p.totalVotes > 0 && !winners[p.id]) : [];

  async function confirmResults() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/elections/${electionId}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ winners }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setError(body.error || 'Could not confirm the results.');
      onDone(`Results confirmed. The Current Class Officers list now has ${body.applied} new officer${body.applied === 1 ? '' : 's'}.`);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Confirm results</h2>
      {data && (
        <p className="note" style={{ marginBottom: 14 }}>
          {data.election.title} · {data.voters} student{data.voters === 1 ? '' : 's'} voted. Choose the winner of each position.
          Confirming updates the Current Class Officers list and cannot be undone here (you can edit officers afterwards).
        </p>
      )}
      {error && <div className="error" role="alert">{error}</div>}
      {!data && !error && <PageLoading label="Loading elections…" compact />}

      {data?.positions.map((p) => (
        <div key={p.id} style={{ marginBottom: 16 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: '.95rem' }}>
            {p.title} {p.tie && <span className="tag off">Tie: you decide</span>}
          </h3>
          {p.totalVotes === 0 ? <p className="note">Nobody voted for this position, so no officer will be set.</p> : p.candidates.map((c) => {
            const isLeader = p.leaderIds.includes(c.id);
            return (
              <label key={c.id} className={`option-row${winners[p.id] === c.id ? ' selected' : ''}`}
                     style={{ opacity: isLeader ? 1 : 0.6, cursor: isLeader ? 'pointer' : 'not-allowed' }}>
                <input type="radio" name={`win-${p.id}`} disabled={!isLeader} checked={winners[p.id] === c.id}
                       onChange={() => setWinners((w) => ({ ...w, [p.id]: c.id }))} />
                <Avatar photoId={c.photoId} name={c.fullName} size={36} />
                <span style={{ flex: 1 }}>{c.fullName}</span>
                <strong>{c.votes} <span className="note">({c.percent}%)</span></strong>
              </label>
            );
          })}
        </div>
      ))}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={confirmResults} disabled={busy || !data || needsChoice.length > 0}>
          {busy ? 'Saving…' : 'Confirm and update officers'}
        </button>
        <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
      {needsChoice.length > 0 && (
        <p className="note" style={{ marginTop: 8 }}>Choose a winner for: {needsChoice.map((p) => p.title).join(', ')}.</p>
      )}
    </section>
  );
}

export default function ElectionsPanel() {
  const [elections, setElections] = useState(null);
  const [mode, setMode] = useState({ view: 'list' }); // list | editor | finalize
  const [message, setMessage] = useState({ type: '', text: '' });
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/elections', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not load elections.' });
        setElections([]);
        return;
      }
      setElections(data.elections);
    } catch {
      setElections([]);
      setMessage({ type: 'error', text: 'Network error while loading elections.' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function openEditor(id) {
    setMessage({ type: '', text: '' });
    if (!id) return setMode({ view: 'editor', id: null, initial: null });
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/elections/${id}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage({ type: 'error', text: data.error || 'Could not open the election.' });
      setMode({ view: 'editor', id, initial: data });
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusyId(null);
    }
  }

  async function call(id, path, options, onOk) {
    setMessage({ type: '', text: '' });
    setBusyId(id);
    try {
      const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage({ type: 'error', text: data.error || 'Something went wrong.' });
      setMessage({ type: 'success', text: onOk(data) });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusyId(null);
    }
  }

  const publish = (e) => call(e.id, `/api/admin/elections/${e.id}`, { method: 'PATCH', body: JSON.stringify({ published: true }) },
    (d) => `Election published.${pushNote(d.push)}`);
  const unpublish = (e) => call(e.id, `/api/admin/elections/${e.id}`, { method: 'PATCH', body: JSON.stringify({ published: false }) },
    () => 'Election hidden from students.');
  const remove = (e) => confirm(`Delete “${e.title}”?`) && call(e.id, `/api/admin/elections/${e.id}`, { method: 'DELETE' }, () => 'Election deleted.');
  const sendNotice = (e, type, label) =>
    confirm(`Send “${label}” to students now?`) &&
    call(e.id, `/api/admin/elections/${e.id}/notify`, { method: 'POST', body: JSON.stringify({ type }) },
      (d) => `Sent.${pushNote(d.push)}`);

  if (mode.view === 'editor') {
    return (
      <ElectionEditor
        key={mode.id || 'new'}
        electionId={mode.id}
        initial={mode.initial}
        onSaved={(text) => { setMode({ view: 'list' }); setMessage({ type: 'success', text }); load(); }}
        onCancel={() => setMode({ view: 'list' })}
      />
    );
  }
  if (mode.view === 'finalize') {
    return (
      <FinalizeView
        electionId={mode.id}
        onDone={(text) => { setMode({ view: 'list' }); setMessage({ type: 'success', text }); load(); }}
        onCancel={() => setMode({ view: 'list' })}
      />
    );
  }

  return (
    <section className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>Elections</h2>
        <button className="btn btn-primary" onClick={() => openEditor(null)}>+ New election</button>
      </div>
      {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

      {elections === null ? <PageLoading label="Loading elections…" compact /> : elections.length === 0 ? (
        <p className="note">No elections yet. Create one at the start of each semester.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {elections.map((e) => {
            const working = busyId === e.id;
            const finalized = Boolean(e.finalizedAt);
            const beforeVoting = e.status === 'Upcoming';
            return (
              <div className="review-item" key={e.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                  <div>
                    <div className="rq" style={{ margin: 0 }}>{e.title}</div>
                    <div className="note">{e.termLabel} · {e.positionCount} position{e.positionCount === 1 ? '' : 's'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    {!e.published && <span className="badge-status draft">Draft</span>}
                    {e.published && <span className={`badge-status ${e.status.toLowerCase()}`}>{e.status}</span>}
                    {finalized && <span className="tag on">Officers updated</span>}
                  </div>
                </div>
                <div className="note" style={{ marginBottom: 10 }}>
                  {formatDateTime(e.startsAt)} to {formatDateTime(e.endsAt)} · {e.voters} voter{e.voters === 1 ? '' : 's'} so far
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {!e.published && <button className="btn btn-primary btn-sm" onClick={() => publish(e)} disabled={working}>Publish</button>}
                  {!finalized && (beforeVoting || !e.published) && (
                    <button className="btn btn-ghost btn-sm" onClick={() => openEditor(e.id)} disabled={working}>Edit</button>
                  )}
                  {e.published && beforeVoting && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => sendNotice(e, 'upcoming', 'Voting opens soon')} disabled={working}>Send reminder now</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => unpublish(e)} disabled={working}>Hide</button>
                    </>
                  )}
                  {e.published && e.status === 'Ongoing' && (
                    <button className="btn btn-primary btn-sm" onClick={() => sendNotice(e, 'started', 'Voting is open')} disabled={working}>
                      {e.notified.started ? 'Send “voting is open” again' : 'Announce voting is open'}
                    </button>
                  )}
                  {e.published && e.status === 'Completed' && !finalized && (
                    <button className="btn btn-primary btn-sm" onClick={() => setMode({ view: 'finalize', id: e.id })}>Review and confirm results</button>
                  )}
                  {e.published && <Link href={`/elections/${e.id}`} className="btn btn-ghost btn-sm" target="_blank">Open page ↗</Link>}
                  {!finalized && <button className="btn btn-danger btn-sm" onClick={() => remove(e)} disabled={working}>Delete</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
