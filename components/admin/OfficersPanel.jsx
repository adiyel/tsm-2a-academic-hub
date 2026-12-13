'use client';

import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import ImageUpload from '@/components/ImageUpload';

import PageLoading from '@/components/PageLoading';
const EMPTY = { fullName: '', positionTitle: '', termLabel: 'Current term', sortOrder: 0, photoId: null, isCurrent: true };

export default function OfficersPanel() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/officers', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not load officers.' });
        setData({ current: [], past: [] });
        return;
      }
      setData(body);
    } catch {
      setData({ current: [], past: [] });
      setMessage({ type: 'error', text: 'Network error while loading officers.' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    const nextOrder = data?.current?.length ? Math.max(...data.current.map((o) => o.sortOrder)) + 1 : 0;
    const term = data?.current?.[0]?.termLabel || 'Current term';
    setEditId(null);
    setForm({ ...EMPTY, sortOrder: nextOrder, termLabel: term });
    setError('');
    setMessage({ type: '', text: '' });
  };
  const openEdit = (o) => {
    setEditId(o.id);
    setForm({ fullName: o.fullName, positionTitle: o.positionTitle, termLabel: o.termLabel, sortOrder: o.sortOrder, photoId: o.photoId, isCurrent: o.isCurrent });
    setError('');
    setMessage({ type: '', text: '' });
  };

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(editId ? `/api/admin/officers/${editId}` : '/api/admin/officers', {
        method: editId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setError(body.error || 'Could not save the officer.');
      setForm(null);
      setMessage({ type: 'success', text: editId ? 'Officer updated.' : 'Officer added.' });
      load();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(o) {
    if (!confirm(`Remove ${o.fullName} (${o.positionTitle}) from the list?`)) return;
    try {
      const res = await fetch(`/api/admin/officers/${o.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      setMessage({ type: 'success', text: 'Officer removed.' });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not remove the officer.' });
    }
  }

  if (form) {
    return (
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>{editId ? 'Edit officer' : 'Add officer'}</h2>
        {error && <div className="error" role="alert">{error}</div>}
        <form onSubmit={save}>
          <div className="field">
            <label>Photo</label>
            <ImageUpload value={form.photoId} name={form.fullName} size={88} onChange={(id) => setForm({ ...form, photoId: id })} />
          </div>
          <div className="row2">
            <div className="field">
              <label htmlFor="off-name">Full name</label>
              <input id="off-name" className="input" value={form.fullName} maxLength={80} required
                     onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="off-pos">Position</label>
              <input id="off-pos" className="input" value={form.positionTitle} maxLength={60} required placeholder="e.g. President"
                     onChange={(e) => setForm({ ...form, positionTitle: e.target.value })} />
            </div>
          </div>
          <div className="row2">
            <div className="field">
              <label htmlFor="off-term">Term</label>
              <input id="off-term" className="input" value={form.termLabel} maxLength={80}
                     onChange={(e) => setForm({ ...form, termLabel: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="off-order">Order on the page (0 is first)</label>
              <input id="off-order" type="number" min="0" max="999" className="input" value={form.sortOrder}
                     onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </div>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, fontSize: '.88rem' }}>
            <input type="checkbox" checked={form.isCurrent} onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })} />
            Show as a current officer
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save officer'}</button>
            <button className="btn btn-ghost" type="button" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>Current Class Officers</h2>
        <button className="btn btn-primary" onClick={openNew}>+ Add officer</button>
      </div>
      <p className="note" style={{ marginBottom: 14 }}>
        Confirming an election result updates this list automatically. You can also add appointed officers and fix photos here.
      </p>
      {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

      {data === null ? <PageLoading label="Loading current officers…" compact /> : data.current.length === 0 ? (
        <p className="note">No officers yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.current.map((o) => (
            <div className="review-item" key={o.id} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
                <Avatar photoId={o.photoId} name={o.fullName} size={52} />
                <div>
                  <div className="rq" style={{ marginBottom: 2 }}>{o.fullName}</div>
                  <div className="note">{o.positionTitle} · {o.termLabel}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => openEdit(o)}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(o)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {data?.past?.length > 0 && (
        <details style={{ marginTop: 16 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--navy)' }}>Past terms ({data.past.length})</summary>
          {data.past.map((g) => (
            <div key={g.termLabel} style={{ marginTop: 10 }}>
              <div className="note" style={{ fontWeight: 700 }}>{g.termLabel}</div>
              {g.officers.map((o) => (
                <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', padding: '6px 0' }}>
                  <span>{o.positionTitle}: {o.fullName}</span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(o)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(o)}>Remove</button>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
