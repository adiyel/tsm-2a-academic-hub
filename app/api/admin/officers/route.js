import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listOfficers, createOfficer } from '@/lib/db-community';
import { validateOfficerPayload } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    return NextResponse.json(await listOfficers());
  } catch (err) {
    console.error('Could not load officers:', err.message);
    return NextResponse.json({ error: 'Could not load officers. Has the database migration been run?' }, { status: 500 });
  }
}

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const result = validateOfficerPayload(await req.json().catch(() => null));
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  try {
    return NextResponse.json({ officer: await createOfficer(result.value) }, { status: 201 });
  } catch (err) {
    console.error('Could not add officer:', err);
    return NextResponse.json({ error: 'Could not save the officer.' }, { status: 500 });
  }
}
