'use client';

import { useEffect, useRef, useState } from 'react';
import { timeAgo } from '@/lib/datetime';

const BRAND = {
  facebook: { label: 'Facebook', bg: '#1877f2', mark: 'f' },
  instagram: { label: 'Instagram', bg: 'linear-gradient(135deg,#f58529,#dd2a7b 55%,#8134af)', mark: 'IG' },
  discord: { label: 'Discord', bg: '#5865f2', mark: 'D' },
};

function Badge({ kind }) {
  const b = BRAND[kind];
  return (
    <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', flex: '0 0 auto',
                                      background: b.bg, color: '#fff', fontWeight: 800, fontSize: kind === 'instagram' ? '.8rem' : '1.05rem' }}>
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

// The Facebook Page plugin is a fixed width between 180 and 500, so pick one that fits the card.
function FacebookFeed({ url }) {
  const box = useRef(null);
  const [width, setWidth] = useState(340);

  useEffect(() => {
    if (!box.current) return undefined;
    const update = () => setWidth(Math.max(180, Math.min(500, Math.floor(box.current.clientWidth))));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const src =
    'https://www.facebook.com/plugins/page.php?href=' + encodeURIComponent(url) +
    `&tabs=timeline&width=${width}&height=520&small_header=true&hide_cover=false&show_facepile=false`;

  return (
    <div ref={box} style={{ width: '100%', minHeight: 520 }}>
      <iframe
        key={width}
        title="Latest posts from our Facebook page"
        src={src}
        width={width}
        height="520"
        style={{ border: 'none', overflow: 'hidden', maxWidth: '100%' }}
        scrolling="no"
        loading="lazy"
        allow="encrypted-media"
      />
    </div>
  );
}

// "Follow our class": links to the class pages plus their latest posts, styled like the rest of the site.
export default function SocialSection() {
  const [data, setData] = useState(undefined); // undefined = loading, null = failed

  useEffect(() => {
    let alive = true;
    fetch('/api/social')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => { alive = false; };
  }, []);

  if (!data) return null; // nothing to show while loading, or if it failed
  const { facebookUrl, instagramUrl, discordInviteUrl, instagramPosts = [], discord } = data;
  if (!facebookUrl && !instagramUrl && !discordInviteUrl) return null;

  const invite = discordInviteUrl || discord?.invite || '';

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

      {(facebookUrl || instagramPosts.length > 0) && (
        <div className="social-feeds">
          {facebookUrl && (
            <div className="social-feed">
              <h3>Latest on Facebook</h3>
              <FacebookFeed url={facebookUrl} />
            </div>
          )}
          {instagramPosts.length > 0 && (
            <div className="social-feed">
              <h3>Latest on Instagram</h3>
              <div className="ig-grid">
                {instagramPosts.map((p) => (
                  <a key={p.id} href={p.permalink} target="_blank" rel="noopener noreferrer" className="ig-post"
                     title={p.caption || 'Open on Instagram'}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.image} alt={p.caption || 'Instagram post'} loading="lazy" referrerPolicy="no-referrer" />
                    {p.type === 'VIDEO' && <span className="ig-badge">▶</span>}
                    {p.timestamp && <span className="ig-time">{timeAgo(p.timestamp)}</span>}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
