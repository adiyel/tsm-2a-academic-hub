'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const MIN_LENGTH = 8;

export default function ChangePasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [forced, setForced] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((me) => {
        if (!alive) return;
        if (!me.loggedIn) {
          router.replace('/login');
          return;
        }
        setForced(Boolean(me.mustChangePassword));
        setReady(true);
      })
      .catch(() => alive && router.replace('/login'));
    return () => { alive = false; };
  }, [router]);

  async function submit(e) {
    e.preventDefault();
    setError('');

    if (next.length < MIN_LENGTH) return setError(`New password must be at least ${MIN_LENGTH} characters.`);
    if (next !== confirm) return setError('The new passwords do not match.');
    if (next === current) return setError('Choose a password that is different from the current one.');

    setBusy(true);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not change your password.');
        setBusy(false);
        return;
      }
      // New students go through the short setup guide next.
      router.replace(data.welcomeDone === false ? '/welcome' : '/quiz');
      router.refresh();
    } catch {
      setError('Network error. Check your connection and try again.');
      setBusy(false);
    }
  }

  if (!ready) {
    return <section className="card" style={{ maxWidth: 420, margin: '40px auto' }}><p className="note">Loading…</p></section>;
  }

  return (
    <div style={{ maxWidth: 420, margin: '40px auto' }} className="card">
      <h2 style={{ marginBottom: 8, color: 'var(--navy)' }}>Choose a new password</h2>
      <p className="note" style={{ marginBottom: 16 }}>
        {forced
          ? "You're using a temporary password. Pick one that only you know before you continue."
          : 'Enter your current password, then choose a new one.'}
      </p>
      {error && <div className="error" role="alert">{error}</div>}

      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="cp-current">{forced ? 'Temporary password' : 'Current password'}</label>
          <input id="cp-current" type="password" className="input" value={current}
                 onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
        </div>
        <div className="field">
          <label htmlFor="cp-new">New password (at least {MIN_LENGTH} characters)</label>
          <input id="cp-new" type="password" className="input" value={next}
                 onChange={(e) => setNext(e.target.value)} required minLength={MIN_LENGTH} autoComplete="new-password" />
        </div>
        <div className="field">
          <label htmlFor="cp-confirm">Confirm new password</label>
          <input id="cp-confirm" type="password" className="input" value={confirm}
                 onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </div>
  );
}
