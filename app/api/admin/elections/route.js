import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { listElectionsAdmin, createElection, setElectionPublished } from '@/lib/db-community';
import { validateElectionPayload } from '@/lib/validate';
import { announceElectionCreated } from '@/lib/election-actions';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    return NextResponse.json({ elections: await listElectionsAdmin() });
  } catch (err) {
    console.error('Could not list elections:', err.message);
    return NextResponse.json({ error: 'Could not load elections. Has the database migration been run?' }, { status: 500 });
  }
}

// Create an election as a draft, or publish it right away (students are notified when it is published).
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const result = validateElectionPayload(body);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  if (body.publish && new Date(result.value.endsAt).getTime() <= Date.now()) {
    return NextResponse.json({ error: 'Voting would already be over. Choose a later end time.' }, { status: 400 });
  }

  try {
    let election = await createElection(result.value);
    let push = null;
    if (body.publish) {
      const published = await setElectionPublished(election.id, true);
      if (published.election) {
        election = published.election;
        push = await announceElectionCreated(election, { notify: body.notify !== false });
      }
    }
    return NextResponse.json({ election, push }, { status: 201 });
  } catch (err) {
    console.error('Could not create election:', err);
    return NextResponse.json({ error: 'Could not save the election.' }, { status: 500 });
  }
}
