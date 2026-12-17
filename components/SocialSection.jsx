'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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

function PostCard({ post }) {
  const brand = BRAND[post.network];
  const label = `${brand.label} post${post.timestamp ? `, ${timeAgo(post.timestamp)}` : ''}`;
  return (
    <a className="post-card" href={post.permalink} target="_blank" rel="noopener noreferrer" aria-label={`${label}. Opens ${brand.label}.`}>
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

// Posts you swipe through sideways (or use the arrows on a computer).
function PostCarousel({ posts }) {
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
        {posts.map((p) => <PostCard key={p.id} post={p} />)}
      </div>
      <button type="button" className="post-arrow next" aria-label="Next posts" onClick={() => go(1)} disabled={edge.end}>›</button>
    </div>
  );
}

// "Follow our class": links to the class pages plus their latest posts, styled like the rest of the site.
export default function SocialSection() {
  const [data, setData] = useState(undefined); // undefined = loading, null = failed
  const [filter, setFilter] = useState('all');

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
          <PostCarousel posts={shown} />
        </div>
      )}
    </section>
  );
}
