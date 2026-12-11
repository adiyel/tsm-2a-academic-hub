import { NextResponse } from 'next/server';
import { getSetting, setSetting } from '@/lib/db';
import {
  publicSocial, fetchInstagramPosts, fetchDiscordWidget, refreshInstagramToken, needsTokenRefresh,
} from '@/lib/social';

export const dynamic = 'force-dynamic';

const TTL_MS = 15 * 60 * 1000;
const cache = { at: 0, key: '', instagramPosts: [], discord: null }; // per server instance

// Links plus the latest Instagram posts and Discord online count for the home page.
// Links are read fresh every time; the slower outside calls are remembered for 15 minutes.
export async function GET() {
  const settings = (await getSetting('social').catch(() => null)) || {};
  const payload = { ...publicSocial(settings), instagramPosts: [], discord: null };

  const key = `${settings.instagramToken || ''}|${settings.discordServerId || ''}`;
  if (cache.key === key && Date.now() - cache.at < TTL_MS) {
    payload.instagramPosts = cache.instagramPosts;
    payload.discord = cache.discord;
    return NextResponse.json(payload);
  }

  if (settings.instagramToken) {
    try {
      let token = settings.instagramToken;
      if (needsTokenRefresh(settings.instagramTokenRefreshedAt)) {
        try {
          token = await refreshInstagramToken(token);
          await setSetting('social', { ...settings, instagramToken: token, instagramTokenRefreshedAt: new Date().toISOString() });
        } catch (err) {
          console.error('Instagram token refresh failed:', err.message); // keep using the current token
        }
      }
      payload.instagramPosts = await fetchInstagramPosts(token);
    } catch (err) {
      console.error('Instagram posts failed:', err.message);
    }
  }

  if (settings.discordServerId) {
    try {
      payload.discord = await fetchDiscordWidget(settings.discordServerId);
    } catch (err) {
      console.error('Discord widget failed:', err.message);
    }
  }

  cache.at = Date.now();
  cache.key = key;
  cache.instagramPosts = payload.instagramPosts;
  cache.discord = payload.discord;
  return NextResponse.json(payload);
}
