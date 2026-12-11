import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getElectionAdmin, updateElection, setElectionPublished, deleteElection } from '@/lib/db-community';
import { validateElectionPayload } from '@/lib/validate';
import { announceElectionCreated } from '@/lib/election-actions';

export const dynamic = 'force-dynamic';

async function guard(params) {
  if (!(await isAdmin())) return { response: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  const { id } = await params;
  const electionId = Number(id);
  if (!Number.isInteger(electionId) || electionId < 1) {
    return { response: NextResponse.json({ error: 'Election not found.' }, { status: 404 }) };
  }
  return { electionId };
}

export async function GET(_req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  try {
    const data = await getElectionAdmin(g.electionId);
    if (!data) return NextResponse.json({ error: 'Election not found.' }, { status: 404 });
    return NextResponse.json(data);
  } catch (err) {
    console.error('Could not load election:', err.message);
    return NextResponse.json({ error: 'Could not load the election.' }, { status: 500 });
  }
}

// Edit before voting starts (and before any vote exists).
export async function PUT(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  const result = validateElectionPayload(await req.json().catch(() => null));
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  try {
    const out = await updateElection(g.electionId, result.value);
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 400 });
    return NextResponse.json({ election: out.election });
  } catch (err) {
    console.error('Could not update election:', err);
    return NextResponse.json({ error: 'Could not save the election.' }, { status: 500 });
  }
}

// { published: true | false } shows or hides the election. The first publish notifies students.
export async function PATCH(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  const body = await req.json().catch(() => null);
  if (typeof body?.published !== 'boolean') {
    return NextResponse.json({ error: 'Send { "published": true } or { "published": false }.' }, { status: 400 });
  }
  try {
    const out = await setElectionPublished(g.electionId, body.published);
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 400 });
    let push = null;
    if (body.published && out.firstTime) {
      push = await announceElectionCreated(out.election, { notify: body.notify !== false });
    }
    return NextResponse.json({ election: out.election, push });
  } catch (err) {
    console.error('Could not change publish state:', err);
    return NextResponse.json({ error: 'Could not update the election.' }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  try {
    const out = await deleteElection(g.electionId);
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not delete election:', err);
    return NextResponse.json({ error: 'Could not delete the election.' }, { status: 500 });
  }
}
