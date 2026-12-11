import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { updatePollDraft, changePollStatus, deletePoll } from '@/lib/db-community';
import { validatePollPayload } from '@/lib/validate';
import { notifyNewPoll } from '@/lib/push';

async function guard(params) {
  if (!(await isAdmin())) return { response: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }) };
  const { id } = await params;
  const pollId = Number(id);
  if (!Number.isInteger(pollId) || pollId < 1) {
    return { response: NextResponse.json({ error: 'Poll not found.' }, { status: 404 }) };
  }
  return { pollId };
}

// Edit a draft.
export async function PUT(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;

  const body = await req.json().catch(() => null);
  const result = validatePollPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  try {
    const poll = await updatePollDraft(g.pollId, result.value);
    if (!poll) return NextResponse.json({ error: 'Only drafts can be edited.' }, { status: 409 });
    return NextResponse.json({ poll });
  } catch (err) {
    console.error('Could not update poll:', err);
    return NextResponse.json({ error: 'Could not save the poll.' }, { status: 500 });
  }
}

// { action: 'publish' } makes a draft visible (and notifies students); { action: 'close' } ends voting.
export async function PATCH(req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;

  const body = await req.json().catch(() => null);
  if (!['publish', 'close'].includes(body?.action)) {
    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }
  try {
    const poll = await changePollStatus(g.pollId, body.action);
    if (!poll) {
      return NextResponse.json(
        { error: body.action === 'publish' ? 'Only drafts can be published.' : 'Only open polls can be closed.' },
        { status: 409 }
      );
    }
    let push = null;
    if (body.action === 'publish' && body.notify !== false) push = await notifyNewPoll(poll);
    return NextResponse.json({ poll, push });
  } catch (err) {
    console.error('Could not change poll:', err);
    return NextResponse.json({ error: 'Could not update the poll.' }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  const g = await guard(params);
  if (g.response) return g.response;
  try {
    if (!(await deletePoll(g.pollId))) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Could not delete poll:', err);
    return NextResponse.json({ error: 'Could not delete the poll.' }, { status: 500 });
  }
}
