'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PushToggle from '@/components/PushToggle';

const isIOS = () => {
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
};
const isAndroid = () => /android/i.test(window.navigator.userAgent);
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

function Step({ number, done, title, children }) {
  return (
    <section className="card" style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
        <div
          aria-hidden="true"
          style={{
            width: 32, height: 32, borderRadius: '50%', flex: '0 0 auto', display: 'grid', placeItems: 'center',
            fontWeight: 800, color: done ? '#fff' : 'var(--navy)',
            background: done ? 'var(--green)' : 'var(--sky)',
          }}
        >
          {done ? '✓' : number}
        </div>
        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>
          {title}
          {done && <span className="note" style={{ marginLeft: 8 }}>Done</span>}
        </h2>
      </div>
      {children}
    </section>
  );
}

// Shown once after a student's first login: pick a name, install the app, turn on notifications.
export default function WelcomePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [nameMsg, setNameMsg] = useState({ type: '', text: '' });
  const [savingName, setSavingName] = useState(false);

  const [platform, setPlatform] = useState('other'); // ios | android | other
  const [installed, setInstalled] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [pushStatus, setPushStatus] = useState('loading');
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json());
        if (!me.loggedIn) return router.replace('/login');
        if (me.mustChangePassword) return router.replace('/change-password');

        const data = await fetch('/api/profile', { cache: 'no-store' }).then((r) => r.json());
        if (!alive) return;
        setProfile(data.user || null);
        setName(data.user?.display_name || '');
        setPlatform(isIOS() ? 'ios' : isAndroid() ? 'android' : 'other');
        setInstalled(isStandalone());
        setCanPrompt(Boolean(window.__tsm2aInstallPrompt));
        setReady(true);
      } catch {
        router.replace('/login');
      }
    })();

    const onReady = () => setCanPrompt(Boolean(window.__tsm2aInstallPrompt));
    const onInstalled = () => { setInstalled(true); setCanPrompt(false); };
    window.addEventListener('tsm2a-install-ready', onReady);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      alive = false;
      window.removeEventListener('tsm2a-install-ready', onReady);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [router]);

  async function saveName(e) {
    e.preventDefault();
    setSavingName(true);
    setNameMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: name, alwaysAnonymous: Boolean(profile?.always_anonymous) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNameMsg({ type: 'error', text: data.error || 'Could not save your name.' });
        return;
      }
      setProfile((p) => ({ ...p, display_name: data.displayName }));
      setName(data.displayName);
      setNameMsg({ type: 'success', text: 'Saved. This is the name your classmates will see.' });
    } catch {
      setNameMsg({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSavingName(false);
    }
  }

  async function installNow() {
    const prompt = window.__tsm2aInstallPrompt;
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => {});
    window.__tsm2aInstallPrompt = null;
    setCanPrompt(false);
  }

  async function finish() {
    setFinishing(true);
    await fetch('/api/profile/welcome', { method: 'POST' }).catch(() => {});
    router.push('/quiz');
    router.refresh();
  }

  if (!ready) {
    return <section className="card" style={{ maxWidth: 560, margin: '40px auto' }}><p className="note">Loading…</p></section>;
  }

  const nameDone = Boolean(profile?.display_name);
  const pushDone = pushStatus === 'on';
  const doneCount = [nameDone, installed, pushDone].filter(Boolean).length;

  return (
    <div style={{ maxWidth: 560, margin: '24px auto' }}>
      <header style={{ marginBottom: 18, textAlign: 'center' }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>Welcome to the Academic Hub 👋</h1>
        <p className="note">Three quick steps (about a minute). {doneCount} of 3 done.</p>
      </header>

      <Step number={1} done={nameDone} title="Pick your display name">
        <p className="note" style={{ marginBottom: 12 }}>
          This is the name classmates see on shared reviewers. Use 2–10 characters. Until you pick one, classmates may see
          the first part of your email instead.
        </p>
        {nameMsg.text && <div className={nameMsg.type === 'error' ? 'error' : 'success'} role="status">{nameMsg.text}</div>}
        <form onSubmit={saveName} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 160px' }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Juan D."
            maxLength={10}
            minLength={2}
            required
            aria-label="Display name"
          />
          <button className="btn btn-primary" type="submit" disabled={savingName}>
            {savingName ? 'Saving…' : nameDone ? 'Update' : 'Save name'}
          </button>
        </form>
      </Step>

      <Step number={2} done={installed} title="Add the app to your home screen">
        {installed ? (
          <p className="note">You're already using the installed app. 🎉</p>
        ) : platform === 'ios' ? (
          <p className="note">
            Open this site in <strong>Safari</strong>, tap the <strong>Share</strong> button (the square with an arrow), then
            choose <strong>Add to Home Screen</strong>. Open the Hub from your home screen afterwards. iPhones only allow
            notifications for apps added this way.
          </p>
        ) : (
          <>
            <p className="note" style={{ marginBottom: 12 }}>
              {platform === 'android'
                ? 'In Chrome, tap the ⋮ menu, then Install app (or Add to Home screen).'
                : 'In Chrome or Edge, use the install icon in the address bar, or the browser menu, then Install.'}
            </p>
            {canPrompt && <button className="btn btn-primary" onClick={installNow}>Install now</button>}
          </>
        )}
      </Step>

      <Step number={3} done={pushDone} title="Turn on notifications">
        <p className="note" style={{ marginBottom: 12 }}>
          Get exam reminders, new quizzes and important announcements. You can turn this off anytime in your Profile.
        </p>
        <PushToggle embedded onStatus={setPushStatus} />
      </Step>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 8 }}>
        <button className="btn btn-primary" onClick={finish} disabled={finishing}>
          {finishing ? 'One moment…' : doneCount === 3 ? 'Finish' : 'Skip for now'}
        </button>
      </div>
      <p className="note" style={{ textAlign: 'center', marginTop: 12 }}>
        You can come back to this later from your <a href="/profile" style={{ color: 'var(--blue)' }}>Profile</a> or the{' '}
        <a href="/help" style={{ color: 'var(--blue)' }}>Help page</a>.
      </p>
    </div>
  );
}
