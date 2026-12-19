import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listSuggestions } from '@/lib/db-classwork';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    return NextResponse.json({ suggestions: await listSuggestions() });
  } catch (err) {
    console.error('Could not load suggestions:', err.message);
    return NextResponse.json({ error: 'Could not load the suggestion box. Has the database migration been run?' }, { status: 500 });
  }
}
