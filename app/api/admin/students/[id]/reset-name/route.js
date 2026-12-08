import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { resetDisplayName } from '@/lib/db';

// Replaces an inappropriate or confusing display name with a neutral one (e.g. "Stu12").
export async function POST(_req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const { id } = await params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId < 1) {
    return NextResponse.json({ error: 'Invalid student.' }, { status: 400 });
  }

  try {
    const displayName = await resetDisplayName(userId);
    if (!displayName) return NextResponse.json({ error: 'Could not reset the name.' }, { status: 500 });
    return NextResponse.json({ displayName });
  } catch (err) {
    console.error('Name reset failed:', err);
    return NextResponse.json({ error: 'Could not reset the name.' }, { status: 500 });
  }
}
