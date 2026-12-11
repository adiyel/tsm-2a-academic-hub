'use client';

import { useState } from 'react';
import ImageUpload from '@/components/ImageUpload';
import { toManilaInputValue } from '@/lib/datetime';

let counter = 0;
const key = () => `k${++counter}`;
const blankCandidate = () => ({ key: key(), fullName: '', platform: '', photoId: null });
const blankPosition = (title = '') => ({ key: key(), title, candidates: [blankCandidate()] });
const STANDARD = ['President', 'Vice President', 'Secretary', 'Treasurer', 'Auditor', 'Public Information Officer'];

const pushNote = (push) =>
  !push ? '' : push.enabled
    ? ` Notified ${push.sent} device${push.sent === 1 ? '' : 's'}.`
    : ' Push notifications are not set up yet, so nobody was notified.';

export default function ElectionEditor({ electionId, initial, onSaved, onCancel }) {
  const [title, setTitle] = useState(initial?.election?.title || '');
  const [termLabel, setTermLabel] = useState(initial?.election?.termLabel || '');
  const [startsAt, setStartsAt] = useState(toManilaInputValue(initial?.election?.startsAt));
  const [endsAt, setEndsAt] = useState(toManilaInputValue(initial?.election?.endsAt));
  const [positions, setPositions] = useState(() =>
    initial?.positions?.length
      ? initial.positions.map((p) => ({
          key: key(), title: p.title,
          candidates: p.candidates.map((c) => ({ key: key(), fullName: c.fullName, platform: c.platform || '', photoId: c.photoId })),
        }))
      : [blankPosition('President')]
  );
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isEditing = Boolean(electionId);
  const wasPublished = Boolean(initial?.election?.published);

  const setPosition = (pi, patch) => setPositions((l) => l.map((p, i) => (i === pi ? { ...p, ...patch } : p)));
  const setCandidate = (pi, ci, patch) =>
    setPositions((l) => l.map((p, i) => (i === pi ? { ...p, candidates: p.candidates.map((c, j) => (j === ci ? { ...c, ...patch } : c)) } : p)));

  function addStandard() {
    setPositions((l) => {
      const have = new Set(l.map((p) => p.title.trim().toLowerCase()));
      const missing = STANDARD.filter((t) => !have.has(t.toLowerCase())).map((t) => blankPosition(t));
      const onlyBlank = l.length === 1 && !l[0].title.trim() && !l[0].candidates.some((c) => c.fullName.trim());
      return onlyBlank ? missing : [...l, ...missing];
    });
  }

  async function save(publish) {
    setBusy(true);
    setError('');
    try {
      const payload = {
        title, termLabel, startsAt, endsAt, publish, notify,
        positions: positions.map((p) => ({
          title: p.title,
          candidates: p.candidates.map((c) => ({ fullName: c.fullName, platform: c.platform, photoId: c.photoId })),
        })),
      };
      const res = await fetch(isEditing ? `/api/admin/elections/${electionId}` : '/api/admin/elections', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      let data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'Could not save the election.');

      let text = isEditing ? 'Election updated.' : publish ? 'Election published.' : 'Election saved as a draft.';
      if (!isEditing && publish) text += notify ? pushNote(data.push) : '';
      if (isEditing && publish && !wasPublished) {
        const pub = await fetch(`/api/admin/elections/${electionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ published: true, notify }),
        });
        data = await pub.json().catch(() => ({}));
        if (!pub.ok) return setError(data.error || 'Saved, but could not publish.');
        text = `Election published.${notify ? pushNote(data.push) : ''}`;
      }
      onSaved(text);
    } catch {
      setError('Network error. Your changes are still here, so try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>{isEditing ? 'Edit election' : 'New election'}</h2>
        <div className="field">
          <label htmlFor="el-title">Title</label>
          <input id="el-title" className="input" value={title} maxLength={120} placeholder="e.g. Class Officer Election"
                 onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="el-term">Semester</label>
          <input id="el-term" className="input" value={termLabel} maxLength={80} placeholder="e.g. 2nd Semester AY 2026–2027"
                 onChange={(e) => setTermLabel(e.target.value)} />
        </div>
        <div className="row2">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="el-start">Voting starts (Philippine time)</label>
            <input id="el-start" type="datetime-local" className="input" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="el-end">Voting ends (Philippine time)</label>
            <input id="el-end" type="datetime-local" className="input" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
        </div>
      </section>

      {positions.map((p, pi) => (
        <section className="card" key={p.key}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 12, flexWrap: 'wrap' }}>
            <div className="field" style={{ flex: '1 1 200px', marginBottom: 0 }}>
              <label htmlFor={`pos-${p.key}`}>Position {pi + 1}</label>
              <input id={`pos-${p.key}`} className="input" value={p.title} maxLength={60} placeholder="e.g. President"
                     onChange={(e) => setPosition(pi, { title: e.target.value })} />
            </div>
            <button type="button" className="btn btn-danger btn-sm" disabled={positions.length === 1}
                    onClick={() => setPositions((l) => l.filter((_, i) => i !== pi))}>Remove position</button>
          </div>

          {p.candidates.map((c, ci) => (
            <div key={c.key} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12, marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '.9rem' }}>Candidate {ci + 1}</strong>
                <button type="button" className="btn btn-ghost btn-sm" disabled={p.candidates.length === 1}
                        onClick={() => setPosition(pi, { candidates: p.candidates.filter((_, j) => j !== ci) })}>Remove</button>
              </div>
              <div className="field">
                <ImageUpload value={c.photoId} name={c.fullName} size={64} onChange={(id) => setCandidate(pi, ci, { photoId: id })} />
              </div>
              <div className="field">
                <label htmlFor={`cn-${c.key}`}>Full name</label>
                <input id={`cn-${c.key}`} className="input" value={c.fullName} maxLength={80}
                       onChange={(e) => setCandidate(pi, ci, { fullName: e.target.value })} />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor={`cp-${c.key}`}>Platform (optional)</label>
                <textarea id={`cp-${c.key}`} className="textarea" style={{ minHeight: 60 }} value={c.platform} maxLength={500}
                          onChange={(e) => setCandidate(pi, ci, { platform: e.target.value })} />
              </div>
            </div>
          ))}
          {p.candidates.length < 15 && (
            <button type="button" className="btn btn-ghost btn-sm"
                    onClick={() => setPosition(pi, { candidates: [...p.candidates, blankCandidate()] })}>+ Add candidate</button>
          )}
        </section>
      ))}

      <section className="card">
        {error && <div className="error" role="alert">{error}</div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <button type="button" className="btn btn-ghost" onClick={() => setPositions((l) => [...l, blankPosition()])} disabled={positions.length >= 15}>+ Add position</button>
          <button type="button" className="btn btn-ghost" onClick={addStandard}>Add standard positions</button>
        </div>
        {!wasPublished && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, fontSize: '.88rem' }}>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            Send a push notification when it is published
          </label>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {wasPublished ? (
            <button className="btn btn-primary" onClick={() => save(false)} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          ) : (
            <>
              <button className="btn btn-primary" onClick={() => save(true)} disabled={busy}>{busy ? 'Saving…' : 'Publish'}</button>
              <button className="btn btn-ghost" onClick={() => save(false)} disabled={busy}>Save as draft</button>
            </>
          )}
          <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
        </div>
        <p className="note" style={{ marginTop: 10 }}>Students only see an election once it is published. Candidates can be edited until voting starts.</p>
      </section>
    </>
  );
}
