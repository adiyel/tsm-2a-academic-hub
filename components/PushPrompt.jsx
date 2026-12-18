'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import PushToggle from '@/components/PushToggle';

const KEY = 'push-prompt-dismissed-at';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000; // after "Not now", stay quiet for two weeks

// A gentle reminder on the home page for students who have not turned notifications on for any device.
// It reuses the Profile page's toggle, so the one tap here does exactly what the Profile page does,
// and the iPhone "add to Home Screen first" and "blocked in settings" explanations come along for free.
export default function PushPrompt() {
  const [wanted, setWanted] = useState(false); // the server says this student has no device turned on
  const [status, setStatus] = useState('loading');
  const [turnedOnHere, setTurnedOnHere] = useState(false);
  const [closed, setClosed] = useState(false);
  const seenOff = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const at = Number(localStorage.getItem(KEY) || 0);
        if (at && Date.now() - at < SNOOZE_MS) return;
      } catch { /* storage blocked: just carry on */ }
      try {
        const data = await fetch('/api/push/status', { cache: 'no-store' }).then((r) => r.json());
        if (alive && data.loggedIn && data.pushReady && !data.hasSubscription) setWanted(true);
      } catch { /* stay hidden */ }
    })();
    return () => { alive = false; };
  }, []);

  const onStatus = useCallback((s) => {
    setStatus(s);
    if (s === 'off') seenOff.current = true;
    if (s === 'on' && seenOff.current) setTurnedOnHere(true); // they tapped the button on this card
  }, []);

  function close() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
    setClosed(true);
  }

  if (!wanted || closed) return null;

  // The toggle stays mounted so it can work out what this device supports. Nothing shows while it checks,
  // when the browser cannot do notifications at all, or when this device was already subscribed.
  const hidden = status === 'loading' || status === 'unsupported' || status === 'unavailable' || (status === 'on' && !turnedOnHere);

  return (
    <section className="card" style={{ marginBottom: 18, borderLeft: '4px solid var(--gold)', display: hidden ? 'none' : undefined }} aria-labelledby="push-prompt-title">
      <h2 id="push-prompt-title" style={{ margin: '0 0 6px', color: 'var(--navy)', fontSize: '1.05rem' }}>
        {turnedOnHere ? '🎉 You’re all set' : '🔔 Don’t miss class updates'}
      </h2>
      {!turnedOnHere && (
        <p className="note" style={{ marginBottom: 12 }}>
          Get a notification as soon as a class is cancelled, a room changes, or something is due. It takes one tap.
        </p>
      )}
      <PushToggle embedded onStatus={onStatus} />
      <div style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={close}>{turnedOnHere ? 'Done' : 'Not now'}</button>
      </div>
    </section>
  );
}
