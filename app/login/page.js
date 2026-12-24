'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // 429 comes with a message like "Too many attempts. Try again in 12 minutes."
        setError(data.error || 'Invalid email or password.');
        setBusy(false);
        return;
      }

      // Students on a temporary or default password must choose their own first.
      router.push(data.mustChangePassword ? '/change-password' : data.welcomeDone === false ? '/welcome' : '/quiz');
      router.refresh();
    } catch {
      setError('Network error. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: '40px auto' }} className="card">
      <h1 style={{ marginBottom: 20, color: 'var(--navy)', fontSize: '1.5rem' }}>Student Login</h1>
      {error && <div className="error" role="alert">{error}</div>}

      <form onSubmit={handleLogin}>
        <div className="field">
          <label htmlFor="login-email">Student Email</label>
          <input
            id="login-email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username"
            placeholder="you@your-school.edu.ph"
          />
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="password-row">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <button type="button" className="password-toggle" aria-pressed={showPassword} onClick={() => setShowPassword((v) => !v)}>
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ width: '100%', marginBottom: 12 }}>
          {busy ? 'Logging in…' : 'Log In'}
        </button>
        <div style={{ textAlign: 'center', marginBottom: 16, fontSize: '.88rem' }}>
          <Link href="/forgot-password" className="tap-link">Forgot your password?</Link>
        </div>
      </form>

      <div style={{ textAlign: 'center', fontSize: '.85rem', color: 'var(--muted)' }}>
        Don't have an account yet? <br />
        <a
          href="https://forms.gle/zTnVMzy31J4A642k9"
          target="_blank"
          rel="noopener noreferrer"
          className="tap-link"
          style={{ color: 'var(--blue)', fontWeight: 'bold', textDecoration: 'underline' }}
        >
          Fill out the registration form here.
        </a>
        <div style={{ marginTop: 10 }}>
          Need help? <Link href="/help" className="tap-link">Read the Help page</Link>
        </div>
      </div>
    </div>
  );
}
