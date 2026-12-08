import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { savePushSubscription } from '@/lib/db';

export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const sub = body?.subscription;
  const endpoint = String(sub?.endpoint ?? '');
  const p256dh = String(sub?.keys?.p256dh ?? '');
  const auth = String(sub?.keys?.auth ?? '');

  if (!endpoint.startsWith('https://') || endpoint.length > 2000 || !p256dh || !auth) {
    return NextResponse.json({ error: 'Invalid subscription.' }, { status: 400 });
  }

  try {
    await savePushSubscription(student.userId, { endpoint, p256dh, auth });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not save push subscription:', err);
    return NextResponse.json({ error: 'Could not turn on notifications. Has the database migration been run?' }, { status: 500 });
  }
}
