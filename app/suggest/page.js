'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PageLoading from '@/components/PageLoading';
import { SUGGESTION_CATEGORIES, SUGGESTION_MIN, SUGGESTION_MAX } from '@/lib/suggestions';

// Students send an idea, a problem or a question to the class admin. Only the admin can read it.
export default function SuggestPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [category, setCategory] = useState('idea');
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((me) => {
        if (!alive) return;
        if (!me.loggedIn) return router.replace('/login');
        setReady(true);
      })
      .catch(() => alive && router.replace('/login'));
    return () => { alive = false; };
  }, [router]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (message.trim().length < SUGGESTION_MIN) return setError(`Write a little more (at least ${SUGGESTION_MIN} characters).`);
    setBusy(true);
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message, anonymous }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return router.replace('/login');
      if (!res.ok) return setError(data.error || 'Could not send your message.');
      setSent(true);
      setMessage('');
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <PageLoading label="Opening the suggestion box…" />;

  return (
    <div style={{ maxWidth: 560, margin: '24px auto', width: '100%' }}>
      <section className="card">
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)', fontSize: '1.3rem' }}>💡 Suggestion box</h1>
        <p className="note" style={{ marginBottom: 16 }}>
          Have an idea for the site or the class, a problem to report, or a question? Send it here. Only the class admin can read it.
          Please do not include passwords or other private details.
        </p>

        {sent ? (
          <div className="success" role="status">
            Thank you! Your message was sent to the class admin.
            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSent(false)}>Send another</button>
              <Link href="/" className="btn btn-ghost btn-sm">Back to the hub</Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
            {error && <div className="error" role="alert">{error}</div>}

            <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
              <legend style={{ fontWeight: 700, color: 'var(--navy)', marginBottom: 6 }}>What is it about?</legend>
              <div className="chip-row">
                {SUGGESTION_CATEGORIES.map((c) => (
                  <button key={c.key} type="button" className={`chip${category === c.key ? ' active' : ''}`}
                          aria-pressed={category === c.key} onClick={() => setCategory(c.key)}>
                    {c.icon} {c.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="field">
              <label htmlFor="sg-message">Your message</label>
              <textarea id="sg-message" className="textarea" style={{ minHeight: 140 }} value={message} maxLength={SUGGESTION_MAX} required
                        placeholder="Tell us what you have in mind…" onChange={(e) => setMessage(e.target.value)} />
              <p className="note" style={{ margin: 0, textAlign: 'right' }}>{message.length} / {SUGGESTION_MAX}</p>
            </div>

            <label className="check-row">
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
              <span>
                Send without my name. Your name is not saved with the message, so the admin cannot see who wrote it
                (and cannot reply to you).
              </span>
            </label>

            <button className="btn btn-primary" type="submit" disabled={busy} style={{ marginTop: 8 }}>
              {busy ? 'Sending…' : 'Send message'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
