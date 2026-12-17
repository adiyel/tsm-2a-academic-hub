import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { listTodosForStudent } from '@/lib/db-classwork';

export const dynamic = 'force-dynamic';

// The class to-do list. Anyone can read it; ticking items off needs a student login.
export async function GET(req) {
  const student = await getStudent(req);
  try {
    const todos = await listTodosForStudent(student?.userId ?? null);
    return NextResponse.json({ loggedIn: Boolean(student), todos });
  } catch (err) {
    console.error('Could not load the to-do list:', err.message);
    return NextResponse.json({ error: 'Could not load the to-do list.' }, { status: 500 });
  }
}
