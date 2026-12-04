import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { updateLastSeen } from '@/lib/db';

export async function POST(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    await updateLastSeen(student.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not update last seen:', err.message);
    return NextResponse.json({ error: 'Could not update.' }, { status: 500 });
  }
}
