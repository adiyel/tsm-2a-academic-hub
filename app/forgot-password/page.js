'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
      } else {
        setSent(true);
      }
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: '40px auto' }} className="card">
      <h1 style={{ marginBottom: 8, color: 'var(--navy)', fontSize: '1.5rem' }}>Forgot your password?</h1>

      {sent ? (
        <>
          <div className="success" role="status">
            Request sent. If that email is registered, your class admin will give you a temporary password.
          </div>
          <p className="note" style={{ marginBottom: 16 }}>
            When you log in with it, you'll be asked to choose a new password.
          </p>
          <Link href="/login" className="btn btn-primary" style={{ width: '100%' }}>Back to login</Link>
        </>
      ) : (
        <>
          <p className="note" style={{ marginBottom: 16 }}>
            Enter your student email. Your class admin will see the request and send you a temporary password.
          </p>
          {error && <div className="error" role="alert">{error}</div>}
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="forgot-email">Student Email</label>
              <input
                id="forgot-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                placeholder="you@your-school.edu.ph"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy} style={{ width: '100%', marginBottom: 12 }}>
              {busy ? 'Sending…' : 'Request a reset'}
            </button>
          </form>
          <div style={{ textAlign: 'center', fontSize: '.88rem' }}>
            <Link href="/login" className="tap-link">Back to login</Link>
          </div>
        </>
      )}
    </div>
  );
}
