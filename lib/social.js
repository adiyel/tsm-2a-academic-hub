// Settings and helpers for the "Follow our class" section (Facebook, Instagram, Discord).

const FB_HOST = /^(www\.|m\.|web\.)?(facebook\.com|fb\.com)$/i;
const IG_HOST = /^(www\.)?instagram\.com$/i;
const DISCORD_INVITE = /^https:\/\/(discord\.gg|(www\.)?discord\.com\/invite|(www\.)?discordapp\.com\/invite)\/[A-Za-z0-9-]+\/?$/i;

function parseUrl(value) {
  try { return new URL(String(value).trim()); } catch { return null; }
}

// Returns { value } (cleaned settings) or { error }.
// existing: the saved settings, so a blank token field keeps the saved token.
export function cleanSocialSettings(input, existing = {}) {
  const body = input && typeof input === 'object' ? input : {};
  const out = {
    facebookUrl: '',
    instagramUrl: '',
    discordInviteUrl: '',
    discordServerId: '',
    instagramToken: existing.instagramToken || '',
    instagramTokenRefreshedAt: existing.instagramTokenRefreshedAt || null,
  };

  const fb = String(body.facebookUrl ?? '').trim();
  if (fb) {
    const u = parseUrl(fb);
    if (!u || u.protocol !== 'https:' || !FB_HOST.test(u.hostname) || u.pathname.length < 2) {
      return { error: 'Facebook link must be a page address like https://www.facebook.com/yourpage' };
    }
    out.facebookUrl = `https://www.facebook.com${u.pathname}${u.search}`.replace(/\/$/, '');
  }

  let ig = String(body.instagramUrl ?? '').trim();
  if (ig) {
    if (/^@?[A-Za-z0-9._]{1,30}$/.test(ig)) ig = `https://www.instagram.com/${ig.replace(/^@/, '')}/`;
    const u = parseUrl(ig);
    if (!u || u.protocol !== 'https:' || !IG_HOST.test(u.hostname) || u.pathname.length < 2) {
      return { error: 'Instagram link must look like https://www.instagram.com/yourhandle' };
    }
    out.instagramUrl = `https://www.instagram.com${u.pathname}`.replace(/\/?$/, '/');
  }

  const dc = String(body.discordInviteUrl ?? '').trim();
  if (dc) {
    if (!DISCORD_INVITE.test(dc)) {
      return { error: 'Discord link must be an invite like https://discord.gg/abc123' };
    }
    out.discordInviteUrl = dc.replace(/\/$/, '');
  }

  const sid = String(body.discordServerId ?? '').trim();
  if (sid) {
    if (!/^\d{15,25}$/.test(sid)) return { error: 'Discord server ID is a number with 15 to 25 digits.' };
    out.discordServerId = sid;
  }

  if (body.clearInstagramToken) {
    out.instagramToken = '';
    out.instagramTokenRefreshedAt = null;
  } else {
    const token = String(body.instagramToken ?? '').trim();
    if (token) {
      if (token.length < 20 || token.length > 600 || /\s/.test(token)) {
        return { error: 'That does not look like an Instagram access token.' };
      }
      out.instagramToken = token;
      out.instagramTokenRefreshedAt = new Date().toISOString();
    }
  }
  return { value: out };
}

// What visitors are allowed to see (never the token).
export function publicSocial(settings) {
  const s = settings || {};
  return {
    facebookUrl: s.facebookUrl || '',
    instagramUrl: s.instagramUrl || '',
    discordInviteUrl: s.discordInviteUrl || '',
  };
}

const IG_REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000; // tokens last 60 days; refresh monthly
export const needsTokenRefresh = (refreshedAt, now = Date.now()) =>
  !refreshedAt || now - new Date(refreshedAt).getTime() > IG_REFRESH_AFTER_MS;

export function mapInstagramPosts(data) {
  return (Array.isArray(data) ? data : [])
    .map((p) => ({
      id: String(p.id),
      permalink: p.permalink,
      image: p.media_type === 'VIDEO' ? p.thumbnail_url || null : p.media_url || null,
      caption: String(p.caption || '').replace(/\s+/g, ' ').trim().slice(0, 140),
      timestamp: p.timestamp || null,
      type: p.media_type || 'IMAGE',
    }))
    .filter((p) => p.permalink && p.image && /^https:\/\//.test(p.image));
}

// Instagram API with Instagram Login: the latest posts of the account the token belongs to.
export async function fetchInstagramPosts(token) {
  const url =
    'https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=6&access_token=' +
    encodeURIComponent(token);
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`Instagram answered ${res.status}`);
  const json = await res.json();
  return mapInstagramPosts(json.data);
}

// Extends a long-lived token for another 60 days. Returns the new token.
export async function refreshInstagramToken(token) {
  const url =
    'https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(token);
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`Instagram refresh answered ${res.status}`);
  const json = await res.json();
  if (!json.access_token) throw new Error('Instagram did not return a token');
  return json.access_token;
}

// Public Discord widget (Server Settings → Widget must be switched on).
export async function fetchDiscordWidget(serverId) {
  const res = await fetch(`https://discord.com/api/guilds/${encodeURIComponent(serverId)}/widget.json`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error(`Discord answered ${res.status}`);
  const json = await res.json();
  return { name: json.name || '', online: Number(json.presence_count) || 0, invite: json.instant_invite || '' };
}
