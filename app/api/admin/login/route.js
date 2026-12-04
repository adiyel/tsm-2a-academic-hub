import { NextResponse } from 'next/server';
import { COOKIE_NAME, createSessionToken, checkPassword, SESSION_COOKIE_OPTIONS } from '@/lib/auth';
import { clientIp, checkLimits, recordFailures, clearFailures, waitMessage } from '@/lib/ratelimit';

const MAX_FAILS_PER_IP = 5;

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const ip = clientIp(req);
  const key = `admin:ip:${ip}`;
  const limited = ip !== 'unknown';

  if (limited) {
    const limit = await checkLimits([{ key, max: MAX_FAILS_PER_IP }]);
    if (limit.blocked) {
      return NextResponse.json(
        { error: waitMessage(limit.retryAfterSeconds), retryAfterSeconds: limit.retryAfterSeconds },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }
  }

  if (!checkPassword(body.password)) {
    if (limited) await recordFailures([key]);
    return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 });
  }

  if (limited) await clearFailures([key]);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, createSessionToken(), SESSION_COOKIE_OPTIONS);
  return res;
}
