import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { listPollsForStudent } from '@/lib/db-community';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to see the polls.' }, { status: 401 });
  try {
    return NextResponse.json({ polls: await listPollsForStudent(student.userId) });
  } catch (err) {
    console.error('Could not load polls:', err.message);
    return NextResponse.json({ error: 'Could not load the polls. Has the database migration been run?' }, { status: 500 });
  }
}
