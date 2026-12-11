'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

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

// Registers the service worker and shows two small prompts at the bottom of the screen:
//  - "New version ready, tap to refresh" after a deploy
//  - "Add to home screen" (Install button on Android/Chrome, a how-to on iPhone/iPad)
export default function PWAInstall() {
  const [installEvent, setInstallEvent] = useState(null);
  const [showIOSHint, setShowIOSHint] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [waitingWorker, setWaitingWorker] = useState(null);
  const updateRequested = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    let cleanupRegistration = () => {};

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      // Only reload for a new version when the student asked for it (not on the very first install).
      const onControllerChange = () => {
        if (updateRequested.current) window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          const offer = (worker) => {
            // A waiting worker plus an active controller means this is an update, not a first install.
            if (worker && navigator.serviceWorker.controller) setWaitingWorker(worker);
          };
          offer(reg.waiting);

          const onUpdateFound = () => {
            const worker = reg.installing;
            worker?.addEventListener('statechange', () => {
              if (worker.state === 'installed') offer(worker);
            });
          };
          reg.addEventListener('updatefound', onUpdateFound);

          // Look for a new version whenever the app comes back to the foreground.
          const onVisible = () => {
            if (document.visibilityState === 'visible') reg.update().catch(() => {});
          };
          document.addEventListener('visibilitychange', onVisible);

          cleanupRegistration = () => {
            reg.removeEventListener('updatefound', onUpdateFound);
            document.removeEventListener('visibilitychange', onVisible);
          };
        })
        .catch((err) => console.error('Service worker registration failed:', err));

      const previousCleanup = () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      const innerCleanup = cleanupRegistration;
      cleanupRegistration = () => { innerCleanup(); previousCleanup(); };
    }

    // Always listen, so the Welcome guide can offer an Install button even after the banner was dismissed.
    const bannerAllowed = !isStandalone() && !recentlyDismissed();
    const onBeforeInstall = (e) => {
      e.preventDefault(); // keep the event so we can show our own button
      window.__tsm2aInstallPrompt = e;
      window.dispatchEvent(new Event('tsm2a-install-ready'));
      if (bannerAllowed) {
        setInstallEvent(e);
        setHidden(false);
      }
    };
    const onInstalled = () => {
      window.__tsm2aInstallPrompt = null;
      setInstallEvent(null);
      setHidden(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    const removeInstallListeners = () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };

    if (bannerAllowed && isIOS()) {
      setShowIOSHint(true);
      setHidden(false);
    }

    return () => {
      removeInstallListeners();
      // The registration promise may still be pending; the listeners it adds are harmless once unmounted.
      cleanupRegistration();
    };
  }, []);

  function applyUpdate() {
    if (!waitingWorker) return;
    updateRequested.current = true;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    // If the browser doesn't report the switch, refresh anyway.
    setTimeout(() => window.location.reload(), 3000);
  }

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

  if (waitingWorker) {
    return (
      <div className="install-banner" role="status" aria-live="polite">
        <div className="install-banner-mark" aria-hidden="true">2A</div>
        <div className="install-banner-text">
          <strong>New version available</strong>
          <span>Tap refresh to get the latest quizzes and fixes.</span>
        </div>
        <div className="install-banner-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={applyUpdate}>Refresh</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWaitingWorker(null)}>Later</button>
        </div>
      </div>
    );
  }

  // The Welcome guide has its own install step, so skip the banner there.
  if (hidden || pathname === '/welcome' || (!installEvent && !showIOSHint)) return null;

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
