import { NextResponse } from 'next/server';
import { getStudent } from '@/lib/student-auth';
import { castElectionVote } from '@/lib/db-community';

// One vote per student per position. Votes are final.
export async function POST(req, { params }) {
  const student = await getStudent(req);
  if (!student) return NextResponse.json({ error: 'Log in to vote.' }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  const electionId = Number(id);
  const positionId = Number(body?.positionId);
  const candidateId = Number(body?.candidateId);
  if (![electionId, positionId, candidateId].every((n) => Number.isInteger(n) && n > 0)) {
    return NextResponse.json({ error: 'Choose a candidate.' }, { status: 400 });
  }

  try {
    const result = await castElectionVote(electionId, student.userId, positionId, candidateId);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Election vote failed:', err);
    return NextResponse.json({ error: 'Could not record your vote. Please try again.' }, { status: 500 });
  }
}
