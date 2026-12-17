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
    facebookPageId: '',
    facebookToken: existing.facebookToken || '',
    facebookTokenRefreshedAt: existing.facebookTokenRefreshedAt || null,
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

  const pageId = String(body.facebookPageId ?? '').trim();
  if (pageId) {
    if (!/^\d{5,25}$/.test(pageId)) return { error: 'The Facebook Page ID is a number (for example 109876543210987).' };
    out.facebookPageId = pageId;
  }

  if (body.clearFacebookToken) {
    out.facebookToken = '';
    out.facebookTokenRefreshedAt = null;
  } else {
    const token = String(body.facebookToken ?? '').trim();
    if (token) {
      if (token.length < 20 || token.length > 600 || /\s/.test(token)) {
        return { error: 'That does not look like a Facebook access token.' };
      }
      out.facebookToken = token;
      out.facebookTokenRefreshedAt = new Date().toISOString();
    }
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
  const error = new Error(suffix ? `${message} (${suffix})` : message);
  error.code = e.code;
  return error;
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
  const json = await graphGet(`/${encodeURIComponent(igUserId)}/media?fields=${encodeURIComponent(fields)}&limit=10`, token);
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

/* ------------------------------ Facebook posts ------------------------------ */
// Facebook's own "Page plugin" can only be shown as a fixed box (and often stays blank), so the posts are
// read with the Graph API instead and shown in the same carousel as Instagram.
// Needs a Page access token with pages_read_engagement (see CHANGES-7.md).

// Page ID from a link like facebook.com/profile.php?id=123 or facebook.com/pages/Name/123,
// or the page's username (facebook.com/yourpage) which Graph accepts in place of the ID.
export function facebookPageRef(url) {
  const u = parseUrl(url);
  if (!u) return { id: '', name: '' };
  const fromQuery = u.searchParams.get('id');
  if (/^\d{5,25}$/.test(fromQuery || '')) return { id: fromQuery, name: '' };
  const parts = u.pathname.split('/').filter(Boolean);
  const numeric = [...parts].reverse().find((p) => /^\d{5,25}$/.test(p));
  if (numeric) return { id: numeric, name: '' };
  if (parts[0] && !['pages', 'people', 'profile.php', 'groups'].includes(parts[0])) return { id: '', name: parts[0] };
  return { id: '', name: '' };
}

export function resolveFacebookPageRef({ facebookPageId, facebookUrl }) {
  const configured = String(process.env.FACEBOOK_PAGE_ID || facebookPageId || '').trim();
  if (configured) return configured;
  const ref = facebookPageRef(facebookUrl);
  const found = ref.id || ref.name;
  if (!found) throw new Error('Add the Facebook Page ID (or a page link with the page name) in Admin → Social.');
  return found;
}

// Plain-words version of the errors Facebook returns most often.
export function explainFacebookError(err) {
  const code = Number(err?.code);
  if (code === 190) return 'Facebook rejected the token. It is expired or was revoked, so generate a new Page access token.';
  if ([10, 200, 283].includes(code)) return 'The token is not allowed to read this Page. It needs the pages_read_engagement permission, and the Page must be one the token can manage.';
  if (code === 100) return 'Facebook could not find that Page, or the token is not for it. Check the Page ID.';
  return err?.message || 'Facebook did not answer.';
}

// A User token or system-user token can exchange itself for the Page's own token. A Page token cannot,
// and that is fine: it is already the right kind, so just use it as it is.
async function pageAccessToken(pageRef, token) {
  try {
    const json = await graphGet(`/${encodeURIComponent(pageRef)}?fields=id,access_token`, token);
    return { id: String(json.id || pageRef), token: json.access_token || token };
  } catch (err) {
    if (Number(err?.code) === 190) throw err; // a dead token will not work for the posts either
    return { id: pageRef, token };
  }
}

// The link to open a post is the permalink_url that Facebook returned for that post, exactly as it came back.
// It is never built from a post ID (facebook.com/<page id>_<post id> often lands on the wrong page on phones),
// and a post that came back without a usable permalink_url is left out instead of getting a guessed link.
export function facebookPermalink(value) {
  const raw = String(value ?? '').trim();
  const u = parseUrl(raw);
  if (!u || u.protocol !== 'https:') return '';
  const host = u.hostname.toLowerCase();
  const isFacebook = host === 'facebook.com' || host.endsWith('.facebook.com')
    || host === 'fb.com' || host.endsWith('.fb.com') || host === 'fb.watch';
  return isFacebook ? raw : '';
}

// Extra fields Facebook has for a post that is not meant for everyone. A post that is hidden, not published,
// expired, or limited to certain countries or ages can open fine for the Page's admin on a computer and then show
// "This content isn't available" in someone else's Facebook app, so those posts are left out of the carousel.
const FB_POST_FIELDS = 'id,message,story,created_time,full_picture,permalink_url,status_type';
const FB_VISIBILITY_FIELDS = 'is_published,is_hidden,is_expired,timeline_visibility,targeting';

function hasAudienceLimit(targeting) {
  if (!targeting || typeof targeting !== 'object') return false;
  const filled = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(v));
  if (['countries', 'cities', 'regions', 'geo_locations', 'locales', 'zips'].some((k) => filled(targeting[k]))) return true;
  return Number(targeting.age_min) >= 18;
}

export function isPubliclyVisiblePost(p) {
  if (p.is_published === false || p.is_hidden === true || p.is_expired === true) return false;
  if (String(p.timeline_visibility || '').toLowerCase() === 'hidden') return false;
  return !hasAudienceLimit(p.targeting);
}

export function mapFacebookPosts(data) {
  return (Array.isArray(data) ? data : [])
    .filter(isPubliclyVisiblePost)
    .map((p) => {
      const text = String(p.message || p.story || '').replace(/\r\n?/g, '\n').trim();
      return {
        id: String(p.id),
        permalink: facebookPermalink(p.permalink_url),
        image: p.full_picture && /^https:\/\//.test(p.full_picture) ? p.full_picture : null,
        caption: text.replace(/\s+/g, ' ').slice(0, 220), // short version for the carousel card
        fullText: text.replace(/\n{3,}/g, '\n\n').slice(0, 1500), // longer version with line breaks for the viewer
        timestamp: p.created_time || null,
        type: p.status_type || 'status',
      };
    })
    .filter((p) => p.permalink && (p.image || p.caption));
}

// Latest posts of the Page (up to 10).
export async function fetchFacebookPosts({ token, facebookPageId, facebookUrl }) {
  if (!token) throw new Error('No Facebook token saved. Paste a Page access token in Admin → Social.');
  const page = await pageAccessToken(resolveFacebookPageRef({ facebookPageId, facebookUrl }), token);
  const load = (fields) =>
    graphGet(`/${encodeURIComponent(page.id)}/published_posts?fields=${encodeURIComponent(fields)}&limit=10`, page.token);
  let json;
  try {
    json = await load(`${FB_POST_FIELDS},${FB_VISIBILITY_FIELDS}`);
  } catch (err) {
    // 100 = a field is not available, 10/200/283 = no permission for it. Either way the basic fields still work.
    if (![100, 10, 200, 283].includes(Number(err?.code))) throw err;
    json = await load(FB_POST_FIELDS);
  }
  return mapFacebookPosts(json.data);
}
