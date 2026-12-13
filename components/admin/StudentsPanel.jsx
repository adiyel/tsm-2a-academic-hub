'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '@/lib/datetime';

import PageLoading from '@/components/PageLoading';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generatePassword() {
  const bytes = new Uint32Array(8);
  crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export default function StudentsPanel() {
  // ---- create accounts ----
  const [emails, setEmails] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  // ---- student list + resets ----
  const [students, setStudents] = useState(null);
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [reset, setReset] = useState(null); // { email, tempPassword, forced }
  const [resetError, setResetError] = useState('');
  const [copyState, setCopyState] = useState('idle');
  const [nameNotice, setNameNotice] = useState('');

  const loadStudents = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/students', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setListError(data.error || 'Could not load students.');
        setStudents([]);
        return;
      }
      setListError('');
      setStudents(data.students || []);
    } catch {
      setListError('Network error while loading students.');
      setStudents([]);
    }
  }, []);

  useEffect(() => { loadStudents(); }, [loadStudents]);

  async function handleCreate(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });

    const list = emails.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);

    try {
      const res = await fetch('/api/auth/create-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: list, defaultPassword: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'error', text: data.error || 'Failed to create accounts.' });
        return;
      }
      const parts = [`Created ${data.count} account${data.count === 1 ? '' : 's'}.`];
      if (data.skipped) parts.push(`${data.skipped} already existed.`);
      if (data.invalid?.length) parts.push(`Skipped invalid: ${data.invalid.join(', ')}.`);
      setMsg({ type: data.invalid?.length ? 'error' : 'success', text: parts.join(' ') });
      setEmails('');
      loadStudents();
    } catch {
      setMsg({ type: 'error', text: 'Network error.' });
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(student) {
    if (!confirm(`Reset the password for ${student.email}? Their current password will stop working.`)) return;
    setResetError('');
    setReset(null);
    setCopyState('idle');
    try {
      const res = await fetch(`/api/admin/students/${student.id}/reset-password`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(data.error || 'Could not reset the password.');
        return;
      }
      setReset({ email: data.email, tempPassword: data.tempPassword, forced: data.forced });
      loadStudents();
    } catch {
      setResetError('Network error. Please try again.');
    }
  }

  async function resetName(student) {
    if (!confirm(`Replace the display name "${student.displayName || ''}" of ${student.email} with a neutral one?`)) return;
    setResetError('');
    setNameNotice('');
    try {
      const res = await fetch(`/api/admin/students/${student.id}/reset-name`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(data.error || 'Could not reset the name.');
        return;
      }
      setNameNotice(`${student.email} is now shown as "${data.displayName}".`);
      loadStudents();
    } catch {
      setResetError('Network error. Please try again.');
    }
  }

  async function copyTemp() {
    try {
      await navigator.clipboard.writeText(reset.tempPassword);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }

  const filtered = useMemo(() => {
    if (!students) return null;
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.email.toLowerCase().includes(q) || (s.displayName || '').toLowerCase().includes(q));
  }, [students, search]);

  const pendingRequests = students ? students.filter((s) => s.resetRequestedAt).length : 0;

  return (
    <>
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>Create Student Accounts</h2>
        {msg.text && <div className={msg.type === 'error' ? 'error' : 'success'} role="status">{msg.text}</div>}

        <form onSubmit={handleCreate}>
          <div className="field">
            <label htmlFor="stu-emails">Student Emails (paste from Google Sheet)</label>
            <textarea
              id="stu-emails"
              className="textarea"
              style={{ minHeight: 150, fontFamily: 'monospace', fontSize: '.85rem' }}
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder={'juan@school.edu.ph\nmaria@school.edu.ph'}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="stu-password">Starting password (min. 8 characters)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input id="stu-password" className="input" value={password} minLength={8}
                     onChange={(e) => setPassword(e.target.value)} required autoComplete="off" />
              <button type="button" className="btn btn-ghost" onClick={() => setPassword(generatePassword())}>
                Generate
              </button>
            </div>
            <p className="note" style={{ marginTop: 6 }}>
              Students are asked to choose their own password the first time they log in.
            </p>
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create Accounts'}
          </button>
        </form>
      </section>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>
            Students{students ? ` (${students.length})` : ''}
          </h2>
          {pendingRequests > 0 && (
            <span className="tag off">{pendingRequests} reset request{pendingRequests === 1 ? '' : 's'}</span>
          )}
        </div>

        {resetError && <div className="error" role="alert">{resetError}</div>}
        {nameNotice && <div className="success" role="status">{nameNotice}</div>}

        {reset && (
          <div className="success" role="status" style={{ marginBottom: 14 }}>
            <div>Temporary password for <strong>{reset.email}</strong>:</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0', flexWrap: 'wrap' }}>
              <code style={{ fontSize: '1.15rem', letterSpacing: 1, fontWeight: 700 }}>{reset.tempPassword}</code>
              <button type="button" className="btn btn-ghost btn-sm" onClick={copyTemp}>
                {copyState === 'copied' ? 'Copied ✓' : copyState === 'failed' ? 'Copy failed' : 'Copy'}
              </button>
            </div>
            <div className="note">
              Send it to the student privately. This is the only time it is shown.
              {reset.forced
                ? ' They will be asked to choose a new password when they log in.'
                : ' Run the database migration so students are also forced to change it at login.'}
            </div>
          </div>
        )}

        {listError && <div className="error" role="alert">{listError}</div>}

        {students !== null && students.length > 0 && (
          <div className="field">
            <label htmlFor="stu-search" className="note">Search</label>
            <input id="stu-search" className="input" value={search} onChange={(e) => setSearch(e.target.value)}
                   placeholder="Search by email or name" />
          </div>
        )}

        {filtered === null ? (
          <PageLoading label="Loading students…" compact />
        ) : filtered.length === 0 ? (
          <p className="note">{students && students.length ? 'No students match that search.' : 'No students yet.'}</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {filtered.map((s) => (
              <div className="review-item" key={s.id}
                   style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div className="rq" style={{ marginBottom: 4, wordBreak: 'break-all' }}>{s.email}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {s.displayName && <span className="note">Name: <strong>{s.displayName}</strong></span>}
                    {s.resetRequestedAt && (
                      <span className="tag off" title={formatDateTime(s.resetRequestedAt)}>Reset requested</span>
                    )}
                    {s.mustChangePassword && <span className="tag on">Temporary password</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {s.displayName && (
                    <button className="btn btn-ghost btn-sm" onClick={() => resetName(s)}>Reset name</button>
                  )}
                  <button className={`btn btn-sm ${s.resetRequestedAt ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => resetPassword(s)}>
                    Reset password
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
