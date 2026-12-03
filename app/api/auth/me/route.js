import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { isAdmin } from '@/lib/auth';

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not set');
  return new TextEncoder().encode(secret);
}

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const token = req.cookies.get('student_session')?.value;

  if (!token) {
    return NextResponse.json({ loggedIn: false, isAdmin: await isAdmin() });
  }

  try {
    const { payload } = await jwtVerify(token, getSecret());
    return NextResponse.json({
      loggedIn: true,
      email: payload.email,
      userId: payload.userId,
      isAdmin: await isAdmin(),
    });
  } catch {
    return NextResponse.json({ loggedIn: false, isAdmin: await isAdmin() });
  }
}
