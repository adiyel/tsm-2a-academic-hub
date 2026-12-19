import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { setSuggestionStatus, deleteSuggestion } from '@/lib/db-classwork';
import { SUGGESTION_STATUSES } from '@/lib/suggestions';

export const dynamic = 'force-dynamic';

// Mark a message as done, or bring it back to "new".
export async function PATCH(req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!Number.isInteger(Number(id)) || !SUGGESTION_STATUSES.includes(body?.status)) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  try {
    const found = await setSuggestionStatus(Number(id), body.status);
    if (!found) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not update the suggestion:', err);
    return NextResponse.json({ error: 'Could not save that.' }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  if (!Number.isInteger(Number(id))) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
  try {
    await deleteSuggestion(Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not delete the suggestion:', err);
    return NextResponse.json({ error: 'Could not delete that.' }, { status: 500 });
  }
}
