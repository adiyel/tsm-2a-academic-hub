import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listPollsAdmin, createPoll } from '@/lib/db-community';
import { validatePollPayload } from '@/lib/validate';
import { notifyNewPoll } from '@/lib/push';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    return NextResponse.json({ polls: await listPollsAdmin() });
  } catch (err) {
    console.error('Could not list polls:', err.message);
    return NextResponse.json({ error: 'Could not load polls. Has the database migration been run?' }, { status: 500 });
  }
}

// Create a poll as a draft, or publish it right away (students are notified when it goes live).
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const result = validatePollPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });

  const publish = Boolean(body.publish);
  try {
    const poll = await createPoll(result.value, publish);
    let push = null;
    if (publish && body.notify !== false) push = await notifyNewPoll(poll);
    return NextResponse.json({ poll, push }, { status: 201 });
  } catch (err) {
    console.error('Could not create poll:', err);
    return NextResponse.json({ error: 'Could not save the poll.' }, { status: 500 });
  }
}
