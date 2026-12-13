'use client';

import { useCallback, useEffect, useState } from 'react';

import PageLoading from '@/components/PageLoading';
const NEW_FORM = { name: '', code: '', color: '#246b91' };

export default function SubjectsPanel() {
  const [subjects, setSubjects] = useState(null);
  const [form, setForm] = useState(NEW_FORM);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState(NEW_FORM);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/subjects', { cache: 'no-store' });
      const data = await res.json();
      setSubjects(data.subjects || []);
    } catch {
      setSubjects([]);
      setMsg({ type: 'error', text: 'Could not load subjects. Please refresh.' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'error', text: data.error || 'Could not create subject.' });
      } else {
        setForm(NEW_FORM);
        setMsg({ type: 'success', text: 'Subject created.' });
        load();
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(s) {
    setEditId(s.id);
    setDraft({ name: s.name, code: s.code || '', color: s.color || '#246b91' });
    setEditError('');
    setMsg({ type: '', text: '' });
  }

  async function saveEdit(s) {
    setSaving(true);
    setEditError('');
    try {
      const res = await fetch(`/api/subjects/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditError(data.error || 'Could not save the subject.');
        return;
      }
      const n = data.renamedQuizzes || 0;
      setEditId(null);
      setMsg({
        type: 'success',
        text: n > 0
          ? `Subject updated. ${n} quiz${n === 1 ? '' : 'zes'} renamed to match.`
          : 'Subject updated.',
      });
      load();
    } catch {
      setEditError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!confirm('Delete this subject and ALL its materials?')) return;
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch(`/api/subjects/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      setMsg({ type: 'success', text: 'Subject deleted.' });
      load();
    } catch {
      setMsg({ type: 'error', text: 'Could not delete that subject.' });
    }
  }

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>Manage Subjects</h2>
      {msg.text && <div className={msg.type === 'error' ? 'error' : 'success'} role="status">{msg.text}</div>}

      <form onSubmit={add} style={{ marginBottom: 24 }}>
        <div className="row2">
          <div className="field">
            <label htmlFor="sub-name">Subject Name</label>
            <input id="sub-name" className="input" value={form.name} required
                   placeholder="e.g. Social Science 1C"
                   onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="sub-code">Code (optional)</label>
            <input id="sub-code" className="input" value={form.code}
                   placeholder="e.g. SS1C"
                   onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="sub-color">Color</label>
          <input id="sub-color" type="color" className="input" value={form.color}
                 onChange={(e) => setForm({ ...form, color: e.target.value })}
                 style={{ padding: 4, height: 40 }} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Creating...' : 'Add Subject'}
        </button>
      </form>

      <h3 style={{ fontSize: '0.95rem', color: 'var(--navy)', marginBottom: 10 }}>Existing Subjects</h3>
      {subjects === null ? (
        <PageLoading label="Loading subjects…" compact />
      ) : subjects.length === 0 ? (
        <p className="note">No subjects yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {subjects.map((s) =>
            editId === s.id ? (
              <div className="review-item" key={s.id}>
                {editError && <div className="error" role="alert">{editError}</div>}
                <div className="row2">
                  <div className="field">
                    <label htmlFor={`sub-name-${s.id}`}>Subject Name</label>
                    <input id={`sub-name-${s.id}`} className="input" value={draft.name}
                           onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor={`sub-code-${s.id}`}>Code</label>
                    <input id={`sub-code-${s.id}`} className="input" value={draft.code}
                           onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`sub-color-${s.id}`}>Color</label>
                  <input id={`sub-color-${s.id}`} type="color" className="input" value={draft.color}
                         onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                         style={{ padding: 4, height: 40 }} />
                </div>
                {draft.name.trim() !== s.name && (
                  <p className="note" style={{ marginBottom: 12 }}>
                    Quizzes that use “{s.name}” will be renamed to the new name, so students still see this subject's reviewers after a quiz.
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary btn-sm" onClick={() => saveEdit(s)} disabled={saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditId(null)} disabled={saving}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="review-item" key={s.id}
                   style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 4, background: s.color || '#246b91', flex: '0 0 auto' }} />
                  <div>
                    <div className="rq" style={{ marginBottom: 2 }}>{s.name}</div>
                    <div className="note">
                      {s.code ? `${s.code} · ` : ''}{s.materialCount} material{s.materialCount === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => startEdit(s)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(s.id)}>Delete</button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
