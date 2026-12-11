import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { markWelcomeDone } from '@/lib/db';

// The student finished (or skipped) the first-login guide.
export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await markWelcomeDone(student.userId);
  } catch (err) {
    console.error('Could not save welcome state:', err.message);
  }
  return NextResponse.json({ ok: true });
}
