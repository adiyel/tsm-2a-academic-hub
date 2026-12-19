'use client';

import { useCallback, useEffect, useState } from 'react';
import PageLoading from '@/components/PageLoading';
import { timeAgo } from '@/lib/datetime';
import { getCategory } from '@/lib/suggestions';

// Admin → Suggestions: what students sent through the suggestion box.
export default function SuggestionsPanel() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('new');
  const [message, setMessage] = useState({ type: '', text: '' });

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/suggestions', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setError(json.error || 'Could not load the suggestion box.');
      setError('');
      setItems(json.suggestions);
    } catch {
      setError('Network error while loading the suggestion box.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setStatus(item, status) {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/admin/suggestions/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('failed');
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not save that. Please try again.' });
    }
  }

  async function remove(item) {
    if (!confirm('Delete this message for good?')) return;
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/admin/suggestions/${item.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not delete that message.' });
    }
  }

  if (!items) {
    return error
      ? <section className="card"><div className="error" role="alert">{error}</div></section>
      : <PageLoading label="Opening the suggestion box…" compact />;
  }

  const counts = { new: items.filter((i) => i.status === 'new').length, done: items.filter((i) => i.status === 'done').length };
  const shown = filter === 'all' ? items : items.filter((i) => i.status === filter);

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Suggestion box</h2>
      <p className="note" style={{ marginBottom: 12 }}>
        Messages from students (Footer → Suggestion box). Messages sent without a name show as “Anonymous”, and there is no way to find out who wrote them.
        Students can send up to 5 a day.
      </p>

      {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

      <div className="chip-row" role="group" aria-label="Show messages" style={{ marginBottom: 12 }}>
        {[['new', `New (${counts.new})`], ['done', `Done (${counts.done})`], ['all', `All (${items.length})`]].map(([key, label]) => (
          <button key={key} type="button" className={`chip${filter === key ? ' active' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="note">{filter === 'new' ? 'No new messages. 🎉' : 'Nothing here.'}</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {shown.map((item) => {
            const cat = getCategory(item.category);
            return (
              <div className="review-item" key={item.id} style={item.status === 'done' ? { opacity: 0.7 } : undefined}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--navy)' }}>{cat ? `${cat.icon} ${cat.label}` : item.category}</strong>
                  <span className="note">{item.sender || 'Anonymous'} · {timeAgo(item.createdAt)}</span>
                </div>
                <div className="ra" style={{ marginTop: 6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.message}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  {item.status === 'new'
                    ? <button className="btn btn-primary btn-sm" onClick={() => setStatus(item, 'done')}>Mark done</button>
                    : <button className="btn btn-ghost btn-sm" onClick={() => setStatus(item, 'new')}>Reopen</button>}
                  <button className="btn btn-danger btn-sm" onClick={() => remove(item)}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
