import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { claimElectionNotice, getElectionBasic } from '@/lib/db-community';
import { notifyElectionCreated, notifyElectionUpcoming, notifyVotingOpen } from '@/lib/push';

const SENDERS = { created: notifyElectionCreated, upcoming: notifyElectionUpcoming, started: notifyVotingOpen };

// "Send now" buttons: lets the admin send a notice by hand (for example the moment voting opens).
export async function POST(req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  const electionId = Number(id);
  const body = await req.json().catch(() => null);
  const send = SENDERS[body?.type];
  if (!Number.isInteger(electionId) || !send) return NextResponse.json({ error: 'Unknown notification.' }, { status: 400 });

  try {
    const election = await getElectionBasic(electionId);
    if (!election || !election.published) return NextResponse.json({ error: 'Publish the election first.' }, { status: 409 });
    await claimElectionNotice(electionId, body.type, { force: true }); // so the automatic one doesn't repeat it
    const push = await send(election);
    return NextResponse.json({ push });
  } catch (err) {
    console.error('Could not send election notice:', err);
    return NextResponse.json({ error: 'Could not send the notification.' }, { status: 500 });
  }
}
