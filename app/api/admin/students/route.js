import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listStudents } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  try {
    return NextResponse.json({ students: await listStudents() });
  } catch (err) {
    console.error('Could not list students:', err.message);
    return NextResponse.json(
      { error: 'Could not load students. Has the database migration been run?' },
      { status: 500 }
    );
  }
}
