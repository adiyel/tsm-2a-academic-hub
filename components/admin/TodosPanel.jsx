'use client';

import { useCallback, useEffect, useState } from 'react';
import PageLoading from '@/components/PageLoading';
import { formatDateTime, toManilaInputValue } from '@/lib/datetime';
import { dueInfo } from '@/lib/todos';

const EMPTY = { title: '', details: '', subjectId: '', dueAt: '', notify: false };

// Admin → To-Do: the tasks that appear in the "To-Do" card on the home page.
// Each student ticks items off for themselves; here you can see how many have.
export default function TodosPanel() {
  const [data, setData] = useState(null); // { todos, totalStudents, subjects }
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [posting, setPosting] = useState(false);

  const [reminder, setReminder] = useState({ busy: false, armed: false, type: '', text: '', sample: null });

  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState(EMPTY);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/todos', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setLoadError(json.error || 'Could not load the to-do list.');
      setLoadError('');
      setData(json);
    } catch {
      setLoadError('Network error while loading the to-do list.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add(e) {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    setPosting(true);
    try {
      const res = await fetch('/api/admin/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, subjectId: form.subjectId || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage({ type: 'error', text: json.error || 'Could not add the item.' });
      let text = 'Added to the to-do list.';
      if (form.notify && json.push) {
        text += json.push.enabled
          ? ` Notified ${json.push.sent} device${json.push.sent === 1 ? '' : 's'}.`
          : ' Push notifications are not set up yet, so nobody was notified.';
      }
      setForm({ ...EMPTY, subjectId: form.subjectId });
      setMessage({ type: 'success', text });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setPosting(false);
    }
  }

  function startEdit(t) {
    setEditId(t.id);
    setDraft({ title: t.title, details: t.details, subjectId: t.subjectId ? String(t.subjectId) : '', dueAt: toManilaInputValue(t.dueAt), notify: false });
    setEditError('');
    setMessage({ type: '', text: '' });
  }

  async function patch(id, values, successText) {
    setSaving(true);
    setEditError('');
    try {
      const res = await fetch(`/api/admin/todos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const text = json.error || 'Could not save the changes.';
        if (editId === id) setEditError(text); else setMessage({ type: 'error', text });
        return;
      }
      setEditId(null);
      setMessage({ type: 'success', text: successText });
      load();
    } catch {
      const text = 'Network error. Please try again.';
      if (editId === id) setEditError(text); else setMessage({ type: 'error', text });
    } finally {
      setSaving(false);
    }
  }

  const saveEdit = (id) =>
    patch(id, { title: draft.title, details: draft.details, subjectId: draft.subjectId || null, dueAt: draft.dueAt || null }, 'Item updated.');

  async function remove(t) {
    if (!confirm(`Delete “${t.title}”? Students' ticks for it are deleted too. Use Archive to just hide it.`)) return;
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/admin/todos/${t.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      setMessage({ type: 'success', text: 'Item deleted.' });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not delete that item.' });
    }
  }

  // Preview counts who would be reminded; send does it now (and skips today's automatic run).
  async function runReminders(mode) {
    if (mode === 'send' && !reminder.armed) return setReminder((r) => ({ ...r, armed: true }));
    setReminder({ busy: true, armed: false, type: '', text: '', sample: null });
    try {
      const res = await fetch('/api/admin/todos/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setReminder({ busy: false, armed: false, type: 'error', text: json.error || 'Could not check the reminders.', sample: null });

      const people = `${json.students} student${json.students === 1 ? '' : 's'} on ${json.devices} device${json.devices === 1 ? '' : 's'}`;
      let text;
      if (json.items === 0) text = 'Nothing is due today or tomorrow, so no reminders would go out.';
      else if (json.students === 0) text = `${json.items} item${json.items === 1 ? ' is' : 's are'} due today or tomorrow, but nobody needs a reminder (everyone has ticked them off, or has notifications off).`;
      else if (mode === 'preview') text = `Would remind ${people} about ${json.items} item${json.items === 1 ? '' : 's'}.`;
      else if (!json.enabled) text = 'Push notifications are not set up yet (the VAPID keys are missing), so nothing was sent.';
      else text = `Sent to ${json.sent} device${json.sent === 1 ? '' : 's'}${json.failed ? `, ${json.failed} failed` : ''}. Today's automatic reminder is skipped so nobody gets two.`;
      setReminder({ busy: false, armed: false, type: 'success', text, sample: json.sample });
    } catch {
      setReminder({ busy: false, armed: false, type: 'error', text: 'Network error. Please try again.', sample: null });
    }
  }

  const subjectSelect = (id, value, onChange) => (
    <div className="field">
      <label htmlFor={id}>Subject (optional)</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">No subject</option>
        {data.subjects.map((s) => (
          <option key={s.id} value={s.id}>{s.code ? `${s.code} · ${s.name}` : s.name}</option>
        ))}
      </select>
    </div>
  );

  if (!data) {
    return loadError
      ? <section className="card"><div className="error" role="alert">{loadError}</div></section>
      : <PageLoading label="Loading the to-do list…" compact />;
  }

  const open = data.todos.filter((t) => !t.archived);
  const archived = data.todos.filter((t) => t.archived);

  const row = (t) =>
    editId === t.id ? (
      <div className="review-item" key={t.id}>
        {editError && <div className="error" role="alert">{editError}</div>}
        <div className="field">
          <label htmlFor={`todo-t-${t.id}`}>What needs to get done</label>
          <input id={`todo-t-${t.id}`} className="input" value={draft.title} maxLength={140}
                 onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={`todo-d-${t.id}`}>Details (optional)</label>
          <textarea id={`todo-d-${t.id}`} className="textarea" style={{ minHeight: 70 }} value={draft.details} maxLength={500}
                    onChange={(e) => setDraft({ ...draft, details: e.target.value })} />
        </div>
        {subjectSelect(`todo-s-${t.id}`, draft.subjectId, (v) => setDraft({ ...draft, subjectId: v }))}
        <div className="field">
          <label htmlFor={`todo-due-${t.id}`}>Due (Philippine time, optional)</label>
          <input id={`todo-due-${t.id}`} type="datetime-local" className="input" value={draft.dueAt}
                 onChange={(e) => setDraft({ ...draft, dueAt: e.target.value })} />
        </div>
        <p className="note" style={{ marginBottom: 12 }}>Saving changes does not send a notification.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" disabled={saving} onClick={() => saveEdit(t.id)}>{saving ? 'Saving…' : 'Save changes'}</button>
          <button className="btn btn-ghost btn-sm" disabled={saving} onClick={() => setEditId(null)}>Cancel</button>
        </div>
      </div>
    ) : (
      <div className="review-item" key={t.id} style={t.archived ? { opacity: 0.75 } : undefined}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div className="rq" style={{ margin: 0 }}>{t.title}</div>
          <span className="note">{t.doneCount} of {data.totalStudents} done</span>
        </div>
        {t.details && <div className="ra" style={{ marginTop: 4 }}>{t.details}</div>}
        <div className="note" style={{ marginTop: 6 }}>
          {[t.subjectName, t.dueAt ? `Due ${formatDateTime(t.dueAt)}` : 'No due date', !t.archived && t.dueAt ? (dueInfo(t.dueAt).tone === 'overdue' ? 'overdue' : '') : '']
            .filter(Boolean).join(' · ')}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => startEdit(t)}>Edit</button>
          <button className="btn btn-ghost btn-sm" disabled={saving}
                  onClick={() => patch(t.id, { archived: !t.archived }, t.archived ? 'Item is back on the list.' : 'Item archived. Students no longer see it.')}>
            {t.archived ? 'Restore' : 'Archive'}
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => remove(t)}>Delete</button>
        </div>
      </div>
    );

  return (
    <>
      <section className="card">
        <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Add to the class to-do list</h2>
        <p className="note" style={{ marginBottom: 14 }}>
          Items show in the “To-Do” card on the home page. Every student ticks items off for themselves; nobody sees anyone else’s ticks.
        </p>
        {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

        <form onSubmit={add}>
          <div className="field">
            <label htmlFor="todo-title">What needs to get done</label>
            <input id="todo-title" className="input" value={form.title} maxLength={140} required
                   placeholder="e.g. Submit the group output"
                   onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="todo-details">Details (optional)</label>
            <textarea id="todo-details" className="textarea" style={{ minHeight: 70 }} value={form.details} maxLength={500}
                      placeholder="e.g. Upload it to the class drive as a PDF"
                      onChange={(e) => setForm({ ...form, details: e.target.value })} />
          </div>
          {subjectSelect('todo-subject', form.subjectId, (v) => setForm({ ...form, subjectId: v }))}
          <div className="field">
            <label htmlFor="todo-due">Due (Philippine time, optional)</label>
            <input id="todo-due" type="datetime-local" className="input" value={form.dueAt}
                   onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
          </div>
          <label className="check-row">
            <input type="checkbox" checked={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.checked })} />
            <span>Send a notification to students who turned on “To-do list”</span>
          </label>
          <button className="btn btn-primary" type="submit" disabled={posting} style={{ marginTop: 6 }}>
            {posting ? 'Adding…' : 'Add item'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Morning reminders</h2>
        <p className="note" style={{ marginBottom: 12 }}>
          Every morning at about 7:00 AM (Philippine time), each student gets one notification listing the items due today or
          tomorrow that they have not ticked off. Nothing is sent to a student who has done them all, or who turned off
          “To-do reminders” in Profile → Notifications.
        </p>
        {reminder.text && (
          <div className={reminder.type === 'error' ? 'error' : 'success'} role="status">
            {reminder.text}
            {reminder.sample && (
              <div style={{ marginTop: 8 }}>
                Example: <strong>{reminder.sample.title}</strong>{reminder.sample.body ? ` · ${reminder.sample.body}` : ''}
              </div>
            )}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost" disabled={reminder.busy} onClick={() => runReminders('preview')}>
            {reminder.busy ? 'Checking…' : 'Preview who would be reminded'}
          </button>
          <button type="button" className="btn btn-primary" disabled={reminder.busy} onClick={() => runReminders('send')}>
            {reminder.armed ? 'Tap again to send now' : 'Send reminders now'}
          </button>
          {reminder.armed && !reminder.busy && (
            <button type="button" className="btn btn-ghost" onClick={() => setReminder((r) => ({ ...r, armed: false }))}>Cancel</button>
          )}
        </div>
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--navy)' }}>On the list ({open.length})</h2>
        {open.length === 0 ? <p className="note">Nothing on the list. Students see “Nothing to do right now”.</p> : <div style={{ display: 'grid', gap: 10 }}>{open.map(row)}</div>}
      </section>

      {archived.length > 0 && (
        <section className="card">
          <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Archived ({archived.length})</h2>
          <p className="note" style={{ marginBottom: 12 }}>Hidden from students. Restore an item to bring it back with everyone’s ticks.</p>
          <div style={{ display: 'grid', gap: 10 }}>{archived.map(row)}</div>
        </section>
      )}
    </>
  );
}
