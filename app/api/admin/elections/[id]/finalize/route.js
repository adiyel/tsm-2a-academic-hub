import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { finalizeElection } from '@/lib/db-community';

// The admin confirms the winners; this updates the Current Class Officers.
export async function POST(req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  const electionId = Number(id);
  if (!Number.isInteger(electionId) || electionId < 1) {
    return NextResponse.json({ error: 'Election not found.' }, { status: 404 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body.winners !== 'object' || body.winners === null) {
    return NextResponse.json({ error: 'Choose the winners first.' }, { status: 400 });
  }
  try {
    const out = await finalizeElection(electionId, body.winners);
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 400 });
    return NextResponse.json({ ok: true, applied: out.applied });
  } catch (err) {
    console.error('Could not finalize election:', err);
    return NextResponse.json({ error: 'Could not finalize the election.' }, { status: 500 });
  }
}
