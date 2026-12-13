'use client';

import { useCallback, useEffect, useState } from 'react';

import PageLoading from '@/components/PageLoading';
const EMPTY_FORM = { subjectId: '', term: 'Midterm', title: '', description: '', url: '', notify: true };

const pushNote = (push) =>
  !push ? '' : push.enabled
    ? ` Notified ${push.sent} device${push.sent === 1 ? '' : 's'}.`
    : ' Push notifications are not set up yet, so nobody was notified.';

export default function MaterialsPanel() {
  const [materials, setMaterials] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/materials', { cache: 'no-store' });
      const data = await res.json();
      // Reported materials first, so they get checked.
      setMaterials([...(data.materials || [])].sort((a, b) => (b.reportCount || 0) - (a.reportCount || 0)));
    } catch {
      setMaterials([]);
      setMessage({ type: 'error', text: 'Could not load materials. Please refresh.' });
    }
  }, []);

  useEffect(() => {
    load();
    fetch('/api/subjects')
      .then((r) => r.json())
      .then((d) => setSubjects(d.subjects || []))
      .catch(() => {});
  }, [load]);

  async function addOfficial(e) {
    e.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch('/api/materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not add the material.' });
        return;
      }
      setForm(EMPTY_FORM);
      setShowForm(false);
      setMessage({ type: 'success', text: `Official material added.${pushNote(data.push)}` });
      await load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function setVerified(m, verified) {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/materials/${m.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verified }),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json().catch(() => ({}));
      if (verified) setMessage({ type: 'success', text: `Marked as verified.${pushNote(data.push)}` });
      await load();
    } catch {
      setMessage({ type: 'error', text: 'Could not update that material.' });
    }
  }

  async function dismissReports(m) {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/materials/${m.id}/report`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      await load();
    } catch {
      setMessage({ type: 'error', text: 'Could not dismiss the reports.' });
    }
  }

  async function remove(m) {
    if (!confirm('Are you sure you want to delete this material?')) return;
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/materials/${m.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      await load();
    } catch {
      setMessage({ type: 'error', text: 'Could not delete that material.' });
    }
  }

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>Manage Materials</h2>
      {message.text && (
        <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>
      )}

      <div style={{ marginBottom: 24, paddingBottom: 24, borderBottom: '1px solid #eee' }}>
        <button className="btn btn-ghost" onClick={() => setShowForm(!showForm)} style={{ marginBottom: 12 }}>
          {showForm ? 'Cancel' : '+ Add Official Material'}
        </button>

        {showForm && (
          <form onSubmit={addOfficial}>
            <div className="row2">
              <div className="field">
                <label htmlFor="mat-subject">Subject</label>
                <select id="mat-subject" className="input" required value={form.subjectId}
                        onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                  <option value="">Select Subject...</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="mat-term">Term</label>
                <select id="mat-term" className="input" value={form.term}
                        onChange={(e) => setForm({ ...form, term: e.target.value })}>
                  <option value="Midterm">Midterm</option>
                  <option value="Finals">Finals</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="mat-title">Title</label>
              <input id="mat-title" className="input" required value={form.title}
                     onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Chapter 1 Reviewer" />
            </div>
            <div className="field">
              <label htmlFor="mat-desc">Description (optional)</label>
              <input id="mat-desc" className="input" value={form.description}
                     onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="mat-url">Google Drive Link (PDF or Folder)</label>
              <input id="mat-url" className="input" type="url" required value={form.url}
                     onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://drive.google.com/..." />
            </div>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, fontSize: '.88rem' }}>
              <input type="checkbox" checked={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.checked })} />
              Send a push notification to students
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save Material'}
            </button>
          </form>
        )}
      </div>

      {materials === null ? (
        <PageLoading label="Loading materials…" compact />
      ) : materials.length === 0 ? (
        <p className="note">No materials uploaded yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {materials.map((m) => (
            <div className="review-item" key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="rq">{m.title}</div>
                <span className={`tag ${m.verified ? 'on' : 'off'}`} style={{ fontSize: '0.75rem' }}>
                  {m.verified ? 'Verified' : 'Unverified'}
                </span>
              </div>

              {m.reportCount > 0 && (
                <div className="error" style={{ margin: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span>
                    ⚠ {m.reportCount} report{m.reportCount === 1 ? '' : 's'}
                    {m.reportReasons?.length ? `: ${m.reportReasons.join(', ')}` : ''}
                  </span>
                  <button className="btn btn-ghost btn-sm" onClick={() => dismissReports(m)}>Dismiss reports</button>
                </div>
              )}

              <div className="note" style={{ marginBottom: 4 }}>{m.description || 'No description provided.'}</div>

              <div className="note" style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                Uploaded by: <strong>{m.uploadedByName}</strong> · {m.type === 'official' ? 'Official' : 'Community'}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8, flexWrap: 'wrap' }}>
                <a href={m.url} target="_blank" rel="noopener noreferrer"
                   style={{ color: 'var(--navy)', fontWeight: 600, fontSize: '.9rem', textDecoration: 'underline' }}>
                  Open Link ↗
                </a>
                <div style={{ display: 'flex', gap: 8 }}>
                  {m.verified ? (
                    <button className="btn btn-ghost btn-sm" onClick={() => setVerified(m, false)}>Remove verified</button>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => setVerified(m, true)}>Mark verified</button>
                  )}
                  <button className="btn btn-danger btn-sm" onClick={() => remove(m)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
