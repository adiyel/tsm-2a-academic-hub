import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { touchPresence } from '@/lib/db';
import { maybeDispatchDueElectionNotifications } from '@/lib/election-notify';

// Called quietly by the app while a student has the site open. It only records "last active".
export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    await touchPresence(student.userId);
  } catch (err) {
    console.error('Presence update failed:', err.message);
  }
  // Students open the site all day, so this doubles as the timer for "voting is open" notices.
  await maybeDispatchDueElectionNotifications();
  return NextResponse.json({ ok: true });
}
