import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { getNotificationPrefs, setNotificationPrefs } from '@/lib/db';
import { withDefaults, cleanPrefs } from '@/lib/notif-categories';

export const dynamic = 'force-dynamic';

// Which kinds of notifications this student wants.
export async function GET(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  try {
    return NextResponse.json({ categories: withDefaults(await getNotificationPrefs(student.userId)) });
  } catch (err) {
    console.error('Could not load notification preferences:', err.message);
    return NextResponse.json({ error: 'Could not load your preferences.' }, { status: 500 });
  }
}

export async function PUT(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const prefs = cleanPrefs(body?.prefs);
  if (Object.keys(prefs).length === 0) {
    return NextResponse.json({ error: 'Nothing to save.' }, { status: 400 });
  }
  try {
    const merged = await setNotificationPrefs(student.userId, prefs);
    return NextResponse.json({ categories: withDefaults(merged) });
  } catch (err) {
    console.error('Could not save notification preferences:', err.message);
    return NextResponse.json({ error: 'Could not save your preferences. Has the database migration been run?' }, { status: 500 });
  }
}
