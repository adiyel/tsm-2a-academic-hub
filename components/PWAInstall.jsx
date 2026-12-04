'use client';

import { useEffect, useState } from 'react';

const DISMISS_KEY = 'tsm2a-install-dismissed';
const DISMISS_DAYS = 14;

function recentlyDismissed() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY));
    return t && Date.now() - t < DISMISS_DAYS * 86400000;
  } catch {
    return false;
  }
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIOS() {
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
}

// Registers the service worker and offers "Add to Home Screen":
//  - Android / Chrome / Edge: a real Install button
//  - iPhone / iPad: a short how-to, because iOS has no install button for websites
export default function PWAInstall() {
  const [installEvent, setInstallEvent] = useState(null);
  const [showIOSHint, setShowIOSHint] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
        console.error('Service worker registration failed:', err);
      });
    }

    if (isStandalone() || recentlyDismissed()) return;

    const onBeforeInstall = (e) => {
      e.preventDefault(); // keep the event so we can show our own button
      setInstallEvent(e);
      setHidden(false);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setHidden(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    if (isIOS()) {
      setShowIOSHint(true);
      setHidden(false);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setHidden(true);
  }

  async function install() {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => {});
    setInstallEvent(null);
    setHidden(true);
  }

  if (hidden || (!installEvent && !showIOSHint)) return null;

  return (
    <div className="install-banner" role="dialog" aria-label="Install the app">
      <div className="install-banner-mark" aria-hidden="true">2A</div>
      <div className="install-banner-text">
        <strong>Add TSM 2A Hub to your home screen</strong>
        {installEvent ? (
          <span>Open quizzes and reviewers in one tap, like an app.</span>
        ) : (
          <span>
            Tap the <strong>Share</strong> button (the square with an arrow), then choose <strong>Add to Home Screen</strong>.
          </span>
        )}
      </div>
      <div className="install-banner-actions">
        {installEvent && (
          <button type="button" className="btn btn-primary btn-sm" onClick={install}>Install</button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={dismiss}>Not now</button>
      </div>
    </div>
  );
}
