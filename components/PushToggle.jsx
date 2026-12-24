'use client';

import { useEffect, useState } from 'react';

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

function isIOS() {
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

// "Notifications" card on the Profile page: exam reminders and new announcements.
// embedded: no card or heading (the Welcome guide supplies its own). onStatus: reports loading/off/on/etc.
export default function PushToggle({ embedded = false, onStatus }) {
  // loading | unsupported | needs-install | unavailable | denied | off | on
  const [status, setStatus] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [categories, setCategories] = useState(null); // what the student wants to be notified about
  const [savingKey, setSavingKey] = useState('');

  useEffect(() => {
    if (onStatus) onStatus(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  useEffect(() => {
    let alive = true;
    const set = (s) => alive && setStatus(s);

    (async () => {
      // iPhones only allow notifications for apps added to the home screen.
      if (isIOS() && !isStandalone()) return set('needs-install');
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        return set('unsupported');
      }
      try {
        const keyRes = await fetch('/api/push/key', { cache: 'no-store' });
        const { enabled } = await keyRes.json();
        if (!enabled) return set('unavailable');
        if (Notification.permission === 'denied') return set('denied');

        // The service worker is only registered on the live site, so don't wait forever on localhost.
        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
        ]);
        if (!reg) return set('unsupported');
        const sub = await reg.pushManager.getSubscription();
        set(sub ? 'on' : 'off');
      } catch {
        set('unsupported');
      }
    })();

    return () => { alive = false; };
  }, []);

  // Load the student's category choices once notifications are on.
  useEffect(() => {
    if (status !== 'on' || categories) return;
    fetch('/api/push/preferences', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || null))
      .catch(() => {});
  }, [status, categories]);

  async function toggleCategory(key, enabled) {
    setSavingKey(key);
    setMsg({ type: '', text: '' });
    const previous = categories;
    setCategories((list) => list.map((c) => (c.key === key ? { ...c, enabled } : c))); // show it right away
    try {
      const res = await fetch('/api/push/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefs: { [key]: enabled } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save your choice.');
      setCategories(data.categories);
    } catch (err) {
      setCategories(previous);
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSavingKey('');
    }
  }

  async function enable() {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus(permission === 'denied' ? 'denied' : 'off');
        return;
      }

      const { publicKey } = await fetch('/api/push/key', { cache: 'no-store' }).then((r) => r.json());
      const reg = await navigator.serviceWorker.ready;

      // A subscription made with different keys has to be replaced.
      const existing = await reg.pushManager.getSubscription();
      if (existing) await existing.unsubscribe();

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        await sub.unsubscribe().catch(() => {});
        throw new Error(data.error || 'Could not turn on notifications.');
      }
      setStatus('on');
      setMsg({ type: 'success', text: 'Notifications are on for this device.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not turn on notifications.' });
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setStatus('off');
      setMsg({ type: 'success', text: 'Notifications are off for this device.' });
    } catch {
      setMsg({ type: 'error', text: 'Could not turn off notifications.' });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send a test.');
      setMsg({
        type: data.sent > 0 ? 'success' : 'error',
        text: data.sent > 0 ? 'Test sent. It should appear in a few seconds.' : 'No device is subscribed yet.',
      });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const explain = {
    loading: 'Checking…',
    unsupported: 'This browser does not support notifications. Try the installed app or the latest Chrome or Safari.',
    'needs-install': 'On iPhone and iPad, install the app first: tap Share, then Add to Home Screen, and open the app from your home screen. Then come back here to turn notifications on.',
    unavailable: 'Notifications have not been set up for this site yet.',
    denied: 'Notifications are blocked for this site. Allow them in your browser or phone settings, then reload this page.',
  };

  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper className={embedded ? undefined : 'card'} style={embedded ? undefined : { marginBottom: 18 }}>
      {!embedded && (
        <>
          <h2 style={{ margin: '0 0 6px', color: 'var(--navy)', fontSize: '1.17em' }}>Notifications</h2>
          <p className="note" style={{ marginBottom: 14 }}>
            Get a reminder the evening before and the morning of an exam, plus new announcements and new quizzes.
          </p>
        </>
      )}

      {msg.text && <div className={msg.type === 'error' ? 'error' : 'success'} role="status">{msg.text}</div>}

      {explain[status] ? (
        <p className="note">{explain[status]}</p>
      ) : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {status === 'off' && (
            <button className="btn btn-primary" onClick={enable} disabled={busy}>
              {busy ? 'Turning on…' : 'Turn on notifications'}
            </button>
          )}
          {status === 'on' && (
            <>
              <span className="tag on">On for this device</span>
              <button className="btn btn-ghost btn-sm" onClick={sendTest} disabled={busy}>Send a test</button>
              <button className="btn btn-ghost btn-sm" onClick={disable} disabled={busy}>Turn off</button>
            </>
          )}
        </div>
      )}

      {status === 'on' && categories && (
        <fieldset style={{ border: 0, padding: 0, margin: '16px 0 0' }}>
          <legend style={{ fontWeight: 700, color: 'var(--navy)', marginBottom: 8 }}>What do you want to hear about?</legend>
          <div style={{ display: 'grid', gap: 8 }}>
            {categories.map((c) => (
              <label key={c.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={c.enabled}
                  disabled={savingKey === c.key}
                  onChange={(e) => toggleCategory(c.key, e.target.checked)}
                  style={{ width: 18, height: 18, marginTop: 2 }}
                />
                <span>
                  <strong style={{ fontSize: '.92rem' }}>{c.label}</strong>
                  <span className="note" style={{ display: 'block' }}>{c.description}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="note" style={{ marginTop: 10 }}>These choices apply to all your devices.</p>
        </fieldset>
      )}
    </Wrapper>
  );
}
