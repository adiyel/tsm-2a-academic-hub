import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getSetting, setSetting } from '@/lib/db';
import { cleanSocialSettings, fetchInstagramPosts, fetchDiscordWidget } from '@/lib/social';

export const dynamic = 'force-dynamic';

const view = (s) => ({
  facebookUrl: s.facebookUrl || '',
  instagramUrl: s.instagramUrl || '',
  discordInviteUrl: s.discordInviteUrl || '',
  discordServerId: s.discordServerId || '',
  instagramConnected: Boolean(s.instagramToken), // the token itself is never sent back
  instagramTokenRefreshedAt: s.instagramTokenRefreshedAt || null,
});

export async function GET(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const settings = (await getSetting('social').catch(() => null)) || {};

  // ?test=1 checks the connections and reports what went wrong, in plain words.
  if (new URL(req.url).searchParams.get('test')) {
    const result = { instagram: null, discord: null };
    if (settings.instagramToken) {
      try {
        result.instagram = { ok: true, posts: (await fetchInstagramPosts(settings.instagramToken)).length };
      } catch (err) {
        result.instagram = { ok: false, error: 'Instagram refused the token. It may be expired or not for a professional account.' };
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
