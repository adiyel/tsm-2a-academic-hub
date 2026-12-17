'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { timeAgo } from '@/lib/datetime';

const BRAND = {
  facebook: { label: 'Facebook', bg: '#1877f2', mark: 'f' },
  instagram: { label: 'Instagram', bg: 'linear-gradient(135deg,#f58529,#dd2a7b 55%,#8134af)', mark: 'IG' },
  discord: { label: 'Discord', bg: '#5865f2', mark: 'D' },
};

function Badge({ kind, size = 34 }) {
  const b = BRAND[kind];
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.3, display: 'grid', placeItems: 'center', flex: '0 0 auto',
                                      background: b.bg, color: '#fff', fontWeight: 800, fontSize: kind === 'instagram' ? size * 0.24 : size * 0.31 }}>
      {b.mark}
    </span>
  );
}

function LinkButton({ kind, href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="social-link">
      <Badge kind={kind} />
      <span>
        <strong>{BRAND[kind].label}</strong>
        <small>{children}</small>
      </span>
    </a>
  );
}

// On a phone, a Facebook post opens in a viewer on this site first. The Facebook app can refuse a link
// ("This content isn't available") for reasons that have nothing to do with the link, and the viewer
// still shows the post. The viewer's button then goes to Facebook with the post's own permalink_url.
// On a computer, and for Instagram, the card goes straight to the post.
const opensViewer = (post) => post.network === 'facebook' && window.matchMedia?.('(pointer: coarse)').matches;

function PostCard({ post, onOpen }) {
  const brand = BRAND[post.network];
  const label = `${brand.label} post${post.timestamp ? `, ${timeAgo(post.timestamp)}` : ''}`;

  function handleClick(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // "open in new tab" keeps working
    if (!onOpen || !opensViewer(post)) return;
    e.preventDefault();
    onOpen(post);
  }

  return (
    <a className="post-card" href={post.permalink} target="_blank" rel="noopener noreferrer" onClick={handleClick}
       aria-label={`${label}. Opens the post.`}>
      {post.image ? (
        <div className="post-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
          {post.type === 'VIDEO' && <span className="post-play" aria-hidden="true">▶</span>}
        </div>
      ) : (
        <div className="post-media text-only" style={{ background: brand.bg }}>
          <p>{post.text}</p>
        </div>
      )}
      <div className="post-body">
        <div className="post-source">
          <Badge kind={post.network} size={22} />
          <span>{brand.label}</span>
          {post.timestamp && <span className="post-time">{timeAgo(post.timestamp)}</span>}
        </div>
        {post.image && post.text && <p className="post-text">{post.text}</p>}
      </div>
    </a>
  );
}

// The post, shown on this site. Closes with the button, the Escape key or a tap outside.
function PostViewer({ post, onClose }) {
  const dialog = useRef(null);
  const brand = BRAND[post.network];

  useEffect(() => {
    const previous = document.activeElement;
    const focusable = () => [...dialog.current.querySelectorAll('button, a[href]')];
    focusable()[0]?.focus();

    function onKey(e) {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab') return;
      const items = focusable(); // keep Tab inside the viewer while it is open
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = scroll;
      previous?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="post-viewer-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="post-viewer" ref={dialog} role="dialog" aria-modal="true" aria-label={`${brand.label} post`}>
        <div className="post-viewer-head">
          <Badge kind={post.network} size={28} />
          <strong>{brand.label}</strong>
          {post.timestamp && <span className="note">{timeAgo(post.timestamp)}</span>}
          <button type="button" className="post-viewer-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="post-viewer-scroll">
          {post.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="post-viewer-img" src={post.image} alt="" referrerPolicy="no-referrer" />
          )}
          {(post.fullText || post.text) && <p className="post-viewer-text">{post.fullText || post.text}</p>}
        </div>
        <a className="btn btn-primary post-viewer-open" href={post.permalink} target="_blank" rel="noopener noreferrer">
          Open on {brand.label}
        </a>
      </div>
    </div>,
    document.body,
  );
}

// Posts you swipe through sideways (or use the arrows on a computer).
function PostCarousel({ posts, onOpen }) {
  const track = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    el.scrollLeft = 0;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => { el.removeEventListener('scroll', measure); observer.disconnect(); };
  }, [measure, posts]);

  function go(direction) {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: reduce ? 'auto' : 'smooth' });
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  }

  return (
    <div className="post-carousel">
      <button type="button" className="post-arrow prev" aria-label="Previous posts" onClick={() => go(-1)} disabled={edge.start}>‹</button>
      <div ref={track} className="post-track" role="region" aria-label="Latest posts. Swipe or use the arrow keys to see more." tabIndex={0} onKeyDown={onKeyDown}>
        {posts.map((p) => <PostCard key={p.id} post={p} onOpen={onOpen} />)}
      </div>
      <button type="button" className="post-arrow next" aria-label="Next posts" onClick={() => go(1)} disabled={edge.end}>›</button>
    </div>
  );
}

// "Follow our class": links to the class pages plus their latest posts, styled like the rest of the site.
export default function SocialSection() {
  const [data, setData] = useState(undefined); // undefined = loading, null = failed
  const [filter, setFilter] = useState('all');
  const [openPost, setOpenPost] = useState(null);
  const closeViewer = useCallback(() => setOpenPost(null), []);

  useEffect(() => {
    let alive = true;
    fetch('/api/social')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => { alive = false; };
  }, []);

  if (!data) return null; // nothing to show while loading, or if it failed
  const { facebookUrl, instagramUrl, discordInviteUrl, posts = [], discord } = data;
  if (!facebookUrl && !instagramUrl && !discordInviteUrl) return null;

  const invite = discordInviteUrl || discord?.invite || '';
  const networks = ['facebook', 'instagram'].filter((n) => posts.some((p) => p.network === n));
  const active = networks.includes(filter) ? filter : 'all';
  const shown = active === 'all' ? posts : posts.filter((p) => p.network === active);

  return (
    <section className="card" style={{ marginBottom: 18 }} aria-labelledby="social-heading">
      <h2 id="social-heading" style={{ margin: '0 0 6px', color: 'var(--navy)', fontSize: '1.1rem' }}>🌐 Follow our class</h2>
      <p className="note" style={{ marginBottom: 14 }}>Our official pages and the latest from our section.</p>

      <div className="social-links">
        {facebookUrl && <LinkButton kind="facebook" href={facebookUrl}>Official page</LinkButton>}
        {instagramUrl && <LinkButton kind="instagram" href={instagramUrl}>Official account</LinkButton>}
        {invite && (
          <LinkButton kind="discord" href={invite}>
            {discord ? `Join · ${discord.online} online` : 'Join our server'}
          </LinkButton>
        )}
      </div>

      {posts.length > 0 && (
        <div className="social-posts">
          <div className="social-posts-head">
            <h3>Latest posts</h3>
            {networks.length > 1 && (
              <div className="chip-row" role="group" aria-label="Show posts from">
                {['all', ...networks].map((n) => (
                  <button key={n} type="button" className={`chip${active === n ? ' active' : ''}`} aria-pressed={active === n} onClick={() => setFilter(n)}>
                    {n === 'all' ? 'All' : BRAND[n].label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <PostCarousel posts={shown} onOpen={setOpenPost} />
        </div>
      )}
      {openPost && <PostViewer post={openPost} onClose={closeViewer} />}
    </section>
  );
}
