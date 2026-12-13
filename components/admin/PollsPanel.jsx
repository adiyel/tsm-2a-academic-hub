'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatDateTime, toManilaInputValue } from '@/lib/datetime';

import PageLoading from '@/components/PageLoading';
const EMPTY = { question: '', description: '', options: ['', ''], maxChanges: 2, resultsMode: 'after_vote', closesAt: '', notify: true };

const pushNote = (push) =>
  !push ? '' : push.enabled
    ? ` Notified ${push.sent} device${push.sent === 1 ? '' : 's'}.`
    : ' Push notifications are not set up yet, so nobody was notified.';

export default function PollsPanel() {
  const [polls, setPolls] = useState(null);
  const [form, setForm] = useState(null); // null = list view; object = editor
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/polls', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not load polls.' });
        setPolls([]);
        return;
      }
      setPolls(data.polls);
    } catch {
      setPolls([]);
      setMessage({ type: 'error', text: 'Network error while loading polls.' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openNew() {
    setEditId(null);
    setForm({ ...EMPTY, options: ['', ''] });
    setError('');
    setMessage({ type: '', text: '' });
  }

  function openEdit(p) {
    setEditId(p.id);
    setForm({
      question: p.question, description: p.description || '', options: p.options.map((o) => o.label),
      maxChanges: p.maxChanges, resultsMode: p.resultsMode, closesAt: toManilaInputValue(p.closesAt), notify: true,
    });
    setError('');
    setMessage({ type: '', text: '' });
  }

  const setOption = (i, value) => setForm((f) => ({ ...f, options: f.options.map((o, j) => (j === i ? value : o)) }));

  async function save(publish) {
    setBusy(true);
    setError('');
    try {
      const payload = { ...form, closesAt: form.closesAt || null, publish, notify: form.notify };
      let res = await fetch(editId ? `/api/admin/polls/${editId}` : '/api/admin/polls', {
        method: editId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      let data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'Could not save the poll.');

      let text = editId ? 'Draft saved.' : publish ? 'Poll published.' : 'Draft saved.';
      if (editId && publish) {
        // Editing saves the draft; publishing is a second step.
        res = await fetch(`/api/admin/polls/${editId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'publish', notify: form.notify }),
        });
        data = await res.json().catch(() => ({}));
        if (!res.ok) return setError(data.error || 'Saved, but could not publish.');
        text = 'Poll published.';
      }
      if (publish && form.notify) text += pushNote(data.push);
      setForm(null);
      setMessage({ type: 'success', text });
      load();
    } catch {
      setError('Network error. Your changes are still here, so try again.');
    } finally {
      setBusy(false);
    }
  }

  async function action(p, act) {
    if (act === 'close' && !confirm('Close this poll? Students will no longer be able to vote or change their votes.')) return;
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/admin/polls/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: act }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage({ type: 'error', text: data.error || 'Could not update the poll.' });
      setMessage({ type: 'success', text: act === 'publish' ? `Poll published.${pushNote(data.push)}` : 'Poll closed.' });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    }
  }

  async function remove(p) {
    if (!confirm('Delete this poll and all its votes?')) return;
    try {
      const res = await fetch(`/api/admin/polls/${p.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      setMessage({ type: 'success', text: 'Poll deleted.' });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not delete the poll.' });
    }
  }

  if (form) {
    return (
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>{editId ? 'Edit draft poll' : 'New poll'}</h2>
        {error && <div className="error" role="alert">{error}</div>}

        <div className="field">
          <label htmlFor="poll-q">Question</label>
          <input id="poll-q" className="input" value={form.question} maxLength={200}
                 onChange={(e) => setForm({ ...form, question: e.target.value })} placeholder="e.g. Where should we hold the class party?" />
        </div>
        <div className="field">
          <label htmlFor="poll-d">Details (optional)</label>
          <textarea id="poll-d" className="textarea" style={{ minHeight: 70 }} value={form.description} maxLength={500}
                    onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
          <legend className="note" style={{ marginBottom: 6 }}>Options (2 to 10)</legend>
          <div style={{ display: 'grid', gap: 8 }}>
            {form.options.map((o, i) => (
              <div key={i} style={{ display: 'flex', gap: 8 }}>
                <input className="input" value={o} maxLength={100} aria-label={`Option ${i + 1}`}
                       onChange={(e) => setOption(i, e.target.value)} />
                <button type="button" className="btn btn-ghost btn-sm" disabled={form.options.length <= 2}
                        onClick={() => setForm({ ...form, options: form.options.filter((_, j) => j !== i) })}
                        aria-label={`Remove option ${i + 1}`}>✕</button>
              </div>
            ))}
          </div>
          {form.options.length < 10 && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }}
                    onClick={() => setForm({ ...form, options: [...form.options, ''] })}>+ Add option</button>
          )}
        </fieldset>

        <div className="row2">
          <div className="field">
            <label htmlFor="poll-changes">Vote changes allowed</label>
            <select id="poll-changes" className="input" value={form.maxChanges}
                    onChange={(e) => setForm({ ...form, maxChanges: Number(e.target.value) })}>
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'None (votes are final)' : `${n} change${n === 1 ? '' : 's'}`}</option>)}
            </select>
            <p className="note" style={{ marginTop: 6 }}>Undoing a vote counts as a change.</p>
          </div>
          <div className="field">
            <label htmlFor="poll-results">Show results to students</label>
            <select id="poll-results" className="input" value={form.resultsMode}
                    onChange={(e) => setForm({ ...form, resultsMode: e.target.value })}>
              <option value="after_vote">Right after they vote</option>
              <option value="after_close">Only after the poll closes</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="poll-close">Closes at (Philippine time, optional)</label>
          <input id="poll-close" type="datetime-local" className="input" value={form.closesAt}
                 onChange={(e) => setForm({ ...form, closesAt: e.target.value })} />
          <p className="note" style={{ marginTop: 6 }}>Leave empty to close it yourself. Votes are private: you only see totals.</p>
        </div>

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, fontSize: '.88rem' }}>
          <input type="checkbox" checked={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.checked })} />
          Send a push notification when it is published
        </label>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => save(true)} disabled={busy}>{busy ? 'Saving…' : 'Publish now'}</button>
          <button className="btn btn-ghost" onClick={() => save(false)} disabled={busy}>Save as draft</button>
          <button className="btn btn-ghost" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>Polls</h2>
        <button className="btn btn-primary" onClick={openNew}>+ New poll</button>
      </div>
      {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

      {polls === null ? <PageLoading label="Loading polls…" compact /> : polls.length === 0 ? (
        <p className="note">No polls yet. Create one when the class needs to decide something.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {polls.map((p) => (
            <div className="review-item" key={p.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <div className="rq" style={{ margin: 0 }}>{p.question}</div>
                <span className={`badge-status ${p.phase}`}>{p.phase === 'draft' ? 'Draft' : p.phase === 'open' ? 'Open' : 'Closed'}</span>
              </div>
              <div className="note" style={{ marginBottom: 8 }}>
                {p.totalVotes} vote{p.totalVotes === 1 ? '' : 's'}
                {p.closesAt ? ` · closes ${formatDateTime(p.closesAt)}` : ''}
                {` · ${p.maxChanges} change${p.maxChanges === 1 ? '' : 's'} allowed`}
              </div>
              {p.phase !== 'draft' && p.options.map((o) => (
                <div className="result-bar" key={o.id}>
                  <div className="fill" style={{ width: `${o.percent}%` }} />
                  <div className="row"><span>{o.label}</span><strong>{o.percent}% <span className="note">({o.votes})</span></strong></div>
                </div>
              ))}
              {p.phase === 'draft' && <div className="note" style={{ marginBottom: 8 }}>{p.options.map((o) => o.label).join(' · ')}</div>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                {p.phase === 'draft' && <button className="btn btn-primary btn-sm" onClick={() => action(p, 'publish')}>Publish</button>}
                {p.phase === 'draft' && <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>}
                {p.phase === 'open' && <button className="btn btn-primary btn-sm" onClick={() => action(p, 'close')}>Close poll</button>}
                <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
