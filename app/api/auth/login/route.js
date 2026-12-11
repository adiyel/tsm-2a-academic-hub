import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql, recordLogin } from '@/lib/db';
import { setStudentSession } from '@/lib/student-auth';
import { clientIp, checkLimits, recordFailures, clearFailures, waitMessage } from '@/lib/ratelimit';

const MAX_FAILS_PER_EMAIL = 5;
const MAX_FAILS_PER_IP = 20;

// Used so a wrong email takes as long to reject as a wrong password.
let dummyHash = null;
function getDummyHash() {
  if (!dummyHash) dummyHash = bcrypt.hashSync('not-a-real-password', 10);
  return dummyHash;
}

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');

  if (!email || !password) {
    return NextResponse.json({ error: 'Enter your email and password.' }, { status: 400 });
  }

  const ip = clientIp(req);
  const emailKey = `login:email:${email}`;
  const ipKey = `login:ip:${ip}`;

  const rules = [{ key: emailKey, max: MAX_FAILS_PER_EMAIL }];
  if (ip !== 'unknown') rules.push({ key: ipKey, max: MAX_FAILS_PER_IP });

  const limit = await checkLimits(rules);
  if (limit.blocked) {
    return NextResponse.json(
      { error: waitMessage(limit.retryAfterSeconds), retryAfterSeconds: limit.retryAfterSeconds },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const { rows } = await sql`SELECT * FROM users WHERE lower(email) = ${email}`;
  const user = rows[0];
  const valid = await bcrypt.compare(password, user ? user.password_hash : getDummyHash());

  if (!user || !valid) {
    await recordFailures(ip === 'unknown' ? [emailKey] : [emailKey, ipKey]);
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  await clearFailures([emailKey]);

  const mustChange = user.must_change_password === true;
  // If the column doesn't exist yet (migration not run), skip the guide instead of showing it forever.
  const welcomeDone = user.welcome_done_at === undefined ? true : user.welcome_done_at !== null;

  await recordLogin(user.id).catch((err) => console.error('Could not record login:', err.message));

  const res = NextResponse.json({ success: true, mustChangePassword: mustChange, welcomeDone });
  await setStudentSession(res, { userId: user.id, email: user.email, mustChange });
  return res;
}
