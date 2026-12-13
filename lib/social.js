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

// Unified Login uses a Business Integration System User Access Token (SUAT).
// Unlike Instagram Login long-lived user tokens, a non-expiring SUAT must not
// be sent to graph.instagram.com/refresh_access_token.
const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || 'v26.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

function graphError(json, status) {
  const e = json?.error || {};
  const message = typeof e.message === 'string' ? e.message : `Graph API request failed (${status})`;
  const suffix = [e.code ? `code ${e.code}` : '', e.error_subcode ? `subcode ${e.error_subcode}` : '']
    .filter(Boolean).join(', ');
  return new Error(suffix ? `${message} (${suffix})` : message);
}

async function graphGet(path, token) {
  const res = await fetch(`${GRAPH_BASE}${path}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw graphError(json, res.status);
  return json;
}

// A Unified Login SUAT can access Instagram assets assigned to its business
// integration. Prefer an explicitly configured IG user ID; otherwise discover
// the assigned professional account from the token.
export async function resolveInstagramUserId(token) {
  const configuredId = String(process.env.INSTAGRAM_USER_ID || '').trim();
  if (configuredId) return configuredId;

  const json = await graphGet('/me/assigned_instagram_accounts?fields=id,username&limit=10', token);
  const accounts = Array.isArray(json.data) ? json.data : [];
  if (!accounts.length) {
    throw new Error('No Instagram account is assigned to this Unified Login token. Assign the professional Instagram account to the app/business integration, or set INSTAGRAM_USER_ID in Vercel.');
  }
  if (accounts.length > 1) {
    throw new Error(`The token can access ${accounts.length} Instagram accounts. Set INSTAGRAM_USER_ID in Vercel to the numeric ID of the TSM 2A account.`);
  }
  return String(accounts[0].id);
}

export function mapInstagramPosts(data) {
  return (Array.isArray(data) ? data : [])
    .map((p) => ({
      id: String(p.id),
      permalink: p.permalink,
      image: p.media_type === 'VIDEO' ? p.thumbnail_url || p.media_url || null : p.media_url || p.thumbnail_url || null,
      caption: String(p.caption || '').replace(/\s+/g, ' ').trim().slice(0, 140),
      timestamp: p.timestamp || null,
      type: p.media_type || 'IMAGE',
    }))
    .filter((p) => p.permalink && p.image && /^https:\/\//.test(p.image));
}

// Fetch recent media using the Unified Login SUAT on graph.facebook.com.
export async function fetchInstagramPosts(token) {
  const igUserId = await resolveInstagramUserId(token);
  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
  const json = await graphGet(`/${encodeURIComponent(igUserId)}/media?fields=${encodeURIComponent(fields)}&limit=6`, token);
  return mapInstagramPosts(json.data);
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
