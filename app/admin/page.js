'use client';

import { useCallback, useEffect, useState } from 'react';
import QuizzesPanel from '@/components/admin/QuizzesPanel';
import MaterialsPanel from '@/components/admin/MaterialsPanel';
import StudentsPanel from '@/components/admin/StudentsPanel';
import SubjectsPanel from '@/components/admin/SubjectsPanel';
import AnnouncementsPanel from '@/components/admin/AnnouncementsPanel';
import ActivityPanel from '@/components/admin/ActivityPanel';
import PollsPanel from '@/components/admin/PollsPanel';
import ElectionsPanel from '@/components/admin/ElectionsPanel';
import OfficersPanel from '@/components/admin/OfficersPanel';
import SocialPanel from '@/components/admin/SocialPanel';
import QuickAlertsPanel from '@/components/admin/QuickAlertsPanel';
import TodosPanel from '@/components/admin/TodosPanel';
import SuggestionsPanel from '@/components/admin/SuggestionsPanel';
import BackupPanel from '@/components/admin/BackupPanel';

import PageLoading from '@/components/PageLoading';
const ADMIN_TABS = [
  ['questions', 'Quizzes & Exams'],
  ['subjects', 'Subjects & Resources'],
  ['materials', 'Manage Materials'],
  ['announcements', 'Announcements'],
  ['alerts', 'Quick Alerts'],
  ['todos', 'To-Do'],
  ['suggestions', 'Suggestions'],
  ['students', 'Students'],
  ['activity', 'Activity'],
  ['polls', 'Polls'],
  ['elections', 'Elections & Officers'],
  ['social', 'Social'],
  ['scores', 'Leaderboard'],
  ['backup', 'Backup'],
];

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

      {/* Computers: a row of tabs. Phones: one dropdown, so 14 buttons do not fill three screens. */}
      <div className="tabs admin-tabs-wide">
        {ADMIN_TABS.map(([key, label]) => (
          <button key={key} className={`tab${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      <div className="admin-tabs-select field">
        <label htmlFor="admin-section">Section</label>
        <select id="admin-section" className="select" value={tab} onChange={(e) => setTab(e.target.value)}>
          {ADMIN_TABS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      {tab === 'questions' && <QuizzesPanel />}
      {tab === 'subjects' && <SubjectsPanel />}
      {tab === 'materials' && <MaterialsPanel />}
      {tab === 'announcements' && <AnnouncementsPanel />}
      {tab === 'alerts' && <QuickAlertsPanel />}
      {tab === 'todos' && <TodosPanel />}
      {tab === 'suggestions' && <SuggestionsPanel />}
      {tab === 'backup' && <BackupPanel />}
      {tab === 'students' && <StudentsPanel />}
      {tab === 'activity' && <ActivityPanel />}
      {tab === 'polls' && <PollsPanel />}
      {tab === 'elections' && (<><ElectionsPanel /><OfficersPanel /></>)}
      {tab === 'social' && <SocialPanel />}
      {tab === 'scores' && <ScoresPanel />}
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
        <PageLoading label="Loading leaderboard entries…" compact />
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
