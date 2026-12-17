'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { dueInfo, sortTodos } from '@/lib/todos';

// The "To-Do" card on the home page. The admin writes the list; each student ticks items off for themselves.
export default function TodoList() {
  const [state, setState] = useState({ loading: true, error: '', loggedIn: false, todos: [] });
  const [showDone, setShowDone] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/todos', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setState((s) => ({ ...s, loading: false, error: 'The to-do list could not be loaded right now.' }));
      setState({ loading: false, error: '', loggedIn: Boolean(data.loggedIn), todos: data.todos || [] });
    } catch {
      setState((s) => ({ ...s, loading: false, error: 'The to-do list could not be loaded right now.' }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggle(item) {
    if (!state.loggedIn) return;
    const next = !item.done;
    setNotice('');
    // Show the change straight away, then undo it if the server says no.
    setState((s) => ({ ...s, todos: s.todos.map((t) => (t.id === item.id ? { ...t, done: next } : t)) }));
    try {
      const res = await fetch(`/api/todos/${item.id}/check`, { method: next ? 'PUT' : 'DELETE' });
      if (!res.ok) throw new Error('failed');
    } catch {
      setNotice('Could not save that tick. Please try again.');
      setState((s) => ({ ...s, todos: s.todos.map((t) => (t.id === item.id ? { ...t, done: !next } : t)) }));
    }
  }

  const sorted = useMemo(() => sortTodos(state.todos), [state.todos]);
  const open = sorted.filter((t) => !t.done);
  const done = sorted.filter((t) => t.done);
  const now = new Date();
  const percent = state.todos.length ? Math.round((done.length / state.todos.length) * 100) : 0;

  const item = (t) => {
    const due = dueInfo(t.dueAt, now);
    return (
      <li key={t.id} className={`todo-item${t.done ? ' done' : ''}`}>
        <button
          type="button"
          className="todo-box"
          role="checkbox"
          aria-checked={t.done}
          aria-label={`${t.title}${state.loggedIn ? '' : ' (log in to tick this off)'}`}
          disabled={!state.loggedIn}
          onClick={() => toggle(t)}
        >
          <span aria-hidden="true">{t.done ? '✓' : ''}</span>
        </button>
        <div className="todo-text">
          <div className="todo-title">{t.title}</div>
          {t.details && <div className="todo-details">{t.details}</div>}
          <div className="todo-meta">
            {t.subjectName && (
              <span className="todo-subject">
                <i style={{ background: t.subjectColor || 'var(--blue)' }} aria-hidden="true" />
                {t.subjectCode || t.subjectName}
              </span>
            )}
            {!t.done && due.label && <span className={`todo-due ${due.tone}`}>{due.label}</span>}
          </div>
        </div>
      </li>
    );
  };

  return (
    <section className="card todo-card" aria-labelledby="todo-heading">
      <div className="todo-head">
        <h2 id="todo-heading" style={{ margin: 0, color: 'var(--navy)', fontSize: '1.1rem' }}>✅ To-Do</h2>
        {state.loggedIn && state.todos.length > 0 && <span className="note">{done.length} of {state.todos.length} done</span>}
      </div>

      {state.loggedIn && state.todos.length > 0 && (
        <div className="todo-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Your progress">
          <div style={{ width: `${percent}%` }} />
        </div>
      )}

      {state.loading && <p className="note">Loading…</p>}
      {state.error && <p className="note">{state.error}</p>}
      {notice && <div className="error" role="alert" style={{ marginTop: 10 }}>{notice}</div>}

      {!state.loading && !state.error && state.todos.length === 0 && (
        <p className="note" style={{ marginTop: 10 }}>Nothing to do right now. New tasks from your class admins show up here.</p>
      )}

      {open.length > 0 && <ul className="todo-list">{open.map(item)}</ul>}

      {!state.loading && !state.error && state.todos.length > 0 && open.length === 0 && (
        <p className="todo-clear">You are all caught up. 🎉</p>
      )}

      {done.length > 0 && (
        <>
          <button type="button" className="link-btn todo-toggle" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
            {showDone ? 'Hide' : 'Show'} completed ({done.length})
          </button>
          {showDone && <ul className="todo-list">{done.map(item)}</ul>}
        </>
      )}

      {!state.loading && !state.loggedIn && state.todos.length > 0 && (
        <p className="note" style={{ marginTop: 12 }}>
          <Link href="/login">Log in</Link> to tick items off. Your ticks are private to you.
        </p>
      )}
    </section>
  );
}
