'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime, timeAgo } from '@/lib/datetime';

import PageLoading from '@/components/PageLoading';
const FILTERS = [
  ['all', 'Everyone'],
  ['online', 'Online now'],
  ['inactive', 'Not seen in 7 days'],
  ['none', 'No activity yet'],
];

const STATUS_LABEL = { online: 'Online now', recent: 'Active this week', idle: 'Inactive', none: 'No activity yet' };

export default function ActivityPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/activity', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || 'Could not load activity.');
        setData((d) => d || { summary: null, students: [] });
        return;
      }
      setError('');
      setData(body);
      setUpdatedAt(new Date());
    } catch {
      setError('Network error while loading activity.');
      setData((d) => d || { summary: null, students: [] });
    }
  }, []);

  // Refresh every 30 seconds while this tab is open and visible.
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 30000);
    return () => clearInterval(timer);
  }, [load]);

  const rows = useMemo(() => {
    if (!data) return null;
    const q = search.trim().toLowerCase();
    return data.students.filter((s) => {
      if (filter === 'online' && s.status !== 'online') return false;
      if (filter === 'inactive' && s.status !== 'idle') return false;
      if (filter === 'none' && s.status !== 'none') return false;
      if (!q) return true;
      return s.email.toLowerCase().includes(q) || (s.displayName || '').toLowerCase().includes(q);
    });
  }, [data, filter, search]);

  const summary = data?.summary;

  return (
    <section className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>Activity</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {updatedAt && <span className="note">Updated {timeAgo(updatedAt)}</span>}
          <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
        </div>
      </div>

      {error && <div className="error" role="alert">{error}</div>}

      {summary && (
        <div className="activity-grid">
          <div className="activity-stat"><strong>{summary.onlineNow}</strong><span>Online now</span></div>
          <div className="activity-stat"><strong>{summary.activeToday}</strong><span>Active today</span></div>
          <div className="activity-stat"><strong>{summary.activeWeek}</strong><span>Active this week</span></div>
          <div className="activity-stat"><strong>{summary.noActivity}</strong><span>No activity yet</span></div>
        </div>
      )}

      <p className="note" style={{ marginBottom: 14 }}>
        “Online now” means active in the last 5 minutes. Activity is recorded from the moment this update was deployed, so
        students who haven't opened the site since then show “No activity yet”. The site only records when a student was last
        active, not which pages they open or what they answer.
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {FILTERS.map(([key, label]) => (
          <button key={key} className={`btn btn-sm ${filter === key ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="act-search" className="note">Search</label>
        <input id="act-search" className="input" value={search} onChange={(e) => setSearch(e.target.value)}
               placeholder="Search by email or name" />
      </div>

      {rows === null ? (
        <PageLoading label="Loading student activity…" compact />
      ) : rows.length === 0 ? (
        <p className="note">No students match.</p>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {rows.map((s) => (
            <div className="review-item" key={s.id}
                 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                <span className={`status-dot ${s.status}`} title={STATUS_LABEL[s.status]} />
                <div style={{ minWidth: 0 }}>
                  <div className="rq" style={{ marginBottom: 2, wordBreak: 'break-all' }}>
                    {s.displayName ? <>{s.displayName} <span className="note">· {s.email}</span></> : s.email}
                  </div>
                  <div className="note">
                    {s.status === 'online'
                      ? 'Online now'
                      : s.lastActiveAt
                        ? `Last active ${timeAgo(s.lastActiveAt)}`
                        : 'No activity yet'}
                  </div>
                </div>
              </div>
              <div className="note" style={{ textAlign: 'right' }} title="Last login">
                {s.lastLoginAt ? `Last login ${formatDateTime(s.lastLoginAt)}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
