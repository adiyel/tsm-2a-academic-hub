'use client';

import { useCallback, useEffect, useState } from 'react';
import PageLoading from '@/components/PageLoading';

export default function SocialPanel() {
  const [form, setForm] = useState(null);
  const [connected, setConnected] = useState(false);
  const [fbConnected, setFbConnected] = useState(false);
  const [token, setToken] = useState('');
  const [fbToken, setFbToken] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState(null);

  const apply = (s) => {
    setForm({
      facebookUrl: s.facebookUrl, facebookPageId: s.facebookPageId || '',
      instagramUrl: s.instagramUrl, discordInviteUrl: s.discordInviteUrl, discordServerId: s.discordServerId,
    });
    setConnected(s.instagramConnected);
    setFbConnected(Boolean(s.facebookConnected));
  };

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/social', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage({ type: 'error', text: data.error || 'Could not load the settings.' });
      apply(data.settings);
    } catch {
      setMessage({ type: 'error', text: 'Network error while loading the settings.' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save(extra = {}) {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/social', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, instagramToken: token, facebookToken: fbToken, ...extra }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setMessage({ type: 'error', text: data.error || 'Could not save.' });
      apply(data.settings);
      setToken('');
      setFbToken('');
      setMessage({ type: 'success', text: 'Saved. The home page updates within about 15 minutes for posts, and right away for links.' });
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function runTest() {
    setTest('loading');
    try {
      const res = await fetch('/api/admin/social?test=1', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      setTest(res.ok ? data.test : { error: data.error || 'Test failed.' });
    } catch {
      setTest({ error: 'Network error.' });
    }
  }

  if (!form) return message.text ? <section className="card"><div className="error">{message.text}</div></section> : <PageLoading label="Loading social settings…" compact />;

  const field = (id, label, key, placeholder, help) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" value={form[key]} placeholder={placeholder}
             onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      {help && <p className="note" style={{ marginTop: 6 }}>{help}</p>}
    </div>
  );

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Social media</h2>
      <p className="note" style={{ marginBottom: 14 }}>
        These show in the “Follow our class” section on the home page. Leave a field empty to hide that platform.
      </p>
      {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

      {field('soc-fb', 'Facebook page', 'facebookUrl', 'https://www.facebook.com/yourpage',
        'The link shows as a button. To show the latest posts in the swipeable carousel, also connect Facebook below.')}
      {field('soc-fbid', 'Facebook Page ID (optional)', 'facebookPageId', '109876543210987',
        'Only needed if the posts do not load from the link alone. It is the number that Graph API Explorer shows for your Page (me/accounts).')}

      <div className="field">
        <label htmlFor="soc-fbtoken">Facebook Page access token (for the posts)</label>
        <input id="soc-fbtoken" className="input" type="password" autoComplete="off" value={fbToken}
               placeholder={fbConnected ? 'Connected. Paste a new token to replace it' : 'Paste the token here'}
               onChange={(e) => setFbToken(e.target.value)} />
        <p className="note" style={{ marginTop: 6 }}>
          A Page access token with the pages_read_engagement permission, from the Meta app you already use for Instagram.
          Facebook’s own embed is a fixed box that often stays empty, so the posts are read from Facebook instead.
          If you leave this empty, the Instagram token below is tried for Facebook too.
          Steps are in CHANGES-7.md.
        </p>
      </div>
      {field('soc-ig', 'Instagram account', 'instagramUrl', 'https://www.instagram.com/yourhandle', 'A link to your account. Posts need the connection below.')}
      {field('soc-dc', 'Discord invite link', 'discordInviteUrl', 'https://discord.gg/yourcode', 'Use an invite that never expires.')}
      {field('soc-dcid', 'Discord server ID (optional)', 'discordServerId', '123456789012345678',
        'Shows how many members are online. In Discord: Server Settings → Widget → turn on “Enable Server Widget”, then copy the Server ID.')}

      <div className="field">
        <label htmlFor="soc-token">Instagram access token (optional)</label>
        <input id="soc-token" className="input" type="password" autoComplete="off" value={token}
               placeholder={connected ? 'Connected. Paste a new token to replace it' : 'Paste the token here'}
               onChange={(e) => setToken(e.target.value)} />
        <p className="note" style={{ marginTop: 6 }}>
          For this project, use the Meta app's “Manage messaging & content on Instagram” → “API setup with Unified Login” configuration.
          Connect the TSM 2A Professional (Business or Creator) Instagram account, grant instagram_basic, generate its System User Access Token,
          and paste the token here. This project uses the Unified Login Graph API on graph.facebook.com; it does not auto-refresh SUATs.

        </p>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button className="btn btn-primary" onClick={() => save()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button className="btn btn-ghost" onClick={runTest} disabled={busy || test === 'loading'}>
          {test === 'loading' ? 'Testing…' : 'Test connections'}
        </button>
        {fbConnected && (
          <button className="btn btn-ghost" onClick={() => confirm('Disconnect Facebook posts?') && save({ clearFacebookToken: true })} disabled={busy}>
            Disconnect Facebook
          </button>
        )}
        {connected && (
          <button className="btn btn-ghost" onClick={() => confirm('Disconnect Instagram posts?') && save({ clearInstagramToken: true })} disabled={busy}>
            Disconnect Instagram
          </button>
        )}
      </div>

      {test && test !== 'loading' && (
        <div className="review-item">
          {test.error && <div className="error">{test.error}</div>}
          {test.facebook && (
            <div className={test.facebook.ok ? 'success' : 'error'}>
              Facebook: {test.facebook.ok
                ? `connected, ${test.facebook.posts} post${test.facebook.posts === 1 ? '' : 's'} found${test.facebook.usedInstagramToken ? ' (using the Instagram token)' : ''}.`
                : test.facebook.error}
            </div>
          )}
          {test.instagram && (
            <div className={test.instagram.ok ? 'success' : 'error'}>
              Instagram: {test.instagram.ok ? `connected, ${test.instagram.posts} post${test.instagram.posts === 1 ? '' : 's'} found.` : test.instagram.error}
            </div>
          )}
          {test.discord && (
            <div className={test.discord.ok ? 'success' : 'error'}>
              Discord: {test.discord.ok ? `“${test.discord.name}”, ${test.discord.online} online.` : test.discord.error}
            </div>
          )}
          {!test.facebook && !test.instagram && !test.discord && !test.error && <p className="note">Nothing to test yet. Add a Facebook link and token, an Instagram token or a Discord server ID first.</p>}
        </div>
      )}
    </section>
  );
}
