import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { updateOfficer, deleteOfficer } from '@/lib/db-community';
import { validateOfficerPayload } from '@/lib/validate';

async function guard(params) {
  if (!(await isAdmin())) return { response: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  const { id } = await params;
  const officerId = Number(id);
  if (!Number.isInteger(officerId) || officerId < 1) {
    return { response: NextResponse.json({ error: 'Officer not found.' }, { status: 404 }) };
  }
  return { officerId };
}

export async function PUT(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  const result = validateOfficerPayload(await req.json().catch(() => null));
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  try {
    const officer = await updateOfficer(g.officerId, result.value);
    if (!officer) return NextResponse.json({ error: 'Officer not found.' }, { status: 404 });
    return NextResponse.json({ officer });
  } catch (err) {
    console.error('Could not update officer:', err);
    return NextResponse.json({ error: 'Could not save the officer.' }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  try {
    if (!(await deleteOfficer(g.officerId))) return NextResponse.json({ error: 'Officer not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not delete officer:', err);
    return NextResponse.json({ error: 'Could not delete the officer.' }, { status: 500 });
  }
}
