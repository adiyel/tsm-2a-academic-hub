'use client';

import { useCallback, useEffect, useState } from 'react';
import QuizzesPanel from '@/components/admin/QuizzesPanel';
import MaterialsPanel from '@/components/admin/MaterialsPanel';
import StudentsPanel from '@/components/admin/StudentsPanel';
import { formatPostedAt } from '@/lib/datetime';
import AnnouncementBody from '@/components/AnnouncementBody';

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [admin, setAdmin] = useState(false);

  const check = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', { cache: 'no-store' });
      const data = await res.json();
      setAdmin(Boolean(data.admin));
    } catch {
      setAdmin(false);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => { check(); }, [check]);

  if (checking) return <section className="card"><p className="note">Checking access…</p></section>;
  if (!admin) return <LoginForm onSuccess={check} />;

  return <Dashboard onLogout={check} />;
}

function LoginForm({ onSuccess }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Incorrect password.');
        return;
      }
      setPassword('');
      onSuccess();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="hero" style={{ marginBottom: 18 }}>
        <div className="eyebrow">Restricted area</div>
        <h1>Admin access</h1>
        <p>Only authorized officers of TSM 2A may edit content and manage the leaderboard.</p>
      </header>

      <section className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
        <form onSubmit={submit}>
          {error && <div className="error">{error}</div>}
          <div className="field">
            <label htmlFor="admin-password">Admin password</label>
            <input id="admin-password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </>
  );
}

function Dashboard({ onLogout }) {
  const [tab, setTab] = useState('questions');
  
  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    onLogout();
  }

  return (
    <>
      <header className="hero" style={{ marginBottom: 18 }}>
        <div className="eyebrow">Authorized</div>
        <h1>Admin dashboard</h1>
        <p>Manage the question bank, announcements, and leaderboard for TSM 2A.</p>
        <div className="pills">
          <span className="pill">Signed in as admin</span>
          <button className="pill" onClick={logout} style={{ cursor: 'pointer', font: 'inherit' }}>Sign out →</button>
        </div>
      </header>

      <div className="tabs">
        {[
          ['questions', 'Quizzes & Exams'],
          ['subjects', 'Subjects & Resources'],
          ['materials', 'Manage Materials'],
          ['announcements', 'Announcements'],
          ['students', 'Students'],
          ['scores', 'Leaderboard'],
        ].map(([key, label]) => (
          <button key={key} className={`tab${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'questions' && <QuizzesPanel />}
      {tab === 'subjects' && <SubjectsPanel />}
      {tab === 'materials' && <MaterialsPanel />}
      {tab === 'announcements' && <AnnouncementsPanel />}
      {tab === 'students' && <StudentsPanel />}
      {tab === 'scores' && <ScoresPanel />}
    </>
  );
}

function SubjectsPanel() {
  const [subjects, setSubjects] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', color: '#246b91' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/subjects', { cache: 'no-store' });
    const data = await res.json();
    setSubjects(data.subjects || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    const res = await fetch('/api/subjects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: 'error', text: data.error || 'Could not create subject.' });
    } else {
      setForm({ name: '', code: '', color: '#246b91' });
      setMsg({ type: 'success', text: 'Subject created.' });
      load();
    }
    setBusy(false);
  }

  async function remove(id) {
    if (!confirm('Delete this subject and ALL its materials?')) return;
    await fetch(`/api/subjects/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>Manage Subjects</h2>
      {msg.text && <div className={msg.type === 'error' ? 'error' : 'success'}>{msg.text}</div>}
      
      <form onSubmit={add} style={{ marginBottom: 24 }}>
        <div className="row2">
          <div className="field">
            <label>Subject Name</label>
            <input className="input" value={form.name} required
                   placeholder="e.g. Social Science 1C"
                   onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label>Code (optional)</label>
            <input className="input" value={form.code}
                   placeholder="e.g. SS1C"
                   onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
        </div>
         <div className="field">
            <label>Color</label>
            <input type="color" className="input" value={form.color}
                   onChange={(e) => setForm({ ...form, color: e.target.value })}
                   style={{ padding: 4, height: 40 }} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Creating...' : 'Add Subject'}
        </button>
      </form>

      <h3 style={{ fontSize: '0.95rem', color: 'var(--navy)', marginBottom: 10 }}>Existing Subjects</h3>
      {subjects === null ? (
        <p className="note">Loading…</p>
      ) : subjects.length === 0 ? (
        <p className="note">No subjects yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {subjects.map((s) => (
            <div className="review-item" key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="rq" style={{ marginBottom: 2 }}>{s.name}</div>
                <div className="note">
                  {s.code ? `${s.code} · ` : ''}{s.materialCount} material{s.materialCount === 1 ? '' : 's'}
                </div>
              </div>
              <button className="btn btn-danger btn-sm" onClick={() => remove(s.id)}>Delete</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AnnouncementsPanel() {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState({ title: '', body: '', pinned: false, notify: true, important: false });
  const [message, setMessage] = useState({ type: '', text: '' });
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/announcements', { cache: 'no-store' });
    const data = await res.json();
    setItems(data.announcements || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add(e) {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    setPosting(true);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not post the announcement.' });
        return;
      }
      let text = 'Announcement posted.';
      if (form.notify && data.push) {
        text += data.push.enabled
          ? ` Notified ${data.push.sent} device${data.push.sent === 1 ? '' : 's'}.`
          : ' Push notifications are not set up yet, so nobody was notified.';
      }
      setForm({ title: '', body: '', pinned: false, notify: form.notify, important: false });
      setMessage({ type: 'success', text });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setPosting(false);
    }
  }

  async function remove(id) {
    if (!confirm('Delete this announcement?')) return;
    await fetch(`/api/announcements/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <>
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>New announcement</h2>
        {message.text && <div className={message.type === 'error' ? 'error' : 'success'}>{message.text}</div>}
        <form onSubmit={add}>
          <div className="field">
            <label>Title</label>
            <input className="input" value={form.title} maxLength={120}
                   onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <p className="note" style={{ marginTop: 6 }}>
              Write it like a headline, for example “Exam moved to Friday, 9 AM”. It is the first line students see in the notification.
            </p>
          </div>
          <div className="field">
            <label>Message</label>
            <textarea className="textarea" style={{ minHeight: 140 }} value={form.body} maxLength={4000}
                      onChange={(e) => setForm({ ...form, body: e.target.value })} required />
            <p className="note" style={{ marginTop: 6 }}>
              Leave a blank line between paragraphs. Start lines with “- ” for bullets or “1. ” for numbered steps.
              Use **double asterisks** for bold. Links turn clickable automatically.
            </p>
          </div>

          {form.body.trim() && (
            <div className="field">
              <label>Preview (what students will see)</label>
              <div style={{ border: '1px dashed var(--line)', borderRadius: 12, padding: '10px 14px' }}>
                {form.title.trim() && (
                  <div style={{ fontWeight: 800, color: 'var(--navy)', fontSize: '1.05rem' }}>{form.pinned ? '📌 ' : ''}{form.title}</div>
                )}
                <AnnouncementBody text={form.body} />
              </div>
            </div>
          )}

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, fontSize: '.88rem' }}>
            <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
            Pin to the top
          </label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, fontSize: '.88rem' }}>
            <input type="checkbox" checked={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.checked })} />
            Send a push notification to students who turned them on
          </label>
          {form.notify && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '0 0 12px 24px', fontSize: '.88rem' }}>
              <input type="checkbox" checked={form.important} onChange={(e) => setForm({ ...form, important: e.target.checked })} />
              🚨 Important: make the notification stand out (use it sparingly)
            </label>
          )}
          <button className="btn btn-primary" type="submit" disabled={posting}>
            {posting ? 'Posting…' : 'Post announcement'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>Existing announcements</h2>
        {items === null ? (
          <p className="note">Loading…</p>
        ) : items.length === 0 ? (
          <p className="note">None yet.</p>
        ) : (
          items.map((a) => (
            <div className="review-item" key={a.id}>
              <div className="rq">{a.pinned ? '📌 ' : ''}{a.title}</div>
              <div className="ra">
                <AnnouncementBody text={a.body} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '.8rem', color: 'var(--muted)' }}>
                  <span style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--navy)' }}>
                    MAYOR
                  </span>
                  <span>·</span>
                  <span>
                    {formatPostedAt(a.createdAt)}
                  </span>
                </div>
              </div>
              <div style={{ marginTop: 10 }}>
                <button className="btn btn-danger btn-sm" onClick={() => remove(a.id)}>Delete</button>
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}

function ScoresPanel() {
  const [items, setItems] = useState(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/scores?limit=200', { cache: 'no-store' });
    const data = await res.json();
    setItems(data.scores || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    if (!confirm('Remove this entry from the leaderboard?')) return;
    await fetch(`/api/scores/${id}`, { method: 'DELETE' });
    load();
  }

  async function clearAll() {
    if (!confirm('Delete ALL leaderboard entries? This cannot be undone.')) return;
    await fetch('/api/scores', { method: 'DELETE' });
    load();
  }

  return (
    <section className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>Leaderboard entries</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={load}>Refresh ↻</button>
          <button className="btn btn-danger btn-sm" onClick={clearAll}>Clear all</button>
        </div>
      </div>

      {items === null ? (
        <p className="note">Loading…</p>
      ) : items.length === 0 ? (
        <p className="note">No scores submitted yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Score</th>
                <th>%</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((s, i) => (
                <tr key={s.id}>
                  <td>{i + 1}</td>
                  <td style={{ fontWeight: 700 }}>
                    {s.name} {s.isAnonymous && <span className="note">(Hidden)</span>}
                  </td>
                  <td>{s.score}/{s.total}</td>
                  <td style={{ fontWeight: 800, color: 'var(--navy)' }}>{s.percent}%</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(s.id)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
