import { getFailureInfo, recordFailure, clearFailureKey } from '@/lib/db';

// Failed attempts are counted per key inside this window.
export const WINDOW_SECONDS = 15 * 60;

export function clientIp(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = (forwarded ? forwarded.split(',')[0] : req.headers.get('x-real-ip')) || '';
  return ip.trim() || 'unknown';
}

export function waitMessage(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

// rules: [{ key, max }]. Blocked when any key already has `max` failures in the window.
// If the database check itself fails we let the request through rather than lock everyone out.
export async function checkLimits(rules) {
  try {
    let retry = 0;
    for (const { key, max } of rules) {
      const { count, oldest } = await getFailureInfo(key, WINDOW_SECONDS);
      if (count >= max) {
        const freeAt = (oldest ? oldest.getTime() : Date.now()) + WINDOW_SECONDS * 1000;
        retry = Math.max(retry, Math.ceil((freeAt - Date.now()) / 1000));
      }
    }
    return retry > 0 ? { blocked: true, retryAfterSeconds: Math.max(retry, 1) } : { blocked: false };
  } catch (err) {
    console.error('Rate-limit check failed, allowing request:', err.message);
    return { blocked: false };
  }
}

export async function recordFailures(keys) {
  try {
    for (const key of keys) await recordFailure(key);
  } catch (err) {
    console.error('Could not record failed attempt:', err.message);
  }
}

export async function clearFailures(keys) {
  try {
    for (const key of keys) await clearFailureKey(key);
  } catch (err) {
    console.error('Could not clear failed attempts:', err.message);
  }
}
