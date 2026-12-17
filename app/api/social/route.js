import { NextResponse } from 'next/server';
import { getSetting } from '@/lib/db';
import {
  publicSocial, fetchInstagramPosts, fetchFacebookPosts, fetchDiscordWidget, explainFacebookError,
} from '@/lib/social';

export const dynamic = 'force-dynamic';

const TTL_MS = 15 * 60 * 1000;
const RETRY_MS = 2 * 60 * 1000; // after a failed attempt, try again sooner so a fixed token shows up quickly
const cache = { at: 0, ttl: TTL_MS, key: '', facebookPosts: [], instagramPosts: [], discord: null }; // per server instance

// Facebook and Instagram posts in one list, newest first, each one tagged with its network.
function mergePosts(facebookPosts, instagramPosts) {
  const tag = (network) => (p) => ({
    id: `${network}-${p.id}`,
    network,
    permalink: p.permalink,
    image: p.image,
    text: p.caption,
    fullText: p.fullText || p.caption,
    timestamp: p.timestamp,
    type: p.type,
  });
  return [...facebookPosts.map(tag('facebook')), ...instagramPosts.map(tag('instagram'))]
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, 16);
}

// Links plus the latest posts and Discord online count for the home page.
// Links are read fresh every time; the slower outside calls are remembered for 15 minutes.
export async function GET() {
  const settings = (await getSetting('social').catch(() => null)) || {};
  const facebookToken = settings.facebookToken || settings.instagramToken || '';
  const payload = { ...publicSocial(settings), posts: [], discord: null };

  const key = [facebookToken, settings.facebookPageId, settings.facebookUrl, settings.instagramToken, settings.discordServerId].join('|');
  if (cache.key === key && Date.now() - cache.at < cache.ttl) {
    payload.posts = mergePosts(cache.facebookPosts, cache.instagramPosts);
    payload.discord = cache.discord;
    return NextResponse.json(payload);
  }

  let failed = false;
  let facebookPosts = [];
  let instagramPosts = [];

  if (settings.facebookUrl && facebookToken) {
    try {
      facebookPosts = await fetchFacebookPosts({ token: facebookToken, facebookPageId: settings.facebookPageId, facebookUrl: settings.facebookUrl });
    } catch (err) {
      failed = true;
      console.error('Facebook posts failed:', explainFacebookError(err));
    }
  }

  if (settings.instagramToken) {
    try {
      instagramPosts = await fetchInstagramPosts(settings.instagramToken);
    } catch (err) {
      failed = true;
      console.error('Instagram posts failed:', err.message);
    }
  }

  if (settings.discordServerId) {
    try {
      payload.discord = await fetchDiscordWidget(settings.discordServerId);
    } catch (err) {
      failed = true;
      console.error('Discord widget failed:', err.message);
    }
  }

  cache.at = Date.now();
  cache.ttl = failed ? RETRY_MS : TTL_MS;
  cache.key = key;
  cache.facebookPosts = facebookPosts;
  cache.instagramPosts = instagramPosts;
  cache.discord = payload.discord;
  payload.posts = mergePosts(facebookPosts, instagramPosts);
  return NextResponse.json(payload);
}
