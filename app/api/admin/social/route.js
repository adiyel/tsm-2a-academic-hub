import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getSetting, setSetting } from '@/lib/db';
import { cleanSocialSettings, fetchInstagramPosts, fetchFacebookPosts, fetchDiscordWidget, explainFacebookError } from '@/lib/social';

export const dynamic = 'force-dynamic';

const view = (s) => ({
  facebookUrl: s.facebookUrl || '',
  instagramUrl: s.instagramUrl || '',
  discordInviteUrl: s.discordInviteUrl || '',
  discordServerId: s.discordServerId || '',
  facebookPageId: s.facebookPageId || '',
  facebookConnected: Boolean(s.facebookToken), // the token itself is never sent back
  facebookTokenRefreshedAt: s.facebookTokenRefreshedAt || null,
  instagramConnected: Boolean(s.instagramToken), // the token itself is never sent back
  instagramTokenRefreshedAt: s.instagramTokenRefreshedAt || null,
});

export async function GET(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const settings = (await getSetting('social').catch(() => null)) || {};

  // ?test=1 checks the connections and reports what went wrong, in plain words.
  if (new URL(req.url).searchParams.get('test')) {
    const result = { facebook: null, instagram: null, discord: null };
    const facebookToken = settings.facebookToken || settings.instagramToken;
    if (settings.facebookUrl) {
      if (!facebookToken) {
        result.facebook = { ok: false, error: 'No token yet. Paste a Facebook Page access token below and save.' };
      } else {
        try {
          const posts = await fetchFacebookPosts({ token: facebookToken, facebookPageId: settings.facebookPageId, facebookUrl: settings.facebookUrl });
          result.facebook = { ok: true, posts: posts.length, usedInstagramToken: !settings.facebookToken };
        } catch (err) {
          result.facebook = { ok: false, error: explainFacebookError(err) };
          console.error('Facebook test failed:', err.message);
        }
      }
    }
    if (settings.instagramToken) {
      try {
        result.instagram = { ok: true, posts: (await fetchInstagramPosts(settings.instagramToken)).length };
      } catch (err) {
        result.instagram = { ok: false, error: err.message || 'Instagram Graph API request failed.' };
        console.error('Instagram test failed:', err.message);
      }
    }
    if (settings.discordServerId) {
      try {
        const w = await fetchDiscordWidget(settings.discordServerId);
        result.discord = { ok: true, online: w.online, name: w.name };
      } catch (err) {
        result.discord = { ok: false, error: 'Discord did not answer. Check the server ID and that Server Settings → Widget is switched on.' };
        console.error('Discord test failed:', err.message);
      }
    }
    return NextResponse.json({ settings: view(settings), test: result });
  }
  return NextResponse.json({ settings: view(settings) });
}

export async function PUT(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const existing = (await getSetting('social').catch(() => null)) || {};
  const result = cleanSocialSettings(body, existing);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    await setSetting('social', result.value);
    return NextResponse.json({ settings: view(result.value) });
  } catch (err) {
    console.error('Could not save social settings:', err);
    return NextResponse.json({ error: 'Could not save. Has the database migration been run?' }, { status: 500 });
  }
}
