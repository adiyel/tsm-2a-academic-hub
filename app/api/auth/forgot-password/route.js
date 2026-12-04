import { NextResponse } from 'next/server';
import { requestPasswordReset } from '@/lib/db';
import { clientIp, checkLimits, recordFailures, waitMessage } from '@/lib/ratelimit';

const MAX_REQUESTS_PER_IP = 5;

// Always answers the same way so nobody can use this form to find out which emails are registered.
export async function POST(req) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? '').trim().toLowerCase();

  if (!email || !email.includes('@') || email.length > 200) {
    return NextResponse.json({ error: 'Enter the email you registered with.' }, { status: 400 });
  }

  const ip = clientIp(req);
  const key = `forgot:ip:${ip}`;
  const limited = ip !== 'unknown';

  if (limited) {
    const limit = await checkLimits([{ key, max: MAX_REQUESTS_PER_IP }]);
    if (limit.blocked) {
      return NextResponse.json(
        { error: waitMessage(limit.retryAfterSeconds) },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }
    await recordFailures([key]); // every request counts, not only failures
  }

  try {
    await requestPasswordReset(email);
  } catch (err) {
    console.error('Password reset request failed:', err.message);
  }

  return NextResponse.json({ ok: true });
}
