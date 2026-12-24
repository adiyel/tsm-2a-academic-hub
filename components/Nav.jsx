'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const PUBLIC_LINKS = [
  { href: '/', label: 'Hub' },
  { href: '/quiz', label: 'Assessments' },
  { href: '/resources', label: 'Resources' },
  { href: '/polls', label: 'Polls' },
  { href: '/officers', label: 'Officers' },
  { href: '/leaderboard', label: 'Leaderboard' },
];

// The phone menu: four main pages on a bar at the bottom, everything else under "More".
const TAB_LINKS = [
  { href: '/', label: 'Hub', icon: '🏠' },
  { href: '/quiz', label: 'Assessments', icon: '📝' },
  { href: '/resources', label: 'Resources', icon: '📚' },
  { href: '/polls', label: 'Polls', icon: '📊' },
];
const MORE_LINKS = [
  { href: '/officers', label: 'Officers & Elections', icon: '🏛️' },
  { href: '/leaderboard', label: 'Leaderboard', icon: '🏆' },
  { href: '/suggest', label: 'Suggestion box', icon: '💡' },
  { href: '/help', label: 'Help & FAQ', icon: '❓' },
];

// A page stays highlighted on its sub-pages too (Resources while looking at one subject).
const isActive = (pathname, href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const sheetRef = useRef(null);
  const [session, setSession] = useState({
    loggedIn: false,
    isAdmin: false,
  });

  useEffect(() => {
    let alive = true;

    // Check BOTH student and admin status simultaneously
    Promise.all([
      fetch('/api/auth/me').then((r) => r.json()).catch(() => ({ loggedIn: false })),
      fetch('/api/admin/session').then((r) => r.json()).catch(() => ({ admin: false })),
    ]).then(([me, admin]) => {
      if (!alive) return;
      setSession({
        loggedIn: Boolean(me.loggedIn),
        isAdmin: Boolean(admin.admin),
      });

      // Students on a temporary password have to choose their own before using the site.
      if (me.loggedIn && me.mustChangePassword && pathname !== '/change-password') {
        router.replace('/change-password');
      }
    });

    return () => {
      alive = false;
    };
  }, [pathname, router]);

  // The "More" sheet closes when you go somewhere, and with the Escape key.
  useEffect(() => { setMoreOpen(false); }, [pathname]);
  useEffect(() => {
    if (!moreOpen) return undefined;
    const previous = document.activeElement;
    sheetRef.current?.querySelector('a, button')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setMoreOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [moreOpen]);

  // While a student has the site open, quietly tell the server they are active (Admin → Activity).
  // The server only writes about once every 90 seconds, however often this runs.
  useEffect(() => {
    if (!session.loggedIn) return undefined;
    const ping = () => {
      if (document.visibilityState === 'visible') {
        fetch('/api/presence', { method: 'POST', keepalive: true }).catch(() => {});
      }
    };
    ping();
    const timer = setInterval(ping, 120000);
    document.addEventListener('visibilitychange', ping);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', ping);
    };
  }, [session.loggedIn]);

  return (
    <nav className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">2A</span>
          <span className="brand-text">
            Academic Hub
            <small>TSM 2A</small>
          </span>
        </Link>

        <div className="nav-links">
          {PUBLIC_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`nav-link${isActive(pathname, link.href) ? ' active' : ''}`}
            >
              {link.label}
            </Link>
          ))}

          {/* Show Profile ONLY if logged in as a student */}
          {session.loggedIn && (
            <Link
              href="/profile"
              className={`nav-link${isActive(pathname, '/profile') ? ' active' : ''}`}
            >
              Profile
            </Link>
          )}

          {/* Show Admin ONLY if logged in as an admin */}
          {session.isAdmin && (
            <Link
              href="/admin"
              className={`nav-link${isActive(pathname, '/admin') ? ' active' : ''}`}
            >
              Admin
            </Link>
          )}

          {/* Show Login ONLY if not logged in as either */}
          {!session.loggedIn && !session.isAdmin && (
            <Link
              href="/login"
              className={`nav-link${pathname === '/login' ? ' active' : ''}`}
            >
              Login
            </Link>
          )}
        </div>

        {/* Phones: who you are, in the top corner */}
        {(session.loggedIn || session.isAdmin) ? (
          <Link href={session.loggedIn ? '/profile' : '/admin'} className="nav-user" aria-label={session.loggedIn ? 'Your profile' : 'Admin'}>
            <span aria-hidden="true">👤</span> {session.loggedIn ? 'Profile' : 'Admin'}
          </Link>
        ) : (
          <Link href="/login" className="nav-user">Log in</Link>
        )}
      </div>

      {/* Phones: the main pages as a bar at the bottom, where thumbs reach */}
      <div className="tabbar" role="navigation" aria-label="Main">
        {TAB_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className={`tabbar-item${isActive(pathname, link.href) ? ' active' : ''}`}
                aria-current={isActive(pathname, link.href) ? 'page' : undefined}>
            <span className="tabbar-icon" aria-hidden="true">{link.icon}</span>
            <span>{link.label}</span>
          </Link>
        ))}
        <button type="button" className={`tabbar-item${moreOpen || MORE_LINKS.some((l) => isActive(pathname, l.href)) || isActive(pathname, '/profile') ? ' active' : ''}`}
                aria-expanded={moreOpen} aria-controls="more-sheet" onClick={() => setMoreOpen((v) => !v)}>
          <span className="tabbar-icon" aria-hidden="true">☰</span>
          <span>More</span>
        </button>
      </div>

      {moreOpen && (
        <>
          <div className="more-backdrop" onClick={() => setMoreOpen(false)} />
          <div className="more-sheet" id="more-sheet" ref={sheetRef} role="dialog" aria-label="More pages">
            <div className="more-head">
              <strong>More</strong>
              <button type="button" className="more-close" aria-label="Close menu" onClick={() => setMoreOpen(false)}>×</button>
            </div>
            {MORE_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={`more-link${isActive(pathname, link.href) ? ' active' : ''}`}>
                <span aria-hidden="true">{link.icon}</span> {link.label}
              </Link>
            ))}
            {session.loggedIn && <Link href="/profile" className={`more-link${isActive(pathname, '/profile') ? ' active' : ''}`}><span aria-hidden="true">👤</span> Profile &amp; notifications</Link>}
            {session.isAdmin && <Link href="/admin" className={`more-link${isActive(pathname, '/admin') ? ' active' : ''}`}><span aria-hidden="true">🔐</span> Admin</Link>}
            {!session.loggedIn && !session.isAdmin && <Link href="/login" className="more-link"><span aria-hidden="true">🔑</span> Log in</Link>}
          </div>
        </>
      )}
    </nav>
  );
}
