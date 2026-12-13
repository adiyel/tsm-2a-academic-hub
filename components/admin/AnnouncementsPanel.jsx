'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatPostedAt } from '@/lib/datetime';
import AnnouncementBody from '@/components/AnnouncementBody';

import PageLoading from '@/components/PageLoading';
const EMPTY = { title: '', body: '', pinned: false, notify: true, important: false };

export default function AnnouncementsPanel() {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [posting, setPosting] = useState(false);

  // Editing one announcement at a time.
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState({ title: '', body: '', pinned: false });
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/announcements', { cache: 'no-store' });
      const data = await res.json();
      setItems(data.announcements || []);
    } catch {
      setItems([]);
      setMessage({ type: 'error', text: 'Could not load announcements. Please refresh.' });
    }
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
      setForm({ ...EMPTY, notify: form.notify });
      setMessage({ type: 'success', text });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setPosting(false);
    }
  }

  function startEdit(a) {
    setEditId(a.id);
    setDraft({ title: a.title, body: a.body, pinned: Boolean(a.pinned) });
    setEditError('');
    setMessage({ type: '', text: '' });
  }

  async function save(id, values, successText) {
    setSaving(true);
    setEditError('');
    try {
      const res = await fetch(`/api/announcements/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (editId === id) setEditError(data.error || 'Could not save the changes.');
        else setMessage({ type: 'error', text: data.error || 'Could not save the changes.' });
        return false;
      }
      setEditId(null);
      setMessage({ type: 'success', text: successText });
      await load();
      return true;
    } catch {
      const text = 'Network error. Please try again.';
      if (editId === id) setEditError(text);
      else setMessage({ type: 'error', text });
      return false;
    } finally {
      setSaving(false);
    }
  }

  const togglePin = (a) =>
    save(a.id, { title: a.title, body: a.body, pinned: !a.pinned }, a.pinned ? 'Announcement unpinned.' : 'Announcement pinned to the top.');

  async function remove(id) {
    if (!confirm('Delete this announcement?')) return;
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/announcements/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      setMessage({ type: 'success', text: 'Announcement deleted.' });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not delete that announcement.' });
    }
  }

  return (
    <>
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>Post an Announcement</h2>
        {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

        <form onSubmit={add}>
          <div className="field">
            <label htmlFor="ann-title">Title</label>
            <input id="ann-title" className="input" value={form.title} maxLength={120}
                   onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <p className="note" style={{ marginTop: 6 }}>
              Write it like a headline, for example “Exam moved to Friday, 9 AM”. It is the first line students see in the notification.
            </p>
          </div>
          <div className="field">
            <label htmlFor="ann-body">Message</label>
            <textarea id="ann-body" className="textarea" style={{ minHeight: 140 }} value={form.body} maxLength={4000}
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
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, fontSize: '.88rem' }}>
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
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>
          Posted announcements{items ? ` (${items.length})` : ''}
        </h2>

        {items === null ? (
          <PageLoading label="Loading announcements…" compact />
        ) : items.length === 0 ? (
          <p className="note">No announcements yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {items.map((a) =>
              editId === a.id ? (
                <div className="review-item" key={a.id}>
                  {editError && <div className="error" role="alert">{editError}</div>}
                  <div className="field">
                    <label htmlFor={`edit-title-${a.id}`}>Title</label>
                    <input id={`edit-title-${a.id}`} className="input" value={draft.title} maxLength={120}
                           onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-body-${a.id}`}>Message</label>
                    <textarea id={`edit-body-${a.id}`} className="textarea" style={{ minHeight: 140 }} value={draft.body} maxLength={4000}
                              onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Preview</label>
                    <div style={{ border: '1px dashed var(--line)', borderRadius: 12, padding: '10px 14px' }}>
                      <AnnouncementBody text={draft.body} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, fontSize: '.88rem' }}>
                    <input type="checkbox" checked={draft.pinned} onChange={(e) => setDraft({ ...draft, pinned: e.target.checked })} />
                    Pin to the top
                  </label>
                  <p className="note" style={{ marginBottom: 12 }}>Saving changes does not send a new notification.</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary btn-sm" disabled={saving}
                            onClick={() => save(a.id, draft, 'Announcement updated.')}>
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={saving} onClick={() => setEditId(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="review-item" key={a.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                    <div className="rq" style={{ margin: 0 }}>{a.pinned ? '📌 ' : ''}{a.title}</div>
                    <span className="note">{formatPostedAt(a.createdAt)}</span>
                  </div>
                  <AnnouncementBody text={a.body} />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => startEdit(a)}>Edit</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => togglePin(a)} disabled={saving}>
                      {a.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(a.id)}>Delete</button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </section>
    </>
  );
}
