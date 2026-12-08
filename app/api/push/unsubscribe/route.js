import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { deletePushSubscription } from '@/lib/db';

export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const endpoint = String(body?.endpoint ?? '');
  if (!endpoint) return NextResponse.json({ error: 'Missing endpoint.' }, { status: 400 });

  try {
    await deletePushSubscription(endpoint, student.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not remove push subscription:', err);
    return NextResponse.json({ error: 'Could not turn off notifications.' }, { status: 500 });
  }
}
