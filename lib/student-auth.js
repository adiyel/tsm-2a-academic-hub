import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';

export const STUDENT_COOKIE = 'student_session';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not set');
  return new TextEncoder().encode(secret);
}

async function verify(token, allowMustChange) {
  if (!token) return null;
  const key = secretKey(); // throws loudly if the env var is missing
  try {
    const { payload } = await jwtVerify(token, key);
    const mustChange = payload.mc === true;
    // A student who still has to choose a new password is not fully signed in.
    if (mustChange && !allowMustChange) return null;
    return { userId: payload.userId, email: payload.email, mustChange };
  } catch {
    return null;
  }
}

// For API routes: returns { userId, email, mustChange } or null.
export function getStudent(req, { allowMustChange = false } = {}) {
  return verify(req.cookies.get(STUDENT_COOKIE)?.value, allowMustChange);
}

// For server components.
export async function getStudentFromCookies({ allowMustChange = false } = {}) {
  const store = await cookies();
  return verify(store.get(STUDENT_COOKIE)?.value, allowMustChange);
}

const COOKIE_BASE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

export async function setStudentSession(res, { userId, email, mustChange = false }) {
  const claims = { userId, email };
  if (mustChange) claims.mc = true;
  const token = await new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secretKey());
  res.cookies.set(STUDENT_COOKIE, token, { ...COOKIE_BASE, maxAge: MAX_AGE });
}

export function clearStudentSession(res) {
  res.cookies.set(STUDENT_COOKIE, '', { ...COOKIE_BASE, maxAge: 0 });
}
